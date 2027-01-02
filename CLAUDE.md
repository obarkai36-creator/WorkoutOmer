# Session notes (trimmed 2026-12-14 — full history in git log of this file)

## Basics
- Reply in English, even when the user writes in Hebrew.
- Branch `claude/session-continuity-test-nez2sf`. Start each day with
  `git fetch origin <branch> && git reset --hard origin/<branch>` (another
  session — the Omer Runner ingest — also pushes here; on a rejected push,
  `git fetch && git merge --no-edit FETCH_HEAD`, then push).
- Repo is public: never store other people's contact details.

## Daily entry mode (from 2026-12-19, per user)
- The user sends the whole day in ONE chat message at day's end (often from a
  phone widget). Log everything in that message in one pass: one export +
  commit + push for the batch, close out the day (EOD), then reply with a short
  summary (day totals vs targets, missing supplements; no next workout, see Training).
- The earlier backlog setups are retired: the Google Doc was trashed, the
  Claude Doc backlog was deleted (2026-12-19), and both scheduled batch tasks are disabled.
- Occasional mid-day messages are still logged live as before.

## Logging pipeline (per daily message)
- Use the `log` skill (`python3 intake/log_day.py`, one JSON per message): it does steps 1, 2, 4 and 5 below
  and rolls back on any problem. Workouts (step 3) are still edited by hand first. The steps are the fallback.
- New clone: `git config core.hooksPath .githooks` (pre-commit check, `intake/check_day.py`). A closed day may
  only change with `ALLOW_PAST=<date>` / `"allow_past": true`, on the user's request. Never `--no-verify`.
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
- Sleep tracking is OFF from 2027-01-02 until the user says otherwise (`SLEEP_PAUSES` in generate_dashboard.py):
  don't ask for it, days open without it, scores leave it out. To resume, set the end date there.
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
  (walks don't count as Cardio; only runs). Set 2026-12-31 (per user): Pull
  (likely Fri 01-01) → Cardio (long run, moved to Mon 01-04, sore after tennis) → Legs.
- Tight calves since 12-29 (per user): Push done without a run, intervals dropped until the next Pull; tennis 1 h
  on 12-30. `RUN_PLAN.next` {kind, since, note, day, date?} forces the next run (site day + runner app) until a run
  is logged after `since`; `RUN_PLAN.skip` {day, date | until} = no run that date / up to that date (now: Pull until 01-01). Tennis = aerobic library exercise, `durationMin` only.
- 10K goal: 60-65 min by end of Feb 2027. `RUN_PLAN` in data.js (Base→12-21,
  Build→01-18, Specific→02-15, Taper→02-28); Push = easy run after lifting,
  Pull = quality run, Cardio = long run, Legs none. Baselines: quality 2 km
  in 11:35 (11-28); long 6.0 km in 38:59 (12-25); right shin got sore on the
  treadmill 12-05 (pain-free on the 12-25 6 km outdoors) — watch it. Next long run 6.5 km, +0.5 km/week (keep `RUN_PLAN` Build long text in step).
- Barbell lifts (SNAPSHOT `bar:`) are logged/prescribed PER SIDE; store
  total = 2×side + bar. Bare numbers for these lifts = per side.
- Do NOT add the "next workout" to replies (2026-12-26, per user). List it, from the
  `training_full.json` recommendation with each target, only when the user asks for it.
- Ad-hoc adjusted plans → day file `planned_workout` {section, note,
  exercises:[{name,last,target,reasoning}]}. Once done: `completed: true` + `done` per
  exercise (the site then shows it as Completed; the regular cycle stays the next session).
- Form rebuild (2026-12-22, per user): Incline DB Curl and Incline Hammer Curl
  stay at 16kg each until the user says otherwise. SNAPSHOT `stayAtWeight`
  makes the target repeat the latest session; remove it to resume progression.
- Dead Hang is a single hang permanently (2026-12-22, per user), never multi-set.
- Muscle fatigue (reworked 2027-01-01, per user: legs read ~1% two days after tennis): lifting = volume vs reference
  session; cardio/sport = library `impact` (% per hour at RPE 6), `family` = first time in 3 weeks hits harder;
  `strain` = lower back from lifts. Section % = its most tired muscle; Cardio readiness follows Legs. ACWR is separate.
  When the user says how sore they are, add a `SORENESS` entry at the top in data.js (scale there); ask nothing extra.
- Push/pull corrective bias only if `bal.pushPull` leaves 0.8-1.3.

## Site (`docs/`, GitHub Pages)
- Live URL: https://obarkai36-creator.github.io/WorkoutOmer/ (Pages serves from
  inside `docs/`: no `/docs/` in the URL, and repo-root files such as data.js and
  runner/ are NOT published). Test locally with `docs/` as the server root.
- Night design locked 2026-12-23 (per user): five pages (Today / Train / Fuel /
  Body / Progress), no modals, bottom tab bar on phones, theme picker with
  Night as default. `app.js` = data + detail panels; `pages.js`/`pages.css` =
  page shell, themes, newer charts (history: `docs/data/training_history.json`,
  written by export_training_state.mjs; never fetch files outside docs/).
  A new Training panel needs a match in `TRAIN_GROUPS` (else it lands in Log).
- Bump `?v=` in docs/index.html whenever app.js/pages.js/style.css/pages.css
  change (currently `20270102-1`). Installable (manifest + network-first sw.js).
  Previous design, still openable: docs/_archive/pre-night-2026-12-23/.
- Never drop a panel just because its data is empty — show an empty state.
- Copy button includes optional rows.

## Other standing rules
- Stats/recaps: compute from raw source data, verify surprising numbers.
- Monthly recap is manual: `python3 generate_monthly_recap.py <YYYY-MM>`,
  check git status, commit, push, send the file.
- Standing permission to suggest deloads and food/caffeine/alcohol changes.
- Warn before uploads near the ~32MB request cap.
- Library foods: new recipes land on the default branch first. BEFORE logging anything "from the
  library", run `git fetch origin claude/epic-bardeen-4l8r4c && git checkout FETCH_HEAD -- intake/recipes`
  (check `git diff --stat HEAD FETCH_HEAD -- intake/recipes` for local-only edits first). "Latest" = newest `created`.
- Recipes: `intake/recipes/<id>.json` (schema in SCHEMA.md), both lenses
  (him / her_preconception), cooking_guide for cook-yourself recipes,
  regenerate `generate_recipe_card.py` and republish the library artifact
  https://claude.ai/code/artifact/f7578491-c080-44eb-b485-5ce2b62a432e
- Sun vitamin D estimates: ~15 IU/min small area, ~90 IU/min large area at
  midday, ~30 IU/min running gear; flag as rough.
