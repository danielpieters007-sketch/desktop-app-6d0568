# AGENTS.md

## Overview
De Keur onion measurement & data management tool (UI in Afrikaans). An installable desktop PWA with a static frontend and optional Netlify-backed account sync. The only frontend build step bundles the Identity client as a same-origin asset.

## Layout
- `public/index.html` — app styles, markup and measurement logic. State lives in `appData`, persisted via `saveState()`; unsigned users use the `deKeurUieData_v2` browser storage key. The UI is re-rendered from state by `render()`; the markup in `#contentArea` and the year/tab bars is overwritten on load.
- `public/workspace-sync.js` — email sign-in UI and offline cache for each signed-in account. `netlify/functions/workspace.mts` stores and retrieves the authenticated account's workspace using the schema in `db/schema.ts`.
- The second `<script>` block at the bottom of `index.html` holds PWA wiring: service worker registration, the always-visible install button (`#installBtn`, hidden only when running as the installed app; uses the `beforeinstallprompt` prompt when available, otherwise opens `#installDialog` with browser-specific steps), and `navigator.storage.persist()`.
- `public/manifest.webmanifest` — app name, colours, icons, `display: standalone`.
- `public/sw.js` — network-first for page navigations (falls back to cached `/` offline), stale-while-revalidate for other same-origin GETs. **Bump `CACHE_VERSION` when adding files to `APP_SHELL`.**
- `public/icons/` — `icon.svg` is the source; PNGs were rendered from it with `rsvg-convert` (maskable variant has the art scaled to 80% inside a full-bleed background).
- `netlify.toml` — publish dir `public`, no-cache headers for `sw.js`, the manifest, and `/` so updates reach installed apps quickly.

## Conventions / decisions
- Keep measurement entry and graphs usable offline. Auth and sync are same-origin requests and must not be cached by the service worker.
- User-facing text is Afrikaans; keep new labels consistent with existing emoji + Afrikaans button style.
- Data stays device-local unless users sign in and sync. Keep local-only and account-specific copies separate. Backup/restore uses the JSON shape produced by `exportJSON()`.
- `display_override: window-controls-overlay` was intentionally not used: the header is not laid out around the title-bar area.
