# De Keur — Uie Meting & Data Bestuur

An onion-measurement and season data tool for De Keur: per-season data entry, the Uieloop template (LU 1 & LU 2), bulb sizes, leaf lengths, weather data, stand/weights/water/rot, and custom line graphs that compare years.

The site is an **installable desktop app** (Progressive Web App). It opens in its own window with its own icon and works fully offline after the first visit.

## Installing the app

- **Chrome / Edge (Windows, macOS, Linux, ChromeOS):** open the site and click **🖥️ Installeer Toep** in the header, or the install icon in the address bar.
- **Safari (macOS Sonoma+):** File → Add to Dock.
- **iPhone / iPad:** Share → Add to Home Screen.

## Data

All data is saved on the device (browser `localStorage`) — nothing is sent to a server. Use **💾 Rugsteun Alles (JSON)** to make a backup and **📂 Laai Rugsteun In (JSON)** to restore it, also to move data between computers or from an older copy of the page.

## Technology

- Plain HTML, CSS and JavaScript in a single page (`public/index.html`), no build step
- Web App Manifest + service worker for installability and offline use
- Hosted on Netlify

## Running locally

```bash
netlify dev --port 8889
```

or serve the `public/` folder with any static file server. Service workers need `http://localhost` or HTTPS.
