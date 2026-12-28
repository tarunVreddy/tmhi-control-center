# Changelog

All notable changes to this new project will be documented here.

## [Unreleased]

### Added

- Added scheduled gateway restarts on chosen weekdays at a chosen time, set in
  Settings. They are off by default and respect the reboot
  cooldown and 24-hour limit.
- Added 300 MB Extended and 1 GB Maximum speed-test profiles with explicit
  schedule and manual-run data warnings.
- Added Docker-owned gateway telemetry collection so signal and antenna graphs
  continue accumulating every minute while no browser is open.
- Added user-selectable speed-history retention for 30 days, 90 days, 6
  months, 1 year, or 2 years,.
- Added 5, 10, 15, and 30-minute plus hourly speed-test schedules, a 125 MB
  Accurate profile, and server-side daily and 30-day usage estimates.
- Added 24-hour, 7-day, 30-day, and 1-year speed-history chart ranges with
  explicit high-volume confirmation in the web dashboard.
- Added separate LTE and 5G NR dashboard telemetry with signal power and
  quality, antenna selection, CQI, bandwidth, PCI, ARFCN, TAC, and cell/node
  identity where supported by gateway firmware.
- Added authenticated `/network/telemetry?get=cell` enrichment without making
  basic gateway telemetry depend on a saved login.
- Added SQLite-backed gateway telemetry snapshots with 14-day retention and a
  range-based `/api/gateway/telemetry/history` endpoint.
- Added responsive RSRP, SINR, and conditional temperature trend charts with
  1-hour, 6-hour, 24-hour, and 7-day views.
- Added a Homelab readiness engine and `/api/homelab/snapshot` endpoint for
  setup scoring, next-best-action guidance, signal coaching, playbook cards,
  and redacted troubleshooting export.

### Changed

- Simplified the dashboard to five pages. Map and Aim are now one `Signal` page,
  speed tests moved to `Stability`, and the top tiles, connection details, and
  device details no longer repeat each other.

- Signing in now always saves the gateway password, so reboots keep working after
  a restart.
- Redesigned the web app around the path from the internet to your home. The
  Dashboard and Devices pages are now `Path`, Stability is `History`, and Signal
  is `Aim`. An outage breaks the stretch of the line that failed.
- History uses one range, from 7 days to 1 year, for outages and speed tests. It
  replaces the separate 24-hour and `All` ranges on the speed chart.
- The theme can be set to System, Light, or Dark. System follows the device.

### Removed

- Removed the Gateway Login section from Settings, with `/api/gateway/login` and
  `/api/gateway/test`. Signing in saves the password; with sign-in turned off, set
  `GATEWAY_PASSWORD`.
- Removed the blank theme color swatches from Settings.
- Removed Dry Run. The watchdog now reboots the gateway for real when the
  internet stays down and a gateway login is saved. A leftover `DRY_RUN` setting
  is ignored; set `WATCHDOG_ENABLED=false` to turn automatic reboots off.
- Removed the Homelab page and the dashboard's Setup Coach. Settings has the
  snapshot download, and the snapshot still includes the readiness advice.
- Removed the native Android app and its APK build workflow. The web dashboard
  works on phones. `docs/GATEWAY_WIFI_API.md` records the Wi-Fi backup calls
  only that app used.
- Removed the G4AR Docker Lab: its Settings and Homelab sections, recovery
  bundles, root research and USB-C probes, flash gate, `/health`, `/modem/*` and
  `/g4ar/*` endpoints, `ADVANCED_*` and `FIRMWARE_BACKUP_DIR` settings, and
  guides. Leftover keys in an existing settings file are ignored, and saved
  bundles under `/data/firmware-backups` are left in place. The G4AR itself
  stays supported.

### Fixed

- Fixed the tower's eNB/gNB ID being labeled as the cell ID, and the connection
  details showing uptime in raw seconds.
- Fixed the shared Homelab snapshot, which included the saved map location,
  tower distances, and unmasked identifiers in its raw gateway data.
- Fixed startup failing when no gateway password was saved and reboots were live.
- Fixed renaming the gateway Wi-Fi also renaming every other network, enabling
  disabled ones, and broadcasting hidden ones.
- Fixed the event log growing forever. Events are now removed after a year.
- Fixed slow outage detection when the gateway does not answer: connection
  attempts now stop after 5 seconds instead of 15, once per port.
- Fixed a gateway-side reboot failure being reported as a refused request.
- Fixed SQLite connections being left open, dashboard refreshes sticking after a
  display error, and long error messages overflowing on phones.

### Changed

- Reworked every speed-test profile into bounded 5 MB provider requests and
  streamed uploads, fixing the failing 125 MB Accurate profile while keeping
  memory usage bounded for larger tests.
- Moved automatic speed-test scheduling, test size, retention, traffic
  estimates, and save controls from the dashboard into Settings.
- Reworked the web dashboard into a denser health view with radio mode,
  temperature availability, uptime, connected-device count, live radio cards,
  and compact mobile navigation.
- Replaced the 30-second full-page refresh with a visibility-aware, one-minute
  status and gateway telemetry poll.
- Renamed the Python package path to `backend/src/tmhi_control_center/`.
- Moved the Python app, tests, and package metadata under `backend/`.
- Removed the duplicate root-level Python files and legacy `app/` copy.
- Removed copied favicon, Apple touch icon, web manifest, and PNG app icons.
- Removed the old prebuilt-image and publish workflow references.
- Added a new active GitHub Actions workflow for tests, Docker builds, and Docker Hub publishing.
- Updated Docker Compose, tests, and docs for the new project name.
