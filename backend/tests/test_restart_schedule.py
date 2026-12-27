from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from test_api import load_main
from test_watchdog import FakeChecker, FakeGateway
from tmhi_control_center.config import Settings
from tmhi_control_center.gateway import GatewayError
from tmhi_control_center.models import utc_now
from tmhi_control_center.restart_schedule import RestartScheduler, restart_times
from tmhi_control_center.storage import EventStore
from tmhi_control_center.watchdog import Watchdog

CHICAGO = ZoneInfo("America/Chicago")
# A Monday, 04:00 in Chicago (UTC-6).
MONDAY_4AM = datetime(2026, 12, 28, 10, 0, tzinfo=timezone.utc)


async def _scheduler(tmp_path, gateway, **overrides):
    values = {
        "gateway_password": "secret",
        "dry_run": True,
        "restart_schedule_days": ("mon", "thu"),
        "restart_schedule_time": "04:00",
        "restart_schedule_timezone": "America/Chicago",
        "database_path": str(tmp_path / "control-center.db"),
    }
    values.update(overrides)
    settings = Settings(**values)
    settings.validate()
    store = EventStore(settings.database_path)
    await store.initialize()
    watchdog = Watchdog(settings, FakeChecker(True), gateway, store)
    await watchdog.initialize()
    return RestartScheduler(settings, store, watchdog), store


async def _kinds(store) -> list[str]:
    return [event["kind"] for event in await store.recent(50)]


async def test_restarts_once_on_a_chosen_day_even_in_dry_run(tmp_path) -> None:
    gateway = FakeGateway()
    scheduler, store = await _scheduler(tmp_path, gateway)

    assert await scheduler.run_if_due(MONDAY_4AM - timedelta(seconds=1)) is False
    assert await scheduler.run_if_due(MONDAY_4AM + timedelta(seconds=15)) is True
    assert await scheduler.run_if_due(MONDAY_4AM + timedelta(seconds=35)) is False

    assert gateway.reboot_calls == 1
    [event] = [e for e in await store.recent(50) if e["kind"] == "reboot_requested"]
    assert event["details"]["source"] == "scheduled"


async def test_other_days_and_no_days_do_nothing(tmp_path) -> None:
    gateway = FakeGateway()
    scheduler, _ = await _scheduler(tmp_path, gateway)
    assert await scheduler.run_if_due(MONDAY_4AM + timedelta(days=1)) is False

    scheduler.settings.restart_schedule_days = ()
    assert await scheduler.run_if_due(MONDAY_4AM) is False
    assert scheduler.status(MONDAY_4AM)["next_restart_at"] is None
    assert gateway.reboot_calls == 0


async def test_a_time_missed_while_the_app_was_down_is_dropped(tmp_path) -> None:
    gateway = FakeGateway()
    scheduler, _ = await _scheduler(tmp_path, gateway)

    assert await scheduler.run_if_due(MONDAY_4AM + timedelta(minutes=10)) is False
    assert gateway.reboot_calls == 0


async def test_app_restart_inside_the_window_does_not_repeat_it(tmp_path) -> None:
    gateway = FakeGateway()
    first, _ = await _scheduler(tmp_path, gateway, reboot_cooldown_seconds=0)
    assert await first.run_if_due(MONDAY_4AM) is True

    second, store = await _scheduler(tmp_path, gateway, reboot_cooldown_seconds=0)
    assert await second.run_if_due(MONDAY_4AM + timedelta(minutes=2)) is False
    assert gateway.reboot_calls == 1
    assert "scheduled_restart_skipped" not in await _kinds(store)


async def test_saving_a_time_just_past_waits_for_the_next_one(tmp_path) -> None:
    gateway = FakeGateway()
    scheduler, _ = await _scheduler(tmp_path, gateway)
    saved_at = MONDAY_4AM + timedelta(minutes=1)

    await scheduler.schedule_changed(saved_at)

    assert await scheduler.run_if_due(saved_at + timedelta(seconds=20)) is False
    assert await scheduler.run_if_due(MONDAY_4AM + timedelta(days=3)) is True


@pytest.mark.parametrize("obstacle", ["cooldown", "limit", "password", "unreachable"])
async def test_safeguards_skip_the_restart_and_say_why(tmp_path, obstacle) -> None:
    gateway = FakeGateway()
    overrides = {
        "cooldown": {},
        "limit": {"reboot_cooldown_seconds": 0, "max_reboots_per_24h": 1},
        "password": {"gateway_password": ""},
        "unreachable": {},
    }[obstacle]
    if obstacle in {"cooldown", "limit"}:
        store = EventStore(str(tmp_path / "control-center.db"))
        await store.initialize()
        await store.record(
            "reboot_requested", "earlier", timestamp=utc_now() - timedelta(minutes=5)
        )
    gateway.reachable = obstacle != "unreachable"
    scheduler, store = await _scheduler(tmp_path, gateway, **overrides)

    assert await scheduler.run_if_due(MONDAY_4AM) is False
    assert await scheduler.run_if_due(MONDAY_4AM + timedelta(seconds=20)) is False

    assert gateway.reboot_calls == 0
    assert (await _kinds(store)).count("scheduled_restart_skipped") == 1


async def test_a_gateway_failure_is_recorded_and_not_retried(tmp_path) -> None:
    class FailingGateway(FakeGateway):
        async def reboot(self):
            self.reboot_calls += 1
            raise GatewayError("HTTP 500")

    gateway = FailingGateway()
    scheduler, store = await _scheduler(tmp_path, gateway)

    await scheduler.run_if_due(MONDAY_4AM)
    await scheduler.run_if_due(MONDAY_4AM + timedelta(seconds=20))

    assert gateway.reboot_calls == 1
    assert "reboot_failed" in await _kinds(store)


def test_wall_clock_time_survives_daylight_saving() -> None:
    # Clocks in Chicago go forward on 14 March 2027 and back on 7 November 2027.
    for now in (
        datetime(2027, 3, 13, 18, 0, tzinfo=timezone.utc),
        datetime(2027, 11, 6, 18, 0, tzinfo=timezone.utc),
    ):
        moments = restart_times(now, ("sat", "sun", "mon"), "04:00", CHICAGO)
        local = [moment.astimezone(CHICAGO) for moment in moments]
        assert {(moment.hour, moment.minute) for moment in local} == {(4, 0)}
        assert len({moment.utcoffset() for moment in local}) == 2


def test_next_restart_is_reported(tmp_path) -> None:
    scheduler = RestartScheduler(
        Settings(
            restart_schedule_days=("mon",),
            restart_schedule_time="04:00",
            restart_schedule_timezone="America/Chicago",
        ),
        None,
        None,
    )
    before = scheduler.status(MONDAY_4AM - timedelta(minutes=1))
    after = scheduler.status(MONDAY_4AM)
    assert before["next_restart_at"] == MONDAY_4AM.isoformat()
    assert after["next_restart_at"] == (MONDAY_4AM + timedelta(days=7)).isoformat()


def test_schedule_is_saved_and_reloaded(monkeypatch, tmp_path) -> None:
    main = load_main(monkeypatch, tmp_path)
    main.settings.gateway_password = "saved-password"

    with TestClient(main.app) as client:
        response = client.post(
            "/api/restart-schedule",
            json={"days": ["thu", "mon"], "time": "03:30", "timezone": "America/Chicago"},
        )
        loaded = client.get("/api/restart-schedule")

    assert response.status_code == 200
    assert loaded.json()["days"] == ["mon", "thu"]
    assert loaded.json()["next_restart_at"] is not None
    reloaded = Settings.from_env()
    assert reloaded.restart_schedule_days == ("mon", "thu")
    assert reloaded.restart_schedule_time == "03:30"
    assert reloaded.restart_schedule_timezone == "America/Chicago"


def test_schedule_rejects_bad_input_and_needs_a_password(monkeypatch, tmp_path) -> None:
    main = load_main(monkeypatch, tmp_path)
    good = {"days": ["mon"], "time": "03:30", "timezone": "UTC"}

    with TestClient(main.app) as client:
        without_password = client.post("/api/restart-schedule", json=good)
        turning_off = client.post("/api/restart-schedule", json={**good, "days": []})
        main.settings.gateway_password = "saved-password"
        bad = [
            client.post("/api/restart-schedule", json={**good, **change}).status_code
            for change in (
                {"days": ["monday"]},
                {"time": "24:00"},
                {"time": "3:30"},
                {"timezone": "Nowhere/City"},
                {"timezone": "../etc/passwd"},
            )
        ]

    assert without_password.status_code == 409
    assert turning_off.status_code == 200
    assert bad == [422] * 5
    assert main.settings.restart_schedule_days == ()
