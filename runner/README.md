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

## Calories
`runner/calories.js` — ACSM metabolic equations using **speed, distance, elevation
gain (incline) and your body weight**. Weight = latest weigh-in on/before the run
date from `data.js` BODYWEIGHT or `intake/data/metrics/weight.json` (the app shows a
live estimate using the latest weigh-in, or a weight set in Settings). Logged as
`kcal` on the exercise, with gross + net kcal in the note and in workouts.json.
Elevation uses a 3 m hysteresis filter so GPS altitude noise doesn't inflate it.

## Native Android app (recommended — tracks with screen off)
`runner/native/` wraps the same app in Capacitor with a background-GPS foreground
service (persistent "Omer Runner is tracking" notification), so tracking continues
with the screen locked or the app in the background.
`.github/workflows/runner_android.yml` builds it on every app change and publishes:
**https://github.com/obarkai36-creator/WorkoutOmer/releases/download/runner-android-latest/omer-runner.apk**
Install: open that link on the phone → allow "install unknown apps" for your browser
once → open the APK. New builds install over the old one (stable signing key in
`runner/native/debug.keystore` — a personal sideload key, not a Play Store key).
Cost: $0. (Play Store listing would be a one-time $25; not needed.)
iPhone: needs an Apple Developer account ($99/yr) + signing; not set up.

Set in phone settings → Apps → Omer Runner: Location = **Allow all the time** /
precise, Battery = **Unrestricted** (stops Android from killing the tracker).

## Voice guide + pace per 500 m
The voice guide says distance, pace since the last cue, average pace and how that compares with the goal
range (no comparison on interval runs). The button on the main screen switches between every 500 m,
every 1 km and off. Pace is kept for every 500 m (`segments` in the run file, `pace_segments` in
workouts.json, listed in the log note) and shown live and under "This phone" → Pace details.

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

## Web version limitation
The browser version pauses GPS when the screen locks — use it only as a fallback;
the native app above doesn't have this problem.

## Next-run goal + workout-log history
`runner/plan.mjs` → `runner/plan.json` (regenerated after every run, every `data.js`
change, and daily). It follows data.js RUN_PLAN (the 10K plan): current phase, baseline-vs-phase
target per run type (same rule as engine.js), and the next run-bearing day after
the engine's recommended session (easy=Push, quality=Pull, long=Cardio). Safety
overrides on top: long gap since last run, leg fatigue, high load ratio.
Everything works on branch claude/session-continuity-test-nez2sf (the live log). The app shows the goal, a live progress bar with pace cues (vibrates at the
goal distance), and your last 12 logged runs/walks. The unified daily dashboard
shows the same "Next run goal" line.

## Interval timer (quality runs)
Read from the plan's quality-run text (e.g. "5 × 3 min at ~6:00/km, 2 min easy jog between"
or "6-8 × (2 min run / 1 min walk)" → lower rep count), plus a 5 min warm-up and cool-down
unless the text gives them. ON by default when the next goal is the quality run; a tap on
the "⏱ Interval timer" button overrides it until the run is finished. Voice + vibration at
every change, a 10 s warning before each interval, halfway pace, each interval's pace and
the average; the regular distance cues pause meanwhile. Runs on moving time and is driven by
GPS fixes too, so it keeps going with the screen locked. Results are saved with the run
(`intervals`) and logged in data.js / workouts.json.
