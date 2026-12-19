# Session notes (trimmed 2026-12-14 — full history in git log of this file)

## Basics
- Reply in English, even when the user writes in Hebrew.
- Branch `claude/session-continuity-test-nez2sf`. Start each day with
  `git fetch origin <branch> && git reset --hard origin/<branch>` (another
  session — the Omer Runner ingest — also pushes here; on a rejected push,
  `git fetch && git merge --no-edit FETCH_HEAD`, then push).
- Repo is public: never store other people's contact details.

## Backlog mode (from 2026-12-14; moved to a Claude Doc 2026-12-19, per user)
- The user writes entries in the Claude Doc "WorkoutOmer backlog"
  https://claude.ai/artifact/G3S9BWHN3RsHkjB7BoQHxn (doc id
  `79d00fa8-7dc3-4811-9c9e-b9aa4e6c101b`, body node `a7f77dc8-fa51`), one entry
  per line under a day line (`19.12.26`). The old Google Doc is retired.
- Two scheduled tasks (07:52 / 19:52 Israel) fire into this session. Each batch:
  1. Read the doc (Claude Docs `read`, outline/view).
  2. DELETE lines already starting with ✓ (they were logged last round and
     kept one round for the user to check). Day lines with nothing left under
     them go too.
  3. Log every unmarked line; export + commit + push ONCE per batch.
  4. Prefix each line just logged with "✓ " (don't change its words).
  5. If the batch logged an EOD line, add the next day's date line (DD.MM.YY)
     at the bottom of the doc so the user can just start typing.
  6. Reply with a short summary (day totals vs targets, missing supplements,
     next workout if one was logged).
- If the user edits a ✓ line and removes the ✓, treat it as a correction:
  fix the logged entry, then re-mark it.
- Direct chat messages are still handled live as before.
- EOD close-out (steps, retainers, `generate_dashboard.py --unified`) happens
  in the batch that contains the EOD line, or the next morning's batch.

## Logging pipeline (per batch)
1. Edit `intake/data/intake/<date>.json` (items, sleep, caffeine_shots,
   steps, in_progress, micros_sperm_priority).
2. Mirrors under `intake/data/metrics/`: sleep.json, ejaculation.json
   (self/partnered), retainers.json, weight.json, workouts.json `entries`
   (must be appended manually for every workout — the energy score reads it).
3. Workouts: data.js SNAPSHOT rows + new WORKOUTS block at the top; new
   exercises go into EXERCISE_LIBRARY and the right PROGRAM slot; then
   `node sync_training_snapshot.mjs && node export_training_state.mjs`
   (run from `intake/`). Don't re-log runs the Omer Runner app already
   auto-logged (entries with `runId:`) — only add detail.
4. `python3 export_site_data.py <date>` (from `intake/`), commit, push.
5. EOD: steps, `in_progress: false`, `python3 generate_dashboard.py <date> --unified`,
   export. Retainers: only note it if the last 3 CALENDAR nights are all
   unworn/unlogged (goal 2x/week); don't ask otherwise.
- Untracked-food days: `exclude_from_monthly_macros: true` + `exclude_reason`;
  items logged before the request stay. Still log supplements, caffeine,
  workouts, sleep, lifestyle.

## Targets & references
- Targets (profile.json): 2050 kcal, 165p, 190c, 65f, 32 fiber.
- Food refs: Danone PRO 112kcal/20p; Angel PRO pita ×2 = 251.2/25.8p/28.4c/2.4f/7.4fb;
  yellow cheese 9% 50kcal/7.5p/2.25f per slice; cherry tomato ~2.65kcal;
  Simfonia 1.08kcal/g (verified); Catalina 20g = 61.2kcal; Quest frosted
  cookie 90kcal/5p; burgul salad ref ≈40kcal/30g spoon; "regular salad"
  = 578kcal/19.9p/57c/32.5f/10.7fb (scale by fraction).
- Supplements (all zero-kcal items): Mayven (zinc 2.8, folate 100),
  Essential-5 "Advance Physician Formulas Vitamin C+D3+E+Zinc+Selenium"
  (C 1000mg, D 2000IU, E 134mg, zinc 20mg, Se 100mcg), omega-3 (1000mg
  EPA/DHA; skip-OK when fish covers it), creatine 5g.
- Paused/stopped (`SUPPLEMENT_PAUSES` in generate_dashboard.py): Rhinolast
  spray (ran out) and Bilaxten — open-ended; Steronase stopped. No allergy
  reminders. Set real end dates if the user restarts.

## Training
- Program: Push / Pull / Legs + Cardio (`PROGRAM` in data.js;
  engine.js `programRecommendation()`). `PROGRAM.schedule`
  {"YYYY-MM-DD": day} forces a day (skipped once that day is logged).
  `PROGRAM.queue` {since, order:[...]} forces an ORDER of upcoming sessions
  (walks don't count as Cardio; only runs). Set 2026-12-19: Pull → Push →
  Cardio → Legs.
- 10K goal: 60-65 min by end of Feb 2027. `RUN_PLAN` in data.js (Base→12-21,
  Build→01-18, Specific→02-15, Taper→02-28); Push = easy run after lifting,
  Pull = quality run, Cardio = long run, Legs none. Baselines: quality 2 km
  in 11:35 (11-28); long 5.0 km in 33:12 (12-11); right shin got sore on the
  treadmill 12-05 — watch it. Next long run 5.5 km, +0.5 km/week.
- Barbell lifts (SNAPSHOT `bar:`) are logged/prescribed PER SIDE; store
  total = 2×side + bar. Bare numbers for these lifts = per side.
- Every time training comes up, list the next session from
  `training_full.json` recommendation with each target.
- Ad-hoc adjusted plans → day file `planned_workout` {section, note,
  exercises:[{name,last,target,reasoning}]}.
- Push/pull corrective bias only if `bal.pushPull` leaves 0.8-1.3.

## Site (`docs/`, GitHub Pages)
- Bump `?v=` in docs/index.html whenever app.js/style.css change
  (currently `20261204-1`).
- Never drop a panel just because its data is empty — show an empty state.
- Copy button includes optional rows.

## Other standing rules
- Stats/recaps: compute from raw source data, verify surprising numbers.
- Monthly recap is manual: `python3 generate_monthly_recap.py <YYYY-MM>`,
  check git status, commit, push, send the file.
- Standing permission to suggest deloads and food/caffeine/alcohol changes.
- Warn before uploads near the ~32MB request cap.
- Recipes: `intake/recipes/<id>.json` (schema in SCHEMA.md), both lenses
  (him / her_preconception), cooking_guide for cook-yourself recipes,
  regenerate `generate_recipe_card.py` and republish the library artifact
  https://claude.ai/code/artifact/f7578491-c080-44eb-b485-5ce2b62a432e
- Sun vitamin D estimates: ~15 IU/min small area, ~90 IU/min large area at
  midday, ~30 IU/min running gear; flag as rough.
