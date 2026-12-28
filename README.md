# TMHI Control Center

TMHI Control Center is a self-hosted dashboard and control app for T-Mobile Home
Internet gateways. It is designed for users who want clearer gateway status,
signal visibility, connected-device information, tower mapping, and Wi-Fi
controls.

The app runs locally in Docker and opens in a web browser. It keeps settings and
event history in a local `/data` volume, so gateway credentials stay on the
user's own system.

> TMHI Control Center is an unofficial community project. It is not affiliated
> with, endorsed by, or supported by T-Mobile.

## What It Does

- Shows live gateway health, internet status, cellular connection details, and
  signal quality.
- Separates 4G LTE and 5G NR measurements into radio cards with RSRP, RSRQ,
  SINR, RSSI, bars, CQI, band, bandwidth, antenna source, PCI, channel number,
  cell ID, and eNB/gNB identity when the gateway exposes them.
- Stores up to 14 days of compact telemetry in SQLite and graphs LTE/5G RSRP,
  SINR, and real gateway temperature readings across 1-hour, 6-hour, 24-hour,
  and 7-day ranges.
- Tracks download, upload, latency, and jitter with schedules from every 5
  minutes through monthly. A 24-hour chart, three test sizes, and live data-use
  estimates make dense all-day tracking practical without hiding its cost.
- Displays useful gateway data such as model, firmware, uptime, WAN info,
  cellular band, PCI, TAC/LAC, cell ID, and radio state when available.
- Lists connected LAN/Wi-Fi devices with best-effort vendor and device guesses.
- Provides Wi-Fi controls for SSID changes and gateway Wi-Fi radio toggling when
  supported by the gateway API.
- Maps the connected serving cell and nearby towers using Leaflet,
  OpenStreetMap, and optional OpenCellID data.
- Uses public-IP location estimates or saved map coordinates to help center
  tower searches.
- Exports a redacted troubleshooting snapshot for placement notes, support
  requests, and before/after tuning records.
- Runs connectivity probes and records events for troubleshooting outages.
- Includes reboot safeguards from the original watchdog workflow.

## Who It Is For

This app is useful for:

- Home Internet users who want a cleaner dashboard than the stock gateway UI.
- Users troubleshooting signal, tower, antenna, or placement issues.
- Users who want local logs and connectivity checks for unstable service.

This app is not a magic signal booster. It does not increase cellular transmit
power, bypass carrier network rules, or guarantee tower locking on stock
firmware.

## Current Status

TMHI Control Center is under active development. The web dashboard and backend
are usable today, but some gateway features depend on the model, firmware, and
what the local gateway API exposes.

Planned project areas:

- Standalone web frontend package.
- Additional gateway model support.

Docker Hub page copy is available in
[docs/DOCKER_HUB_README.md](docs/DOCKER_HUB_README.md).

## Quick Start With Docker

Use the published Docker image:

```bash
docker run -d \
  --name tmhi-control-center \
  --restart unless-stopped \
  -p 8095:8000 \
  -v tmhi_control_center_data:/data \
  kevina1724/tmhi-control-center:latest
```

Open the dashboard:

```text
http://localhost:8095/
```

From another device on the same LAN, replace `localhost` with the Docker host's
LAN IP address.

## Run From Source

Clone the repo and build locally:

```bash
git clone https://github.com/kevin1724/tmhi-control-center.git
cd tmhi-control-center
docker compose up -d --build
docker compose logs -f tmhi-control-center
```

The included `docker-compose.yml` builds the image from source and maps the
dashboard to port `8095` by default. Change `WEB_PORT` in your environment if
another service already uses that port.

## First-Time Setup

1. Open `http://localhost:8095/` and sign in with the gateway admin password.
   The app checks it against the gateway and saves it; see
   [Dashboard Sign-In](#dashboard-sign-in).
2. Optional: add an OpenCellID API key under `Tower Data` in `Settings` for
   nearby tower lookups.
3. Optional: open `Map Center` on the `Signal` page and save a location so tower
   searches start near the gateway.

Most T-Mobile Home Internet gateways use:

```text
Gateway host: 192.168.12.1
Gateway API port: 8080
Username: admin
```

## Dashboard Sign-In

The dashboard and its API require signing in with the gateway admin password,
since anyone who can reach them can reboot the gateway or change Wi-Fi settings.

- The password is checked against the saved one, or against the gateway itself
  when none is saved or it was changed on the gateway.
- A sign-in lasts 30 days and renews while the app is in use. If you change the
  password on the gateway, sign out and sign in with the new one. That signs
  every other browser out.
- Signing in saves the password in the settings file in the app's data volume, so
  reboots keep working after a restart. It is stored as plain text that only the
  app's user can read, so protect backups of that volume.
- Failed attempts are rate limited per client, and checks that reach the
  gateway are capped overall so guessing cannot trip the gateway's lockout.
- The app serves plain HTTP. Put it behind a TLS reverse proxy before exposing
  it beyond your LAN; the session cookie becomes `Secure` when the proxy sends
  `X-Forwarded-Proto: https`.
- `DASHBOARD_AUTH_ENABLED=false` turns sign-in off for setups where nothing
  untrusted can reach the dashboard port. Set `GATEWAY_PASSWORD` as well, since
  reboots, Wi-Fi, and the device list need it.

Some models expose the API differently. The app tries common same-host gateway
API variants when possible.

## Configuration

The app creates and updates a managed settings file inside the Docker data
volume:

```text
/data/control-center.env
```

Common settings:

| Setting | Default | Purpose |
| --- | --- | --- |
| `WEB_PORT` | `8095` | Host port used by Docker Compose |
| `GATEWAY_HOST` | `192.168.12.1` | Gateway LAN IP |
| `GATEWAY_PORT` | `8080` | Gateway local API port |
| `GATEWAY_USERNAME` | `admin` | Gateway API username |
| `MAP_RADIUS_KM` | `0.8` | Tower search radius |
| `PUBLIC_IP_LOCATION_ENABLED` | `true` | Use public IP as a rough map fallback |
| `OPENCELLID_API_KEY` | empty | Optional tower lookup key |
| `SPEEDTEST_CADENCE` | `disabled` | From `every_5_minutes` through `monthly`; see the speed-history guide |
| `SPEEDTEST_PROFILE` | `gentle` | Per-run test size from 12 MB `gentle` through 1 GB `maximum` |
| `SPEEDTEST_RETENTION_DAYS` | `730` | Keep speed-test history for 30 to 730 days |
| `TELEMETRY_COLLECTION_ENABLED` | `true` | Collect signal history in Docker without an open browser |
| `TELEMETRY_SAMPLE_INTERVAL_SECONDS` | `60` | Background gateway signal sample interval, from 30 to 3,600 seconds |
| `WATCHDOG_ENABLED` | `true` | Reboot the gateway automatically when the internet stays down; `false` turns this off |
| `RESTART_SCHEDULE_DAYS` | empty | Days to restart the gateway, such as `mon,thu` |
| `RESTART_SCHEDULE_TIME` | `04:00` | 24-hour restart time |
| `RESTART_SCHEDULE_TIMEZONE` | `UTC` | Time zone name for the restart time; the dashboard fills it in |

See [.env.example](.env.example) for the full reference.

## Dashboard Pages

`Path` draws the connection as a line from the internet, through the tower and
the gateway, to your home. The headline says whether everything is connected. In
an outage, the stretch that failed breaks, and the text below the headline says
what the watchdog will do next. Select a stop for its details:

- **Internet:** the latest speed test, the connectivity checks, and the Check Now
  and Test Speed buttons.
- **Tower:** signal charts with the current, best, and worst readings, and radio
  and cell details.
- **Gateway:** uptime, reboots, the next scheduled restart, the reboot button,
  and SIM and hardware details.
- **Home:** connected devices and Wi-Fi settings.

Below the line, three bars show the last 24 hours for the internet, the tower,
and the gateway.

`History` covers the last 7 days to 1 year. It shows outages, gateway restarts,
and connection and IPv6 changes on a timeline that shares its cursor with the
speed-test chart, and an activity log of sign-ins, settings changes, reboots, and
app events. Events are kept for a year.

Speed history is disabled by default. Settings supports 5, 10, 15, and
30-minute intervals, hourly tests, and daily, weekly, or monthly schedules.
The chart opens on the last 14 days, or longer for weekly and monthly schedules.
Download and upload samples run one after the other. Settings contains the
automatic schedule, test size, retention, and estimated daily and 30-day
traffic. Test sizes range from 12 MB through 1 GB. Accurate and larger profiles
use multiple 5 MB requests so provider request limits do not break the run,
and uploads are streamed to keep Docker memory bounded. Users can retain
results for 30 days, 90 days, 6 months, 1 year, or 2 years. The chart on
`History` shows up to the last year.
Reducing retention immediately removes older records. Test traffic and
measurement metadata go to Cloudflare; saved results stay in the local SQLite
database. See
[Speed Test History](docs/SPEED_TEST_HISTORY.md) for details.

Temperature is shown only when the gateway firmware returns a real sensor
reading. Stock G4AR firmware commonly omits it, so the dashboard removes the
temperature reading and graph instead of showing an unavailable measurement.

Docker samples available LTE/5G signal and antenna telemetry every minute by
default, even when nobody has the dashboard open. Opening the dashboard reads
that stored history and continues refreshing the visible graphs once per minute.

See [Gateway Telemetry](docs/GATEWAY_TELEMETRY.md) for the full field and
history reference.

`Aim` reads the gateway every 2 seconds while it is open, to help aim and
place it, and shows the serving cell and nearby OpenCellID towers on a map.

`Settings` stores the theme preference, tower data key, automatic speed tests and
retention, watchdog settings, and scheduled restarts. It also downloads the
redacted support snapshot and shows the raw gateway API data in a collapsed
section at the bottom.

## Tower Data

The map uses Leaflet and OpenStreetMap tiles for display. Nearby tower searches
use OpenCellID when an API key is configured.

The app may estimate the map center using public IP location if no saved map
center is available. Public-IP location is approximate and may point to the ISP
or carrier exit location instead of the real gateway location. For best results,
save the gateway's actual latitude and longitude in `Map Center`.

## Watchdog Behavior

The watchdog checks internet connectivity with multiple probes and records the
results. Reboot actions are guarded by grace periods, cooldowns, daily reboot
limits.

Automatic reboots start once the gateway login is saved. Set
`WATCHDOG_ENABLED=false` to turn them off; the dashboard's Reboot button and
scheduled restarts keep working. The button follows the cooldown and daily limit
unless forced.

## Diagnostic Commands

Run these inside the container:

```bash
docker compose exec tmhi-control-center \
  python -m tmhi_control_center.cli connectivity

docker compose exec tmhi-control-center \
  python -m tmhi_control_center.cli gateway-test
```

## Development

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r backend/requirements-dev.txt
pytest -q backend
```

Run without Docker:

```bash
export PYTHONPATH=backend/src
export DATABASE_PATH=/tmp/tmhi-control-center.db
export WATCHDOG_ENV_PATH=/tmp/tmhi-control-center.env
export WATCHDOG_ENABLED=false
uvicorn tmhi_control_center.main:app --host 0.0.0.0 --port 8095
```

## Docker Publishing

GitHub Actions builds and publishes the Docker image on pushes to `main`, version
tags, and manual workflow runs.

Published image:

```text
kevina1724/tmhi-control-center:latest
```

Repository settings required for publishing:

- Actions variable: `DOCKERHUB_USERNAME`
- Actions secret: `DOCKERHUB_TOKEN`

## Project Layout

```text
tmhi-control-center/
+-- backend/                  FastAPI app, gateway clients, tests, static UI
+-- web/                      Future standalone web app placeholder
+-- deploy/                   Optional deployment examples
+-- docs/                     User and developer documentation
+-- .github/                  GitHub Actions workflows and templates
+-- Dockerfile                Production container image
+-- docker-compose.yml        Source-build local deployment
+-- README.md
```

The backend uses a `src/` layout under `backend/src/tmhi_control_center/`.

## Security And Safety

- Keep the dashboard on a trusted LAN.
- Do not expose the app directly to the public internet.
- Store gateway credentials only on systems you control.

## License

See [LICENSE](LICENSE).
