#!/usr/bin/env python3
"""Consistency check for the daily log. Errors block the commit (.githooks/pre-commit).

  python3 intake/check_day.py --staged          what is about to be committed (the hook)
  python3 intake/check_day.py 2027-01-01 [...]  day files in the working tree
  python3 intake/check_day.py --all             audit the whole history (report only)

A day that is already closed in HEAD may only change when it is named:
  ALLOW_PAST=2026-12-24 git commit ...
"""
import json, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DAY = "intake/data/intake/{}.json"
DOC = "docs/data/{}.json"
LOAD = "intake/data/metrics/training_load.json"
MACROS = {"calories": "kcal", "protein_g": "protein_g", "carbs_g": "carbs_g", "fat_g": "fat_g", "fiber_g": "fiber_g"}
# Once-a-day supplements: name prefix -> minimum the day's micros must then show.
ONCE = {"Mayven": {"zinc_mg": 2.8, "folate_mcg_dfe": 100}, "Advance Physician": {"vitamin_c_mg": 1000, "vitamin_d_iu": 2000, "vitamin_e_mg": 134, "zinc_mg": 20, "selenium_mcg": 100},
        "Omega-3": {"omega3_epa_dha_mg": 1000}, "Creatine": {}}
COFFEE = re.compile(r"espresso|coffee|cappuccino|latte\b|americano|macchiato|cortado|cold brew|flat white", re.I)
PRIVATE = re.compile(r"[\w.+-]+@[\w-]+\.[a-z]{2,}|(?<![\d.])0(?:5\d|[2-489])[- ]?\d{3}[- ]?\d{4}(?!\d)", re.I)


def git(*a):
    r = subprocess.run(["git", "-C", REPO, *a], capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None


def head(path):
    t = git("show", f"HEAD:{path}")
    return json.loads(t) if t else None


def shots_range(items):
    """(min, max) caffeine shots for the coffees listed; instant/brewed coffee may count as 1 or 2."""
    lo = hi = 0
    for i in items:
        if i.get("category") != "drink" or not COFFEE.search(i["name"]):
            continue
        t = f"{i['name']} {i.get('qty')}".lower()
        m = re.search(r"(\d+)\s*shots?", t)
        n = int(m.group(1)) if m else 2 if "double" in t else 1
        lo += n
        hi += n if "espresso" in t else max(n, 2)
    return lo, hi


def check_day(date, d, read):
    err, warn = [], []
    if d.get("date") != date:
        err.append(f"date inside the file is {d.get('date')}")
    items, seen = d.get("items") or [], set()
    for i in items:
        n = i.get("name", "?")
        if i.get("category") not in ("food", "drink", "supplement", "medication", "alcohol"):
            err.append(f"{n}: unknown category {i.get('category')}")
        if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(i.get("time"))):
            err.append(f"{n}: bad time {i.get('time')}")
        v = [i.get(k) for k in MACROS.values()]
        if any(isinstance(x, bool) or not isinstance(x, (int, float)) or x != x or x < 0 for x in v):
            err.append(f"{n}: calories/macros must be numbers of 0 or more")
            continue
        est = 4 * v[1] + 4 * v[2] + 9 * v[3]
        if i.get("category") == "food" and abs(v[0] - est) > max(40, .3 * max(v[0], est)):
            warn.append(f"{n}: {v[0]:g} kcal, but the macros add up to ~{est:.0f}")
        key = (i.get("time"), n, str(i.get("qty")))
        if key in seen:
            err.append(f"{n} at {i.get('time')} is logged twice")
        seen.add(key)
    micros = d.get("micros_sperm_priority") or {}
    for s, need in ONCE.items():
        k = sum(1 for i in items if i.get("category") == "supplement" and i["name"].startswith(s))
        if k > 1:
            err.append(f"{s} is logged {k} times")
        low = [m for m, x in need.items() if k and (micros.get(m) or 0) < x - .05]
        if low:
            err.append(f"{s} is logged but the micros are too low: {', '.join(low)}")
    lo, hi = shots_range(items)
    c = d.get("caffeine_shots")
    if c is None or not lo <= c <= hi:
        # On untracked-food days coffees may be counted without being itemized.
        (warn if d.get("exclude_from_monthly_macros") and (c or 0) > hi else err).append(f"caffeine_shots is {c}, but the coffees logged make {lo}" + (f"-{hi}" if hi != lo else ""))
    if not d.get("in_progress") and d.get("steps") is None:
        warn.append("closed without steps")
    if PRIVATE.search(json.dumps(d, ensure_ascii=False)):
        err.append("contains something that looks like an email address or phone number (public repo)")
    sl = (d.get("sleep") or {}).get("duration_hours")
    m = next((e for e in (read("intake/data/metrics/sleep.json") or {}).get("entries", []) if e["date"] == date), None)
    if sl is not None and (m is None or abs((m.get("duration_hours") or 0) - sl) > .02):
        err.append(f"sleep is {sl} h here but {m and m.get('duration_hours')} in metrics/sleep.json")
    if d.get("workout_today") and not any(e["date"] == date for e in (read("intake/data/metrics/workouts.json") or {}).get("entries", [])):
        err.append("workout_today is true but metrics/workouts.json has no entry")
    doc = read(DOC.format(date))
    if doc is None:
        err.append("not exported to docs/data (run export_site_data.py)")
    else:
        for k, f in MACROS.items():
            t = sum(i.get(f) or 0 for i in items)
            if abs(doc["macros"][k]["consumed"] - t) > .06:
                err.append(f"site shows {doc['macros'][k]['consumed']} {k}, the log adds up to {t:.1f} (re-export)")
    return err, warn


def check_staged():
    def read(p):
        t = git("show", f":{p}")
        return json.loads(t) if t else None
    files = (git("diff", "--cached", "--name-only", "--diff-filter=ACMRD") or "").split()
    allowed = set(re.split(r"[,\s]+", os.environ.get("ALLOW_PAST", "")))
    err, warn, dates = [], [], set()
    for p in files:
        if p.endswith(".json") and (p.startswith("intake/data/") or p.startswith("docs/data/")):
            t = git("show", f":{p}")
            if t is None:
                err.append(f"{p}: would be deleted")
                continue
            try:
                json.loads(t, parse_constant=lambda c: (_ for _ in ()).throw(ValueError(f"invalid value {c}")))
            except ValueError as e:
                err.append(f"{p}: not valid JSON ({e})")
                continue
            m = re.fullmatch(r"(?:intake/data/intake|docs/data)/(\d{4}-\d\d-\d\d)\.json", p)
            if m:
                dates.add(m.group(1))
            old = head(p) if p.startswith("intake/data/metrics/") else None
            if isinstance(old, dict) and isinstance(old.get("entries"), list) and len(json.loads(t).get("entries", [])) < len(old["entries"]):
                err.append(f"{p}: entries were lost ({len(old['entries'])} -> {len(json.loads(t).get('entries', []))})")
    if err:
        return err, warn
    for date in sorted(dates):
        d, old = read(DAY.format(date)), head(DAY.format(date))
        if d is None:
            err.append(f"{date}: no day file")
            continue
        e, w = check_day(date, d, read)
        err += [f"{date}: {x}" for x in e]
        warn += [f"{date}: {x}" for x in w]
        if old and not old.get("in_progress") and date not in allowed:
            hint = f"(if intended: ALLOW_PAST={date})"
            if d != old:
                err.append(f"{date}: this day is already closed, and its log changes {hint}")
            a, b = head(DOC.format(date)), read(DOC.format(date))
            ch = [k for k in ("macros", "items", "steps", "sleep", "training_load") if a and b and a.get(k) != b.get(k)]
            if ch and d == old:
                err.append(f"{date}: this day is already closed, and its site data changes: {', '.join(ch)} {hint}")
    if LOAD in files:
        a = {e["date"]: e for e in (head(LOAD) or {}).get("entries", [])}
        b = {e["date"]: e for e in read(LOAD)["entries"]}
        last = max(a, default="")
        err += [f"{k}: saved training load of a past day changes" for k in a if k != last and a[k] != b.get(k)]
    return err, warn


def main():
    args = sys.argv[1:]
    if args == ["--staged"]:
        err, warn = check_staged()
    else:
        def read(p):
            try:
                with open(os.path.join(REPO, p), encoding="utf-8") as f:
                    return json.load(f)
            except FileNotFoundError:
                return None
        if args == ["--all"]:
            args = sorted(f[:-5] for f in os.listdir(os.path.join(REPO, "intake/data/intake")) if re.fullmatch(r"\d{4}-\d\d-\d\d\.json", f))
        if not args:
            sys.exit(__doc__)
        err, warn = [], []
        for date in args:
            d = read(DAY.format(date))
            e, w = check_day(date, d, read) if d else (["no day file"], [])
            err += [f"{date}: {x}" for x in e]
            warn += [f"{date}: {x}" for x in w]
    for w in warn:
        print("note:", w)
    for e in err:
        print("ERROR:", e, file=sys.stderr)
    if err:
        print(f"Log check failed: {len(err)} problem(s).", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
