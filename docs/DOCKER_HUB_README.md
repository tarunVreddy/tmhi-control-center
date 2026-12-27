# TMHI Control Center

Self-hosted dashboard and control app for T-Mobile Home Internet gateways.

TMHI Control Center runs locally in Docker and gives users a cleaner way to view
gateway status, signal quality, cellular details, connected devices, tower map
data, Wi-Fi settings, and diagnostics.

It also includes a Homelab control room with a setup score, next-best-action
guidance, signal and antenna coaching, router offload/SQM planning, and redacted
snapshot export.

This is an unofficial community project. It is not affiliated with, endorsed by,
or supported by T-Mobile.

## Image

```text
kevina1724/tmhi-control-center:latest
```

Multi-architecture builds are published for:

- `linux/amd64`
- `linux/arm64`

## Quick Start

```bash
docker run -d \
  --name tmhi-control-center \
  --restart unless-stopped \
  -p 8095:8000 \
  -v tmhi_control_center_data:/data \
  kevina1724/tmhi-control-center:latest
```

Open:

```text
http://localhost:8095/
```

From another device on the LAN, replace `localhost` with the Docker host's LAN
IP address.

## Docker Compose

```yaml
services:
  tmhi-control-center:
    image: kevina1724/tmhi-control-center:latest
    container_name: tmhi-control-center
    restart: unless-stopped
    ports:
      - "8095:8000"
    volumes:
      - tmhi_control_center_data:/data
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL

volumes:
  tmhi_control_center_data:
```

## First-Time Setup

1. Open the dashboard.
2. Go to `Settings`.
3. Save the gateway admin password.
4. Click `Test`.
5. Return to `Dashboard` and click `Refresh`.
6. Optional: add an OpenCellID API key for tower lookups.
7. Optional: save a map center for more accurate nearby-tower searches.

Most T-Mobile Home Internet gateways use:

```text
Gateway host: 192.168.12.1
Gateway API port: 8080
Username: admin
```

## Main Features

- Live gateway and internet status dashboard.
- Cellular signal scoring with RSRP, RSRQ, SINR, RSSI, and bars when available.
- Separate LTE and 5G NR cards with antenna source, CQI, bandwidth, PCI,
  EARFCN/NR-ARFCN, TAC, cell ID, and eNB/gNB identity when available.
- SQLite-backed signal history with 1-hour, 6-hour, 24-hour, and 7-day RSRP,
  SINR, and real gateway-temperature charts that are omitted when unavailable.
- Optional speed history from 5-minute intervals through monthly schedules,
  with a 24-hour-first chart, three test sizes, and up-front data-use estimates.
- Gateway model, firmware, uptime, update state, WAN, radio mode, registration,
  roaming, and cellular identity details.
- Wi-Fi SSID and gateway Wi-Fi radio controls when supported by the gateway API.
- Connected-device list with best-effort vendor/device identification.
- Tower map using Leaflet, OpenStreetMap, and optional OpenCellID data.
- Public-IP or saved-location map centering.
- Homelab readiness checklist, setup coach, signal tuning tips, and router
  offload/SQM workflow guidance.
- Redacted troubleshooting snapshot export for before/after placement notes.
- Connectivity probes, event history, and diagnostic sweeps.
- Reboot safety logic with dry-run mode, grace periods, cooldowns, and daily
  reboot limits.

## Volumes

The app stores settings and event history under:

```text
/data
```

Keep this volume if you want saved gateway login, map settings, OpenCellID
configuration, event history, and 14-day telemetry history to persist. It also
keeps up to two years of bounded speed-test history when that feature is enabled.

## Common Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `GATEWAY_HOST` | `192.168.12.1` | Gateway LAN IP |
| `GATEWAY_PORT` | `8080` | Gateway local API port |
| `GATEWAY_USERNAME` | `admin` | Gateway API username |
| `WEB_PORT` | `8095` | Host port when using Compose |
| `DRY_RUN` | `true` | Keeps reboot automation disabled until tested |
| `WATCHDOG_ENABLED` | `true` | Enables the Docker watchdog loop |
| `RESTART_SCHEDULE_DAYS` | empty | Days to restart the gateway, such as `mon,thu`; live even in Dry Run |
| `RESTART_SCHEDULE_TIME` | `04:00` | 24-hour restart time |
| `RESTART_SCHEDULE_TIMEZONE` | `UTC` | Time zone name for the restart time |
| `MAP_RADIUS_KM` | `0.8` | Tower lookup radius |
| `PUBLIC_IP_LOCATION_ENABLED` | `true` | Allows rough public-IP map fallback |
| `OPENCELLID_API_KEY` | empty | Optional tower lookup key |
| `SPEEDTEST_CADENCE` | `disabled` | `every_5_minutes`, `every_10_minutes`, `every_15_minutes`, `every_30_minutes`, `hourly`, `daily`, `weekly`, or `monthly` |
| `SPEEDTEST_PROFILE` | `gentle` | `gentle` (12 MB), `standard` (30 MB), `accurate` (125 MB), `extended` (300 MB), or `maximum` (1 GB) |
| `SPEEDTEST_RETENTION_DAYS` | `730` | Retain speed-test results for 30 to 730 days |
| `TELEMETRY_COLLECTION_ENABLED` | `true` | Keep building signal history when no browser is open |
| `TELEMETRY_SAMPLE_INTERVAL_SECONDS` | `60` | Background signal sample interval from 30 to 3,600 seconds |

The app also creates `/data/control-center.env` and can update settings from the
web UI.

## Security Notes

- Run this dashboard only on a trusted LAN.
- Do not expose it directly to the public internet.
- Store gateway credentials only on systems you control.
- Speed tests use Cloudflare's public measurement endpoints. Test traffic and
  measurement metadata leave the LAN; the result history is stored locally.

## Links

- GitHub: https://github.com/kevin1724/tmhi-control-center
- Docker Hub namespace: https://hub.docker.com/repositories/kevina1724
