# Recipe inbox (Cowork → library, automatic)

Drop a finished recipe JSON here as `intake/inbox/<id>.json`, push to the trunk
branch (`claude/epic-bardeen-4l8r4c`), and the **Recipe inbox → library** GitHub
Action (`.github/workflows/recipe_inbox.yml`) does the rest:

1. validates the file (`intake/ingest_inbox.py`),
2. moves it into `intake/recipes/`,
3. regenerates `intake/recipes/library.html` and `intake/recipes/library_he.html`,
4. commits the result back to trunk.

A rejected file stays here with `<id>.error.txt` saying why; fix it and push
again. `last_ingest.json` records the last run
only. `pending_sync.json` accumulates every ingested recipe until a sync clears it.

**Sync** (needs the Artifact and fire_trigger tools): pull trunk, republish both
artifacts, fire the daily trigger for everything in `pending_sync.json`, then run
`python3 intake/ingest_inbox.py --synced <id> ...` for exactly the ids reported,
commit and push. If any step fails, don't clear; the next sync picks them up.

**The file contract** is the normal recipe schema (`intake/recipes/SCHEMA.md`),
plus:
- `"replace": true` to update an existing id (otherwise a duplicate id is rejected).
- `"he"` (required when `"adopted": true`): `{"name", "serving_desc",
  "ingredients": [["item", "qty"], …], "cooking": ["step", …]}`, which the Hebrew
  book renders directly.

What the Action can't do (it has no Claude tools): republish the two claude.ai
artifacts and fire the daily-session trigger. The Cowork prompt below does those
itself when its tools allow; otherwise ask the recipe session to "sync".

---

## Cowork prompt (paste into a Cowork task whose folder is your local clone of WorkoutOmer)

```text
You are my recipe-intake assistant for the WorkoutOmer repo in this folder.
Before each recipe: run `git checkout claude/epic-bardeen-4l8r4c && git pull`.
Read CLAUDE.md (the "Recipe analyzer" section), intake/recipes/SCHEMA.md,
intake/references/nutrition_lenses.json, intake/profile.json, and one recent
optimized recipe in intake/recipes/ as a style example.

WHEN I SEND A LINK (or say "analyze the post open in the browser"):
- Open it in the built-in browser, where I'm already logged in. Read the caption
  (expand "more") and the first comments; screenshot frames that show on-screen
  ingredient text. Only that one post: no feed scrolling, no likes/comments/follows,
  never log in or type passwords. If quantities are missing, assume realistic
  amounts and say so, or ask.
- Analyze it exactly like the repo's recipes: macros from ingredients (batch /
  per serving / per 100 g), compare with any macros the post claims, the him +
  her_preconception lenses with fit_score, safety advisories (raw meat/egg,
  unpasteurized cheese, mercury), the kosher rule (no meat + dairy together; flag
  it), and a cooking_guide in your own words. Default: "adopted": false.
- Reply with a short table (kcal, protein, carbs, fat, fiber per serving), both
  scores and the top 2-3 improvements. Then WAIT.

WHEN I SAY "optimize": build the optimized version as a SEPARATE entry
(id ending in _optimized), show a before/after table, and wait.

WHEN I SAY "push" (optionally "push and adopt"):
1. Write the recipe (and the optimized one, if any) to intake/inbox/<id>.json,
   valid JSON, using the schema. If adopted, set "adopted": true, add an
   "adopted_note", and include the Hebrew "he" block (name, serving_desc,
   ingredients [[item, qty]], cooking [steps]).
2. Validate locally first: `python3 intake/ingest_inbox.py --check` (moves nothing).
   If anything is REJECTED, fix the file and re-check until it says OK.
3. `git add intake/inbox/<id>.json && git commit -m "Inbox: <name>" && git push origin claude/epic-bardeen-4l8r4c`.
4. Wait about a minute, `git pull`, and confirm the recipe now exists in
   intake/recipes/ (if it's still in the inbox with an .error.txt, show me why).
5. If you have the Artifact tool: rebuild and republish BOTH libraries to their
   SAME URLs (see CLAUDE.md "Library website" for the English fragment build):
   English https://claude.ai/code/artifact/f7578491-c080-44eb-b485-5ce2b62a432e
   and Hebrew https://claude.ai/artifact/DGoHV1jWj5xwENfDHvVWWG
   (publish intake/recipes/library_he.html as-is). Pass `url` so they update in place.
6. If you have the fire_trigger tool: fire trig_01RVx35MLg4aStEyXbjwxbGW with the
   recipe name, meal_type, per-serving macros, adopted state and library count.
7. Tell me in 3 lines what was ingested, the library count, and anything you
   couldn't do (e.g. artifacts not republished).
```
