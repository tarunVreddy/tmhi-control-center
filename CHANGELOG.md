# Changelog

All notable changes to this new project will be documented here.

## [Unreleased]

### Added

- Added scheduled gateway restarts on chosen weekdays at a chosen time, set in
  Settings. They are off by default, run even in Dry Run, and respect the reboot
  cooldown and 24-hour limit.
- Added 300 MB Extended and 1 GB Maximum speed-test profiles with explicit
  schedule and manual-run data warnings.
- Added Docker-owned gateway telemetry collection so signal and antenna graphs
  continue accumulating every minute while no browser is open.
- Added user-selectable speed-history retention for 30 days, 90 days, 6
  months, 1 year, or 2 years, plus an `All` chart range for retained results.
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
- Added a dedicated web Homelab page with setup checklist, signal/antenna coach,
  router offload/SQM playbook, and snapshot download.
- Added a native Android Lab tab with setup, signal, playbook, and encrypted
  Wi-Fi recovery guidance.
- Added a phone-local Android Wi-Fi recovery vault for gateway-exposed SSIDs and
  unmasked credentials, protected with Android Keystore encryption.

### Removed

- Removed the G4AR Docker Lab: its Settings and Homelab sections, recovery
  bundles, root research and USB-C probes, flash gate, `/health`, `/modem/*` and
  `/g4ar/*` endpoints, `ADVANCED_*` and `FIRMWARE_BACKUP_DIR` settings, and
  guides. Leftover keys in an existing settings file are ignored, and saved
  bundles under `/data/firmware-backups` are left in place. The G4AR itself
  stays supported.

### Fixed

- Fixed the shared Homelab snapshot, which included the saved map location,
  tower distances, and unmasked identifiers in its raw gateway data.
- Fixed startup failing when Dry Run was off and no gateway password was saved.
  The app now starts in Dry Run so the login can be saved again.
- Fixed renaming the gateway Wi-Fi also enabling disabled networks and
  broadcasting hidden ones.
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
- Matched the Android interface to the web dashboard's visual system with the
  same neutral surfaces, dark navigation, magenta section labels, compact
  metric grids, and 8px bordered panels.
- Reduced Android screen density with expandable connection, radio, Wi-Fi,
  tower, setup, playbook, security, and owner-lab sections plus compact
  connected-device rows.
- Reworked the web dashboard into a denser health view with radio mode,
  temperature availability, uptime, connected-device count, live radio cards,
  and compact mobile navigation.
- Reworked Android around a five-destination icon navigation bar, moved manual
  diagnostics into Profile, encrypted saved secrets, and removed the obsolete
  Android local-adapter workflow.
- Replaced the 30-second full-page refresh with a visibility-aware, one-minute
  status and gateway telemetry poll.
- Renamed the Python package path to `backend/src/tmhi_control_center/`.
- Moved the Python app, tests, and package metadata under `backend/`.
- Removed the duplicate root-level Python files and legacy `app/` copy.
- Removed copied favicon, Apple touch icon, web manifest, and PNG app icons.
- Removed the old prebuilt-image and publish workflow references.
- Added a new active GitHub Actions workflow for tests, Docker builds, and Docker Hub publishing.
- Updated Docker Compose, tests, and docs for the new project name.
