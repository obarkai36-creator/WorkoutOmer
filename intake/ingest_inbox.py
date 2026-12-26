#!/usr/bin/env python3
"""
Ingest recipe files dropped into intake/inbox/ into the recipe library.

The Cowork flow (see intake/inbox/README.md) writes one finished recipe JSON per
file into intake/inbox/ and pushes. This script — run by the recipe_inbox GitHub
Action, or by hand — validates each file, moves it into intake/recipes/, and
regenerates both libraries (English library.html + Hebrew library_he.html).

Rules:
  - Required fields must be present (see REQUIRED) or the file is rejected and
    left in the inbox with a <name>.error.txt next to it explaining why.
  - An id that already exists in intake/recipes/ is rejected unless the file sets
    "replace": true (used for "update this recipe" requests).
  - Adopted recipes must carry a Hebrew "he" block (name, serving_desc,
    ingredients [[item, qty], ...], cooking [...]) unless the id already has a
    hand-written entry in generate_library_he.py.

`--check` validates only (no move, no regenerate, no report) — for a local dry run.

Exit code 0 = nothing failed (including "inbox empty"); 1 = at least one reject.
Prints one summary line per file, and writes intake/inbox/last_ingest.json (last
run only). Every ingested recipe is also added to intake/inbox/pending_sync.json,
which accumulates across runs until the "sync" step clears it:

`--synced <id> [<id> ...]` removes those ids from pending_sync.json. Run it only
after both artifacts are republished and the daily-session trigger has fired.
"""
import glob
import json
import os
import subprocess
import sys
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
INBOX = os.path.join(HERE, "inbox")
RECIPES = os.path.join(HERE, "recipes")
PENDING = os.path.join(INBOX, "pending_sync.json")
NOT_RECIPES = {"last_ingest.json", "pending_sync.json"}

REQUIRED = ["id", "name", "source", "servings", "serving_desc", "serving_g",
            "ingredients", "per_serving", "analysis", "adopted", "meal_type",
            "cooking_guide"]
MEALS = {"Chicken", "Fish", "Beef", "Bread", "Snack", "Dessert", "Other"}


def check(r, path):
    errs = [f"missing field: {k}" for k in REQUIRED if k not in r]
    if errs:
        return errs
    if not isinstance(r["id"], str) or not r["id"] or "/" in r["id"]:
        errs.append("id must be a plain non-empty string")
    if os.path.splitext(os.path.basename(path))[0] != r["id"]:
        errs.append(f"file name must be <id>.json (id is {r['id']!r})")
    if r["meal_type"] not in MEALS:
        errs.append(f"meal_type must be one of {sorted(MEALS)}")
    if not isinstance(r["adopted"], bool):
        errs.append("adopted must be true/false")
    ps = r["per_serving"]
    for k in ("kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"):
        if not isinstance(ps.get(k), (int, float)):
            errs.append(f"per_serving.{k} must be a number")
    for lens in ("him", "her_preconception"):
        if not isinstance(r["analysis"].get(lens, {}).get("fit_score"), (int, float)):
            errs.append(f"analysis.{lens}.fit_score must be a number")
    if not isinstance(r["serving_g"], (int, float)) or r["serving_g"] <= 0:
        errs.append("serving_g must be a positive number")
    exists = os.path.exists(os.path.join(RECIPES, f"{r['id']}.json"))
    if exists and not r.get("replace"):
        errs.append(f"id {r['id']!r} already exists — set \"replace\": true to update it")
    if r["adopted"]:
        sys.path.insert(0, HERE)
        import generate_library_he as he_gen  # noqa: E402
        if r["id"] not in he_gen.HE:
            he = r.get("he")
            if not (isinstance(he, dict) and all(k in he for k in ("name", "serving_desc", "ingredients", "cooking"))):
                errs.append("adopted recipes need a Hebrew 'he' block: name, serving_desc, ingredients, cooking")
    return errs


def load_pending():
    if not os.path.exists(PENDING):
        return []
    with open(PENDING, encoding="utf-8") as fh:
        return json.load(fh)["pending"]


def save_pending(entries):
    with open(PENDING, "w", encoding="utf-8") as fh:
        json.dump({"pending": entries}, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def mark_synced(ids):
    pending = load_pending()
    unknown = set(ids) - {e["id"] for e in pending}
    if not ids or unknown:
        print("nothing cleared — " + (f"not pending: {sorted(unknown)}" if unknown else "give at least one id"))
        return 1
    left = [e for e in pending if e["id"] not in ids]
    save_pending(left)
    print(f"cleared {len(pending) - len(left)}, still pending: {[e['id'] for e in left]}")
    return 0


def main():
    if "--synced" in sys.argv:
        return mark_synced(sys.argv[sys.argv.index("--synced") + 1:])
    check_only = "--check" in sys.argv
    files = sorted(f for f in glob.glob(os.path.join(INBOX, "*.json"))
                   if os.path.basename(f) not in NOT_RECIPES)
    report = {"date": date.today().isoformat(), "ingested": [], "rejected": []}
    if not files:
        print("inbox empty — nothing to ingest")
        return 0
    for f in files:
        name = os.path.basename(f)
        try:
            r = json.load(open(f, encoding="utf-8"))
        except Exception as e:  # malformed JSON
            errs = [f"not valid JSON: {e}"]
            r = None
        else:
            errs = check(r, f)
        if check_only:
            print(("REJECTED " + name + ": " + "; ".join(errs)) if errs else ("OK " + name))
            report["rejected" if errs else "ingested"].append(name)
            continue
        if errs:
            open(f[:-5] + ".error.txt", "w", encoding="utf-8").write("\n".join(errs) + "\n")
            report["rejected"].append({"file": name, "errors": errs})
            print(f"REJECTED {name}: " + "; ".join(errs))
            continue
        replaced = r.pop("replace", False)
        r.setdefault("created", report["date"])
        r["updated"] = report["date"]
        dest = os.path.join(RECIPES, f"{r['id']}.json")
        json.dump(r, open(dest, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        os.remove(f)
        err_file = f[:-5] + ".error.txt"
        if os.path.exists(err_file):
            os.remove(err_file)
        ps = r["per_serving"]
        entry = {"id": r["id"], "name": r["name"], "meal_type": r["meal_type"],
                 "adopted": r["adopted"], "replaced": bool(replaced),
                 "serving_g": r["serving_g"],
                 **{k: ps[k] for k in ("kcal", "protein_g", "carbs_g", "fat_g", "fiber_g")}}
        report["ingested"].append(entry)
        print(f"INGESTED {r['id']} ({'replaced' if replaced else 'new'}, "
              f"{'adopted' if r['adopted'] else 'reference'}): "
              f"{ps['kcal']} kcal / {ps['protein_g']} g protein per serving")
    if check_only:
        return 1 if report["rejected"] else 0
    if report["ingested"]:
        new_ids = {e["id"] for e in report["ingested"]}
        save_pending([e for e in load_pending() if e["id"] not in new_ids]
                     + [{**e, "ingested_on": report["date"]} for e in report["ingested"]])
        for gen in ("generate_recipe_card.py", "generate_library_he.py"):
            subprocess.run([sys.executable, os.path.join(HERE, gen)], check=True)
    json.dump(report, open(os.path.join(INBOX, "last_ingest.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=2)
    return 1 if report["rejected"] else 0


if __name__ == "__main__":
    sys.exit(main())
