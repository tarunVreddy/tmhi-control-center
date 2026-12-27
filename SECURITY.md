# Security policy

## Reporting a vulnerability

Please do not publish credentials, bearer tokens, cookies, Wi-Fi passwords, public IP addresses, or a working exploit in a public issue.

For ordinary bugs that do not expose sensitive information, use the GitHub bug-report template with sanitized logs.

For a security-sensitive issue, contact the repository owner privately through the contact method listed on their GitHub profile. Include only the minimum information required to reproduce the issue and redact secrets.

## Deployment guidance

- Keep the service on a trusted LAN.
- Do not expose the dashboard or API directly to the public internet.
- Keep `/data/control-center.env`, Docker secrets, and saved gateway credential files private.
- Run one control-center instance per gateway.
- Automatic reboots start once the gateway login is saved. Set `WATCHDOG_ENABLED=false` first if you do not want them.
