# SMART GEAR Android Local Server (experimental)

This is an optional LAN copy of the existing static site. It does not change the production site, Supabase data, checkout, or admin configuration.

## What it does
- Hosts the existing `public/` site from an Android phone on port 8080.
- Other devices connected to that phone's hotspot can open the local copy in a browser.
- The Android phone must remain powered on with the server process running.

## Requirements
- Android phone with Termux installed from its official F-Droid/GitHub distribution.
- A copy of this repository on the phone (download the ZIP for branch `feature/android-local-server` and extract it).
- Python 3 in Termux.

## Start
1. In Termux, run: `pkg update && pkg install python -y`
2. Change directory to the extracted repository's `android-local-server` folder.
3. Run: `bash start.sh`
4. Turn on the phone's Wi-Fi hotspot and connect the other device(s) to it.
5. Find the hotspot/LAN IPv4 address of the Android phone. In a second Termux session run `ip -4 addr`; look for the active hotspot interface address (often, but not always, `192.168.43.1`).
6. On a connected device, open `http://PHONE-IP:8080/` (replace PHONE-IP with the address found above).

## Important limits
- This serves files locally; it does not provide free mobile data or bypass an ISP/operator's access controls.
- If the phone has no internet, Supabase login/data, online orders, payment, AI, external review links, Live TV, and other remote services will not work. Only locally served static pages and already available browser/device data can be used.
- This local HTTP address is not a secure context, so browser Service Worker/PWA offline caching may not be available on it. The existing HTTPS production site keeps its own browser offline cache.
- Android may stop hotspot/server activity to save battery. Keep the phone awake while hosting.
- Use a private hotspot and share its password only with people you trust. Do not expose this server to public networks.
- Do not enter payment details or sensitive account information on an untrusted local network.
- This is an experimental LAN hosting option, not a replacement for the production website.

Stop the server with Ctrl+C in Termux.
