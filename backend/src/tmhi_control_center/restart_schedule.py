"""Gateway restarts on chosen weekdays at a chosen local time."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Iterable
from datetime import datetime, time, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from .config import WEEKDAYS, Settings
from .storage import EventStore
from .watchdog import RebootRefusedError, Watchdog


logger = logging.getLogger(__name__)

# How late a restart may still go out. A container that was down at the chosen
# time must not restart the gateway in the middle of the day instead.
RESTART_WINDOW = timedelta(minutes=10)
CHECK_INTERVAL_SECONDS = 20
# Everything up to this moment has been dealt with; kept in the database so an
# app restart inside the window cannot restart the gateway twice.
HANDLED_UNTIL_KEY = "restart_schedule_handled_until"


def restart_times(
    now: datetime, days: Iterable[str], at: str, zone: ZoneInfo
) -> list[datetime]:
    """Scheduled moments from yesterday through a week from now, in UTC order.

    Built from local dates, so the restart stays at the chosen wall-clock time
    when daylight saving starts or ends.
    """
    chosen = set(days)
    local_time = time.fromisoformat(at)
    today = now.astimezone(zone).date()
    dates = (today + timedelta(days=offset) for offset in range(-1, 9))
    return [
        datetime.combine(date, local_time, tzinfo=zone).astimezone(timezone.utc)
        for date in dates
        if WEEKDAYS[date.weekday()] in chosen
    ]


class RestartScheduler:
    def __init__(self, settings: Settings, store: EventStore, watchdog: Watchdog) -> None:
        self.settings = settings
        self.store = store
        self.watchdog = watchdog

    def _times(self, now: datetime) -> list[datetime]:
        return restart_times(
            now,
            self.settings.restart_schedule_days,
            self.settings.restart_schedule_time,
            ZoneInfo(self.settings.restart_schedule_timezone),
        )

    def status(self, now: datetime | None = None) -> dict[str, Any]:
        now = now or datetime.now(timezone.utc)
        upcoming = next((moment for moment in self._times(now) if moment > now), None)
        return {
            "days": list(self.settings.restart_schedule_days),
            "time": self.settings.restart_schedule_time,
            "timezone": self.settings.restart_schedule_timezone,
            "next_restart_at": upcoming.isoformat() if upcoming else None,
        }

    async def schedule_changed(self, now: datetime | None = None) -> None:
        """Start the new schedule from now, so a time just past does not fire."""
        await self._mark_handled(now or datetime.now(timezone.utc))

    async def run(self) -> None:
        while True:
            # Wait first: at startup the watchdog is still loading its cooldown.
            await asyncio.sleep(CHECK_INTERVAL_SECONDS)
            try:
                await self.run_if_due()
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("Scheduled restart check failed")

    async def run_if_due(self, now: datetime | None = None) -> bool:
        """Restart the gateway if a scheduled time has just passed."""
        if not self.settings.restart_schedule_days:
            return False
        now = now or datetime.now(timezone.utc)
        handled = await self.store.get_meta(HANDLED_UNTIL_KEY)
        handled_until = datetime.fromisoformat(handled) if handled else None
        due = [
            moment
            for moment in self._times(now)
            if now - RESTART_WINDOW < moment <= now
            and (handled_until is None or moment > handled_until)
        ]
        if not due:
            return False

        # Marked first: whatever happens next, this time is never tried again.
        await self._mark_handled(now)
        try:
            await self.watchdog.scheduled_reboot()
        except RebootRefusedError as exc:
            logger.warning("Scheduled restart skipped: %s", exc)
            await self.store.record(
                "scheduled_restart_skipped",
                f"Scheduled restart skipped: {exc}",
                {"scheduled_for": due[-1].isoformat()},
            )
            return False
        return True

    async def _mark_handled(self, moment: datetime) -> None:
        await self.store.set_meta(HANDLED_UNTIL_KEY, moment.isoformat())
