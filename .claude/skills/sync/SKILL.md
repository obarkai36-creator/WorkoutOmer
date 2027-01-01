---
name: sync
description: Sync the recipe library after recipes land on trunk (Cowork/laptop inbox or manual adds) - verify, update both library artifacts, notify the daily-tracking session, clear pending_sync.json. Run when the user types /sync or says "sync".
disable-model-invocation: true
---

# Recipe library sync

Do every step in order. Don't skip any. Stop and tell the user if a check fails.

1. **Pull trunk.** `git fetch origin claude/epic-bardeen-4l8r4c` and check it out on the dev branch
   (`git checkout -B claude/recipe-analyzer-macro-tracking-juwb8i FETCH_HEAD`).
2. **Read `intake/inbox/pending_sync.json`.** Sync EVERY entry in it, not just `last_ingest.json`.
   If it's empty, say so and stop. For each id, confirm:
   - `intake/recipes/<id>.json` exists
   - it appears in `intake/recipes/library.html` (an `id='<id>'` article)
   - if adopted, it also appears in `intake/recipes/library_he.html`
   If anything is missing, stop and report. Don't regenerate to paper over it.
3. **Update both artifacts at their SAME links** (never create new ones). Use the claude-artifacts
   tools: `get_artifact` for the live version, then `publish_files` with `slug` + `base_version`,
   publishing the generated file as `index.html`. The generators already emit full pages (doctype,
   title, claude:search meta), so publish them as-is.
   - English: slug `f7578491-c080-44eb-b485-5ce2b62a432e` ← `intake/recipes/library.html`
   - Hebrew: slug `63625817-eaf7-45c2-b3cd-34aba1fd7f65` ← `intake/recipes/library_he.html`
   When reporting, say "updated", not "published".
4. **Fire `trig_01RVx35MLg4aStEyXbjwxbGW` once** (`fire_trigger`) to notify "Exercise & Lifestyle
   Tracking". `text` lists, for every pending recipe: name, id, meal_type, serving grams,
   kcal / protein / carbs / fat / fiber per serving, adopted or reference. End with the total library
   count and the number in rotation, read from library.html's header line.
5. **Only if steps 3 and 4 both succeeded:** `python3 intake/ingest_inbox.py --synced <ids...>`, then
   commit `intake/inbox/pending_sync.json` (message "Sync: clear pending (<ids>)" plus the session's
   attribution lines) and push to `claude/epic-bardeen-4l8r4c` (and the dev branch). If anything
   failed, leave the list alone.
6. **Report:** a table of the synced recipes, library count / in rotation, whether each artifact was
   updated (with links), whether the trigger fired, and what's still pending.
