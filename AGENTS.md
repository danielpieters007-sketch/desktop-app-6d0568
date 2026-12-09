# AGENTS.md

## Overview
De Keur onion measurement & data management tool (UI in Afrikaans). A static, single-file app made installable as a desktop PWA. No framework, no build step, no backend.

## Layout
- `public/index.html` — the entire app: styles, markup, and logic. State lives in `appData`, persisted to `localStorage` under key `deKeurUieData_v2` via `saveState()`. The UI is re-rendered from state by `render()`; the markup in `#contentArea` and the year/tab bars is overwritten on load.
- The second `<script>` block at the bottom of `index.html` holds PWA wiring: service worker registration, the always-visible install button (`#installBtn`, hidden only when running as the installed app; uses the `beforeinstallprompt` prompt when available, otherwise opens `#installDialog` with browser-specific steps), and `navigator.storage.persist()`.
- `public/manifest.webmanifest` — app name, colours, icons, `display: standalone`.
- `public/sw.js` — network-first for page navigations (falls back to cached `/` offline), stale-while-revalidate for other same-origin GETs. **Bump `CACHE_VERSION` when adding files to `APP_SHELL`.**
- `public/icons/` — `icon.svg` is the source; PNGs were rendered from it with `rsvg-convert` (maskable variant has the art scaled to 80% inside a full-bleed background).
- `netlify.toml` — publish dir `public`, no-cache headers for `sw.js`, the manifest, and `/` so updates reach installed apps quickly.

## Conventions / decisions
- Keep the app a single self-contained HTML file with no external requests so it works offline.
- User-facing text is Afrikaans; keep new labels consistent with existing emoji + Afrikaans button style.
- Data is device-local by design. Backup/restore uses the JSON shape produced by `exportJSON()`; `importJSON()` validates that each year has `bol`, `lof`, `weer`, `ekstra`.
- `display_override: window-controls-overlay` was intentionally not used: the header is not laid out around the title-bar area.
