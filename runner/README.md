# 🏃 Omer Runner

Standalone GPS run/walk tracker (installable web app / PWA) that logs every
finished session into the main workout dashboard automatically — no manual entry.

## How the automation works
1. **Record** — Start → GPS tracks distance, moving time, pace, km splits, elevation gain. Pause/Resume supported; screen kept awake (Wake Lock).
2. **Finish** — the session summary is saved on the phone and committed to
   `runner/runs/<id>.json` through the GitHub API. No signal? It's queued and
   uploads automatically when the phone is back online.
3. **Ingest** — `.github/workflows/runner_ingest.yml` runs `runner/ingest.mjs`, which
   adds the session to `data.js` WORKOUTS (Outdoor Run / Long Run ≥8 km / Outdoor Walk)
   and `intake/data/metrics/workouts.json`, refreshes the training snapshot, and commits.
   The dashboards pick it up on next build — fatigue, aerobic panel, ACWR, all of it.

## Permissions
- **Location** — requested on first Start (needs HTTPS, provided by GitHub Pages).
- **Internet** — for syncing; the app shell itself works offline.

## One-time setup (phone)
1. Open `https://obarkai36-creator.github.io/WorkoutOmer/runner/` in Safari/Chrome → Share → **Add to Home Screen**.
2. Create a fine-grained GitHub token: Settings → Developer settings → Fine-grained tokens →
   only this repo → **Contents: Read and write**. Paste it in the app's Settings → Test connection.
3. Allow location ("While Using the App" / precise).

## Privacy
The repo is public, so **only the summary is uploaded — never the GPS route.**

## Limitation
Browsers pause GPS when the screen is locked or the app is backgrounded (especially iOS).
Keep the app open on screen during the session (Wake Lock keeps it on). True background
tracking needs a native app wrapper (e.g. Capacitor) — a possible phase 2.
