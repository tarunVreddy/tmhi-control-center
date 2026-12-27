# Gateway Wi-Fi Configuration API

The retired Android app used no gateway endpoint that this app lacks, but it did
more with the Wi-Fi configuration calls: it could back up and restore each
network's name and password. The web dashboard does not do this. These notes
record how it worked in case that is wanted here.

## Calls

All need a bearer token from `POST /TMI/v1/auth/login`.

| Call | Purpose |
| --- | --- |
| `GET /TMI/v1/network/configuration/v2?get=ap` | Read the Wi-Fi configuration |
| `POST /TMI/v1/network/configuration/v2?set=ap` | Replace it |

Firmware without `v2` uses `/network/configuration?get=ap` and `?set=ap`.

A TMO-G5AR returns this shape. The values here are examples:

```json
{
  "2.4ghz": {"isRadioEnabled": true},
  "5.0ghz": {"isRadioEnabled": true},
  "6.0ghz": {"isRadioEnabled": true},
  "ssids": [
    {
      "ssidName": "ExampleNetwork",
      "wpaKey": "example-password",
      "encryptionMode": "...",
      "encryptionVersion": "...",
      "guest": false,
      "isBroadcastEnabled": true,
      "2.4ghzSsid": true,
      "5.0ghzSsid": true,
      "6.0ghzSsid": true
    }
  ]
}
```

## What The Dashboard Does Not Use

- **Reading the Wi-Fi password.** `wpaKey` comes back in plain text on the
  TMO-G5AR. The dashboard replaces it with `[redacted]`. Other firmware may
  leave it out or mask it, so the Android app ignored empty values, values made
  only of `*` or `•`, and the words `hidden`, `redacted` and `null`. It also
  accepted the key names `password`, `passphrase`, `wpaPassphrase`,
  `preSharedKey`, `psk`, `securityKey` and `wifiPassword`.
- **Setting the Wi-Fi password.** Write a new `wpaKey` in the `set=ap` body.
- **Changing any network.** The dashboard renames only the entries that have the
  name it shows, which is the first network's. The Android restore could change
  every network, matching each saved one by position in the payload, then band,
  then name.

## Writing Safely

- `set=ap` takes the whole configuration, not a patch. Read it, change the fields
  in that copy, and post all of it back, including every `wpaKey`. Never post a
  redacted copy, which would set the password to `[redacted]`.
- Applying a change can briefly disconnect Wi-Fi clients.
- A saved backup contains the Wi-Fi password. The Android app encrypted its
  backups and kept them on the phone.

Reading was checked on a TMO-G5AR. The write behavior comes from the Android
code, and restoring a password was not tested on physical hardware.

The code is in Git history: `restoreWifi()` and `wifiNetworkProfiles()` in
`android/app/src/main/java/com/kevin1724/tmhicontrolcenter/core/GatewayClient.kt`
at commit `b34da45`.
