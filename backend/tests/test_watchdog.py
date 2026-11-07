from datetime import timedelta

import pytest

from tmhi_control_center.config import Settings
from tmhi_control_center.models import (
    ConnectivityResult,
    GatewayDetection,
    ProbeResult,
    RebootResult,
    utc_now,
)
from tmhi_control_center.storage import EventStore
from tmhi_control_center.watchdog import Watchdog


class FakeChecker:
    def __init__(self, online: bool) -> None:
        self.online = online
        self.calls = 0

    async def check(self) -> ConnectivityResult:
        self.calls += 1
        now = utc_now()
        return ConnectivityResult(
            online=self.online,
            checked_at=now,
            successful_probes=2 if self.online else 0,
            required_successes=2,
            probes=[ProbeResult("https://example.test", self.online)],
        )


class FakeGateway:
    def __init__(self) -> None:
        self.reboot_calls = 0
        self.reachable = True
        self.model = "TMOG4AR"

    async def detect(self) -> GatewayDetection:
        return GatewayDetection(
            reachable=self.reachable,
            api_type="unified" if self.reachable else None,
            supported=self.reachable,
            model=self.model if self.reachable else None,
        )

    async def is_reachable(self) -> bool:
        return self.reachable

    async def authenticate(self) -> str:
        return "token"

    async def reboot(self) -> RebootResult:
        self.reboot_calls += 1
        return RebootResult(True, message="accepted")


@pytest.mark.asyncio
async def test_reboots_after_confirmed_outage(tmp_path) -> None:
    settings = Settings(
        gateway_password="secret",
        dry_run=False,
        startup_grace_seconds=0,
        failure_threshold_seconds=30,
        post_reboot_grace_seconds=60,
        reboot_cooldown_seconds=120,
        database_path=str(tmp_path / "control-center.db"),
    )
    store = EventStore(settings.database_path)
    await store.initialize()
    checker = FakeChecker(False)
    gateway = FakeGateway()
    watchdog = Watchdog(settings, checker, gateway, store)
    await watchdog.initialize()

    await watchdog.check_once(allow_reboot=True)
    watchdog.state.failure_started_at = utc_now() - timedelta(seconds=31)
    await watchdog.check_once(allow_reboot=True)

    assert gateway.reboot_calls == 1
    status = await watchdog.status_snapshot()
    assert status["phase"] == "post_reboot_grace"


@pytest.mark.asyncio
async def test_dry_run_never_calls_gateway_reboot(tmp_path) -> None:
    settings = Settings(
        dry_run=True,
        startup_grace_seconds=0,
        failure_threshold_seconds=30,
        database_path=str(tmp_path / "control-center.db"),
    )
    store = EventStore(settings.database_path)
    await store.initialize()
    checker = FakeChecker(False)
    gateway = FakeGateway()
    watchdog = Watchdog(settings, checker, gateway, store)
    await watchdog.initialize()

    await watchdog.check_once(allow_reboot=True)
    watchdog.state.failure_started_at = utc_now() - timedelta(seconds=31)
    await watchdog.check_once(allow_reboot=True)

    assert gateway.reboot_calls == 0
    events = await store.recent()
    assert any(event["kind"] == "reboot_dry_run" for event in events)


async def _manual_watchdog(tmp_path, gateway, **overrides):
    values = {
        "gateway_password": "secret",
        "dry_run": True,
        "watchdog_enabled": False,
        "post_reboot_grace_seconds": 60,
        "reboot_cooldown_seconds": 120,
        "database_path": str(tmp_path / "control-center.db"),
    }
    values.update(overrides)
    settings = Settings(**values)
    store = EventStore(settings.database_path)
    await store.initialize()
    watchdog = Watchdog(settings, FakeChecker(True), gateway, store)
    await watchdog.initialize()
    return watchdog, store


async def test_manual_reboot_ignores_dry_run(tmp_path) -> None:
    gateway = FakeGateway()
    watchdog, store = await _manual_watchdog(tmp_path, gateway, dry_run=True)

    status = await watchdog.manual_reboot()

    assert gateway.reboot_calls == 1
    assert status["phase"] == "post_reboot_grace"
    kinds = [event["kind"] for event in await store.recent()]
    assert "reboot_requested" in kinds
    assert "reboot_dry_run" not in kinds


async def test_manual_reboot_requires_saved_password(tmp_path) -> None:
    gateway = FakeGateway()
    watchdog, _ = await _manual_watchdog(tmp_path, gateway, gateway_password="")

    with pytest.raises(RuntimeError, match="password"):
        await watchdog.manual_reboot(force=True)

    assert gateway.reboot_calls == 0


async def test_manual_reboot_still_respects_cooldown(tmp_path) -> None:
    gateway = FakeGateway()
    watchdog, _ = await _manual_watchdog(tmp_path, gateway)

    await watchdog.manual_reboot()
    with pytest.raises(RuntimeError, match="cooldown"):
        await watchdog.manual_reboot()
    assert gateway.reboot_calls == 1

    await watchdog.manual_reboot(force=True)
    assert gateway.reboot_calls == 2


async def test_manual_reboot_failure_is_raised(tmp_path) -> None:
    class FailingGateway(FakeGateway):
        async def reboot(self) -> RebootResult:
            self.reboot_calls += 1
            raise ConnectionError("gateway refused")

    gateway = FailingGateway()
    watchdog, store = await _manual_watchdog(tmp_path, gateway)

    with pytest.raises(ConnectionError):
        await watchdog.manual_reboot()

    status = await watchdog.status_snapshot()
    assert status["phase"] == "reboot_failed"
    assert any(event["kind"] == "reboot_failed" for event in await store.recent())


@pytest.mark.asyncio
async def test_gateway_detection_updates_status_on_online_check(tmp_path) -> None:
    settings = Settings(
        watchdog_enabled=False,
        database_path=str(tmp_path / "control-center.db"),
    )
    store = EventStore(settings.database_path)
    await store.initialize()
    checker = FakeChecker(True)
    gateway = FakeGateway()
    watchdog = Watchdog(settings, checker, gateway, store)
    await watchdog.initialize()

    status = await watchdog.check_once(allow_reboot=False)

    assert status["internet_online"] is True
    assert status["gateway_reachable"] is True
    assert status["gateway_supported"] is True
    assert status["gateway_model"] == "TMOG4AR"
