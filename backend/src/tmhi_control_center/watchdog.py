from __future__ import annotations

import asyncio
import logging
from dataclasses import asdict
from datetime import datetime, timedelta
from collections.abc import Awaitable, Callable
from typing import Any, Protocol

from .config import Settings
from .models import (
    ConnectivityResult,
    GatewayDetection,
    RebootResult,
    RuntimeState,
    utc_now,
)
from .storage import REBOOT_EVENT_KINDS, EventStore


logger = logging.getLogger(__name__)


class ConnectivityCheckerProtocol(Protocol):
    async def check(self) -> ConnectivityResult: ...


class GatewayProtocol(Protocol):
    async def detect(self) -> GatewayDetection: ...
    async def is_reachable(self) -> bool: ...
    async def authenticate(self) -> str: ...
    async def reboot(self) -> RebootResult: ...


# The outage diagnosis must not hold up the watchdog cycle it is attached to.
OUTAGE_DIAGNOSIS_TIMEOUT_SECONDS = 5.0


class RebootRefusedError(RuntimeError):
    """A safeguard stopped a reboot before anything was sent to the gateway."""


class Watchdog:
    def __init__(
        self,
        settings: Settings,
        checker: ConnectivityCheckerProtocol,
        gateway: GatewayProtocol,
        store: EventStore,
        *,
        outage_diagnoser: Callable[[], Awaitable[dict[str, Any]]] | None = None,
    ) -> None:
        self.settings = settings
        self.outage_diagnoser = outage_diagnoser
        self.checker = checker
        self.gateway = gateway
        self.store = store
        self.state = RuntimeState()
        self._state_lock = asyncio.Lock()
        self._cycle_lock = asyncio.Lock()
        self._stop_event = asyncio.Event()
        self._last_announced_phase: str | None = None

    async def initialize(self) -> None:
        now = utc_now()
        last_reboot = await self.store.latest_timestamp(REBOOT_EVENT_KINDS)
        async with self._state_lock:
            self.state.startup_grace_until = now + timedelta(
                seconds=self.settings.startup_grace_seconds
            )
            self.state.last_reboot_at = last_reboot
            if last_reboot:
                self.state.post_reboot_grace_until = last_reboot + timedelta(
                    seconds=self.settings.post_reboot_grace_seconds
                )
                self.state.cooldown_until = last_reboot + timedelta(
                    seconds=self.settings.reboot_cooldown_seconds
                )
            self.state.reboot_count_24h = await self.store.reboots_last_24h(now)
        await self.store.record(
            "service_started",
            "Watchdog service started",
            self.settings.safe_summary(),
            timestamp=now,
        )

    async def stop(self) -> None:
        self._stop_event.set()

    async def run(self) -> None:
        await self.initialize()
        if not self.settings.watchdog_enabled:
            await self._set_phase("disabled")
            logger.warning("Watchdog loop is disabled by configuration")
            return

        while not self._stop_event.is_set():
            try:
                await self.check_once(allow_reboot=True)
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # keep the watchdog alive after an unexpected error
                logger.exception("Unexpected watchdog cycle error")
                async with self._state_lock:
                    self.state.phase = "error"
                    self.state.last_error = f"{type(exc).__name__}: {exc}"
                await self.store.record(
                    "watchdog_error",
                    "Unexpected watchdog cycle error",
                    {"error": f"{type(exc).__name__}: {exc}"},
                )

            try:
                await asyncio.wait_for(
                    self._stop_event.wait(),
                    timeout=self.settings.check_interval_seconds,
                )
            except TimeoutError:
                pass

    async def status_snapshot(self) -> dict[str, Any]:
        now = utc_now()
        async with self._state_lock:
            self.state.reboot_count_24h = await self.store.reboots_last_24h(now)
            return self.state.to_dict(
                now,
                dry_run=self.settings.dry_run,
                watchdog_enabled=self.settings.watchdog_enabled,
            )

    async def check_once(self, *, allow_reboot: bool) -> dict[str, Any]:
        async with self._cycle_lock:
            result, gateway_detection = await asyncio.gather(
                self.checker.check(),
                self.gateway.detect(),
            )
            await self._apply_connectivity_result(
                result,
                gateway_detection,
                allow_reboot=allow_reboot,
            )
            return await self.status_snapshot()

    async def _apply_connectivity_result(
        self,
        result: ConnectivityResult,
        gateway_detection: GatewayDetection,
        *,
        allow_reboot: bool,
    ) -> None:
        now = result.checked_at
        async with self._state_lock:
            previous_online = self.state.internet_online
            self.state.last_check_at = now
            self.state.internet_online = result.online
            self.state.successful_probes = result.successful_probes
            self.state.total_probes = len(result.probes)
            self.state.last_probe_results = [asdict(item) for item in result.probes]
            self._apply_gateway_detection(gateway_detection)
            self.state.last_error = None

        if result.online:
            async with self._state_lock:
                outage_started_at = self.state.failure_started_at
                self.state.phase = "online"
                self.state.last_online_at = now
                self.state.failure_started_at = None
                self.state.post_reboot_grace_until = (
                    None
                    if self.state.post_reboot_grace_until
                    and now >= self.state.post_reboot_grace_until
                    else self.state.post_reboot_grace_until
                )
            if previous_online is False:
                details: dict[str, Any] = {"successful_probes": result.successful_probes}
                if outage_started_at is not None:
                    details["outage_seconds"] = round(
                        (now - outage_started_at).total_seconds()
                    )
                await self.store.record(
                    "internet_restored",
                    "Internet connectivity was restored",
                    details,
                    timestamp=now,
                )
                logger.info("Internet connectivity restored")
            await self._announce_phase_if_changed()
            return

        async with self._state_lock:
            startup_grace_until = self.state.startup_grace_until
            reboot_grace_until = self.state.post_reboot_grace_until

        if startup_grace_until and now < startup_grace_until:
            await self._set_phase("startup_grace")
            return

        if reboot_grace_until and now < reboot_grace_until:
            await self._set_phase("post_reboot_grace")
            return

        async with self._state_lock:
            if self.state.failure_started_at is None:
                self.state.failure_started_at = now
                first_failure = True
            else:
                first_failure = False
            failure_started_at = self.state.failure_started_at

        if first_failure:
            details = {
                "successful_probes": result.successful_probes,
                "required_successes": result.required_successes,
            }
            diagnosis = await self._diagnose_outage()
            if diagnosis is not None:
                details["diagnosis"] = diagnosis
            await self.store.record(
                "internet_lost",
                "All required internet connectivity checks failed",
                details,
                timestamp=now,
            )
            logger.warning("Internet connectivity checks are failing")

        outage_seconds = (now - failure_started_at).total_seconds()
        if outage_seconds < self.settings.failure_threshold_seconds:
            await self._set_phase("confirming_outage")
            return

        if not allow_reboot:
            await self._set_phase("outage_confirmed")
            return

        await self._attempt_automatic_reboot(now)

    async def _attempt_automatic_reboot(self, now: datetime) -> None:
        reboot_count = await self.store.reboots_last_24h(now)
        async with self._state_lock:
            self.state.reboot_count_24h = reboot_count
            cooldown_until = self.state.cooldown_until

        if cooldown_until and now < cooldown_until:
            await self._set_phase("reboot_cooldown")
            return

        if reboot_count >= self.settings.max_reboots_per_24h:
            previous_phase = await self._get_phase()
            await self._set_phase("reboot_limit_reached")
            if previous_phase != "reboot_limit_reached":
                await self.store.record(
                    "reboot_limit_reached",
                    "Automatic reboot limit reached",
                    {
                        "count": reboot_count,
                        "limit": self.settings.max_reboots_per_24h,
                    },
                    timestamp=now,
                )
            return

        reachable = await self.gateway.is_reachable()
        async with self._state_lock:
            self.state.gateway_reachable = reachable
        if not reachable:
            previous_phase = await self._get_phase()
            await self._set_phase("gateway_unreachable")
            if previous_phase != "gateway_unreachable":
                await self.store.record(
                    "gateway_unreachable",
                    "Internet is down and the gateway local API is unreachable",
                    timestamp=now,
                )
            return

        await self._perform_reboot(
            now, source="automatic", force=False, dry_run=self.settings.dry_run
        )

    async def _diagnose_outage(self) -> dict[str, Any] | None:
        if self.outage_diagnoser is None:
            return None
        try:
            return await asyncio.wait_for(
                self.outage_diagnoser(), timeout=OUTAGE_DIAGNOSIS_TIMEOUT_SECONDS
            )
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Outage diagnosis failed: %s", exc)
            return None

    def _apply_gateway_detection(self, detection: GatewayDetection) -> None:
        self.state.gateway_reachable = detection.reachable
        self.state.gateway_api_type = detection.api_type
        self.state.gateway_supported = detection.supported
        self.state.gateway_model = detection.model
        self.state.gateway_manufacturer = detection.manufacturer
        self.state.gateway_name = detection.name
        self.state.gateway_error = detection.error

    async def manual_reboot(self, *, force: bool = False) -> dict[str, Any]:
        """Reboot the gateway now, on request.

        Dry Run governs only the watchdog's automatic reboots, so this always
        sends a live reboot. The cooldown and 24h cap still apply unless forced.
        """
        return await self._live_reboot(source="manual", force=force, raise_on_failure=True)

    async def scheduled_reboot(self) -> dict[str, Any]:
        """Reboot the gateway because the user's restart schedule says so.

        Live even in Dry Run, like a manual reboot: choosing the days and time is
        the user's request. The cooldown and 24h cap always apply. A failure at
        the gateway is recorded, not raised.
        """
        return await self._live_reboot(source="scheduled", force=False, raise_on_failure=False)

    async def _live_reboot(
        self, *, source: str, force: bool, raise_on_failure: bool
    ) -> dict[str, Any]:
        if not self.settings.gateway_password:
            raise RebootRefusedError("Save the gateway admin password before rebooting")
        async with self._cycle_lock:
            now = utc_now()
            if not force:
                reboot_count = await self.store.reboots_last_24h(now)
                async with self._state_lock:
                    cooldown_until = self.state.cooldown_until
                if cooldown_until and now < cooldown_until:
                    raise RebootRefusedError(
                        f"Reboot cooldown is active until {cooldown_until.isoformat()}"
                    )
                if reboot_count >= self.settings.max_reboots_per_24h:
                    raise RebootRefusedError(
                        "Reboot limit for the last 24 hours has been reached"
                    )

            reachable = await self.gateway.is_reachable()
            if not reachable:
                raise RebootRefusedError("Gateway local API is not reachable")
            await self._perform_reboot(
                now,
                source=source,
                force=force,
                dry_run=False,
                raise_on_failure=raise_on_failure,
            )
            return await self.status_snapshot()

    async def test_gateway_login(self) -> dict[str, Any]:
        reachable = await self.gateway.is_reachable()
        if not reachable:
            return {"reachable": False, "authenticated": False}
        if self.settings.dry_run and not self.settings.gateway_password:
            return {
                "reachable": True,
                "authenticated": False,
                "message": "Gateway is reachable; no password is configured for login testing",
            }
        await self.gateway.authenticate()
        return {"reachable": True, "authenticated": True}

    async def _perform_reboot(
        self,
        now: datetime,
        *,
        source: str,
        force: bool,
        dry_run: bool,
        raise_on_failure: bool = False,
    ) -> None:
        if dry_run:
            await self.store.record(
                "reboot_dry_run",
                "Dry run: gateway reboot would have been requested",
                {"source": source, "force": force},
                timestamp=now,
            )
            logger.warning("DRY RUN: gateway reboot would have been requested")
            async with self._state_lock:
                self.state.phase = "dry_run_reboot"
                self.state.failure_started_at = None
                self.state.gateway_reachable = True
            return

        await self._set_phase("rebooting")
        try:
            result = await self.gateway.reboot()
        except Exception as exc:
            async with self._state_lock:
                self.state.phase = "reboot_failed"
                self.state.last_error = f"{type(exc).__name__}: {exc}"
            await self.store.record(
                "reboot_failed",
                "Gateway reboot request failed",
                {"source": source, "error": f"{type(exc).__name__}: {exc}"},
                timestamp=now,
            )
            logger.exception("Gateway reboot request failed")
            if raise_on_failure:
                raise
            return

        kind = "reboot_uncertain" if result.uncertain else "reboot_requested"
        await self.store.record(
            kind,
            result.message or "Gateway reboot requested",
            {"source": source, "force": force, "uncertain": result.uncertain},
            timestamp=now,
        )
        async with self._state_lock:
            self.state.phase = "post_reboot_grace"
            self.state.last_reboot_at = now
            self.state.failure_started_at = None
            self.state.post_reboot_grace_until = now + timedelta(
                seconds=self.settings.post_reboot_grace_seconds
            )
            self.state.cooldown_until = now + timedelta(
                seconds=self.settings.reboot_cooldown_seconds
            )
            self.state.reboot_count_24h = await self.store.reboots_last_24h(now)
        logger.warning("Gateway reboot requested: %s", result.message)

    async def _get_phase(self) -> str:
        async with self._state_lock:
            return self.state.phase

    async def _set_phase(self, phase: str) -> None:
        async with self._state_lock:
            self.state.phase = phase
        await self._announce_phase_if_changed()

    async def _announce_phase_if_changed(self) -> None:
        async with self._state_lock:
            phase = self.state.phase
        if phase != self._last_announced_phase:
            logger.info("Watchdog phase changed: %s", phase)
            self._last_announced_phase = phase
