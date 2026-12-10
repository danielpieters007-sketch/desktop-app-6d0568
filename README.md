# De Keur — Uie Meting & Data Bestuur

An onion-measurement and season data tool for De Keur: per-season data entry, the Uieloop template (LU 1 & LU 2), bulb sizes, leaf lengths, weather data, stand/weights/water/rot, and custom line graphs that compare years.

The site is an **installable desktop app** (Progressive Web App). It opens in its own window with its own icon. Data entry and graphs work offline after the first visit; sign-in and sync need a connection.

## Installing the app

- **Chrome / Edge (Windows, macOS, Linux, ChromeOS):** open the site and click **🖥️ Installeer Toep** in the header, or the install icon in the address bar.
- **Safari (macOS Sonoma+):** File → Add to Dock.
- **iPhone / iPad:** Share → Add to Home Screen.

## Data

Without signing in, data stays in your browser. To link two computers:

1. On the computer with your current data, open the same published app address and select **✉️ Teken in om te sinkroniseer**. Create an account and confirm your email address.
2. Sign in there first. If prompted, choose **Gebruik toesteldata** to copy your existing measurements into your account. Wait for **Data gesinkroniseer**.
3. Open the same app address on the second computer and sign in to the same account. The saved measurements load automatically. Existing device-only data on that computer stays separate and is visible when signed out.

Offline edits in the signed-in workspace are saved locally and sync when the app is online again. When both computers edit the same saved version before syncing, the app asks which copy to keep rather than overwriting either automatically. Use **💾 Rugsteun Alles (JSON)** before resolving a conflict, or to back up the current workspace at any time. Use **📂 Laai Rugsteun In (JSON)** to restore a backup. Different site addresses, including previews, have separate browser storage; use a JSON backup to transfer records if needed.

## Technology

- Plain HTML, CSS and JavaScript; Netlify bundles the browser Identity client as a same-origin asset
- Web App Manifest + service worker for installability and offline use
- Netlify Identity for email sign-in and a Netlify Function with Netlify Database for account-scoped sync

## Running locally

```bash
npm ci
npm run bundle:identity
netlify dev --port 8889
```

Use a Netlify deployment to verify email delivery and account sync. A static server can serve the offline-only workflow; service workers require `http://localhost` or HTTPS.
