---
name: log
description: Log the user's daily health message (food, coffee, supplements, sleep, weigh-in, steps, retainers, EOD) in the WorkoutOmer repo with the tested log_day.py script. Use for every daily-log message and for corrections to logged items.
---

# Log a message

1. Turn the whole message into ONE JSON object and pipe it in:

```bash
LOG_TRAILER="<the session's commit attribution lines>" python3 intake/log_day.py <<'J'
{"date": "2027-01-01", "message": "breakfast, espresso",
 "items": [
  {"time": "08:30", "food": "yellow_cheese", "qty": 3},
  {"time": "08:30", "coffee": "double_espresso"},
  {"time": "09:00", "supp": "essential5"},
  {"time": "12:00", "meal": "Lunch", "name": "Chicken balls (homemade, veg-loaded)", "qty": "250 g",
   "kcal": 440, "protein_g": 38.75, "carbs_g": 20, "fat_g": 21.75, "fiber_g": 2.5,
   "micros": {"zinc_mg": 3, "selenium_mcg": 50}, "time_approx": true}]}
J
```

It pulls, updates the day file, micros and mirrors, exports, checks, commits, pushes and prints
the totals, what is left and the missing supplements. On any problem it says NOT LOGGED and puts
every file back.

| Field | Meaning |
|---|---|
| `items[].food` + `qty` | everyday food, `qty` in its unit; list keys with `--foods` (data in `intake/references/quick_foods.json`; add a food there once it recurs) |
| `items[].coffee` / `.supp` | `espresso`, `double_espresso` / `mayven`, `essential5`, `omega3`, `creatine` |
| other item | explicit `name`, `qty`, all five macros, `micros`; `shots` for other coffees |
| `meal`, `note`, `time_approx` | "Lunch — " prefix, free note, time not given by the user |
| `sleep` | `"23:20-8:00"`; required when the message opens a new day, except while tracking is paused (`SLEEP_PAUSES` in generate_dashboard.py) |
| `remove` | `[{"time": "19:00", "name": "yogurt"}]`; swap = remove + item in one call |
| `weigh` | `{"weight_kg": 81.1, "body_fat_pct": 26.9, ...}` (keys as in metrics/weight.json) |
| `events`, `retainers` | `[{"time": "21:00", "type": "self"}]`, `true`/`false` only if the user said so |
| `steps`, `eod` | `"steps": 6000, "eod": true` closes the day |
| `assumptions` | estimates worth recording |
| `allow_past` | `true` only when the user asked to correct a day that is already closed |

`--dry-run` shows the result without writing. `--no-push` commits only.

2. Reply with a short summary (CLAUDE.md rules: totals vs targets, missing supplements, estimates
   stated, no next workout).

Rules that the script can't know:
- Supplements only when the user said they took them. Say so when a weight or time is a guess.
- "From the library": sync `intake/recipes` first (CLAUDE.md), then log with the recipe's macros.
- Workouts: edit data.js and metrics/workouts.json by hand first (CLAUDE.md pipeline, step 3) and set
  `workout_today` in the day file; then run this script, which commits those edits too. Never re-log `runId` runs.
- Don't put receipts, order details or other people's contact details in the log: the repo is public.

# The safety check

`.githooks/pre-commit` runs `intake/check_day.py --staged` on every commit in a clone where
`git config core.hooksPath .githooks` is set (log_day.py sets it). It blocks broken files, caffeine that
doesn't match the coffees, a daily supplement logged twice or without its micros, site data out of step
with the log, lost metric entries, and changes to a closed day. For an intended correction outside
log_day.py: `ALLOW_PAST=2026-12-24 git commit ...`. Never use `--no-verify`; fix the cause.
