#!/usr/bin/env python3
"""Log a message into the day's file in one pass: items, micros, mirrors, export,
check, commit, push, summary. Reads one JSON object on stdin (see
.claude/skills/log/SKILL.md for the fields and examples).

  python3 intake/log_day.py [--dry-run | --no-push] <<'J'
  {"date": "2027-01-01", "message": "breakfast", "items": [{"time": "09:00", "food": "pro_yogurt", "qty": 1}]}
  J
  python3 intake/log_day.py --foods      list the food keys

If anything fails, every file it touched is put back.
"""
import copy, datetime as dt, glob, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
BRANCH = "claude/session-continuity-test-nez2sf"
TRAILER = os.environ.get("LOG_TRAILER", "")
F = ["kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"]
MICROS = ["zinc_mg", "selenium_mcg", "folate_mcg_dfe", "omega3_epa_dha_mg", "vitamin_c_mg", "vitamin_d_iu", "vitamin_e_mg", "lycopene_mg"]
SUPPS = {  # key: (name, qty, micros)
    "mayven": ("Mayven Full Volume Gummies", "2 gummies", {"zinc_mg": 2.8, "folate_mcg_dfe": 100}),
    "essential5": ("Advance Physician Formulas Vitamin C+D3+E+Zinc+Selenium", "2 capsules", {"vitamin_c_mg": 1000, "vitamin_d_iu": 2000, "vitamin_e_mg": 134, "zinc_mg": 20, "selenium_mcg": 100}),
    "omega3": ("Omega-3 fish oil (EPA/DHA)", "1 serving", {"omega3_epa_dha_mg": 1000}),
    "creatine": ("Creatine monohydrate", "5 g", {}),
}
COFFEE = {"espresso": ("Espresso", "1 shot", 3, 1), "double_espresso": ("Double espresso", "2 shots", 5, 2)}
TOP = {"date", "message", "sleep", "items", "remove", "steps", "eod", "retainers", "weigh", "events", "assumptions", "allow_past"}


class Bad(Exception):
    pass


def sleep_paused(date):
    from generate_dashboard import sleep_paused as f  # SLEEP_PAUSES lives there, next to SUPPLEMENT_PAUSES
    return f(date)


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def save(p, d):
    with open(p, "w", encoding="utf-8") as f:
        f.write(json.dumps(d, indent=2, ensure_ascii=False, allow_nan=False) + "\n")


def run(*a, cwd=REPO, env=None, ok=True):
    r = subprocess.run(a, cwd=cwd, capture_output=True, text=True, env={**os.environ, **(env or {})})
    if ok and r.returncode:
        raise Bad(f"{' '.join(a[:3])} failed:\n{(r.stdout + r.stderr).strip()[-1500:]}")
    return r


def hhmm(t):
    m = re.fullmatch(r"(\d{1,2}):(\d\d)", str(t))
    if not m or int(m.group(1)) > 23 or int(m.group(2)) > 59:
        raise Bad(f"bad time: {t!r}")
    return f"{int(m.group(1)):02d}:{m.group(2)}"


def num(x):
    x = round(x, 2)
    return int(x) if x == int(x) else x


def build(s, foods):
    """One spec item -> (log item, micros to add, caffeine shots)."""
    t = hhmm(s.get("time"))
    extra = {k: s[k] for k in ("note", "time_approx") if s.get(k)}
    pre = f"{s['meal']} — " if s.get("meal") else ""
    zero = dict.fromkeys(F, 0)
    if "supp" in s:
        if s["supp"] not in SUPPS:
            raise Bad(f"unknown supplement {s['supp']!r}; one of {', '.join(SUPPS)}")
        n, q, m = SUPPS[s["supp"]]
        return {"time": t, "name": n, "category": "supplement", "qty": q, **zero, **extra}, m, 0
    if "coffee" in s:
        if s["coffee"] not in COFFEE:
            raise Bad(f"unknown coffee {s['coffee']!r}; one of {', '.join(COFFEE)} (log others with explicit macros and \"shots\")")
        n, q, k, shots = COFFEE[s["coffee"]]
        return {"time": t, "name": n, "category": "drink", "qty": q, **zero, "kcal": k, **extra}, {}, shots
    if "food" in s:
        f = foods.get(s["food"])
        if not isinstance(f, dict):
            raise Bad(f"unknown food {s['food']!r} (see --foods), or give name, qty and macros")
        q = s.get("qty")
        if isinstance(q, bool) or not isinstance(q, (int, float)) or q <= 0:
            raise Bad(f"{s['food']}: qty must be a number of {f['unit']}")
        u = f["unit"]
        return ({"time": t, "name": pre + f["name"], "category": "food", "qty": f"{q:g} g" if u == "g" else f"{q:g} {u}{'' if q == 1 else 's'}",
                 **{k: num(v * q) for k, v in zip(F, f["m"])}, **extra}, {k: v * q for k, v in f["u"].items()}, 0)
    miss = [k for k in ["name", "qty"] + F if k not in s]
    if miss:
        raise Bad(f"{s.get('name', 'item')}: missing {', '.join(miss)}")
    bad = set(s.get("micros", {})) - set(MICROS)
    if bad:
        raise Bad(f"{s['name']}: unknown micros {', '.join(bad)}")
    return {"time": t, "name": pre + s["name"], "category": s.get("category", "food"), "qty": s["qty"], **{k: s[k] for k in F}, **extra}, s.get("micros", {}), s.get("shots", 0)


def unbuild(i, foods):
    """Micros and shots to take back out when a logged item is removed (None = unknown)."""
    for n, _, m in SUPPS.values():
        if i["name"] == n:
            return m, 0
    for n, _, _, sh in COFFEE.values():
        if i["name"] == n:
            return {}, sh
    base = re.sub(r"^\w+ — ", "", i["name"])
    for f in foods.values():
        if isinstance(f, dict) and f["name"] == base and f["m"][0]:
            return {k: v * i["kcal"] / f["m"][0] for k, v in f["u"].items()}, 0
    return None, 0


def apply(spec, foods):
    """Returns {path: new content} and notes, without writing anything."""
    bad = set(spec) - TOP
    if bad:
        raise Bad(f"unknown fields: {', '.join(sorted(bad))}")
    date = spec.get("date", "")
    try:
        prev = str(dt.date.fromisoformat(date) - dt.timedelta(days=1))
    except ValueError:
        raise Bad(f"bad date: {date!r}")
    M = lambda n: os.path.join(HERE, "data/metrics", n + ".json")
    path, out, notes = os.path.join(HERE, "data/intake", date + ".json"), {}, []
    if os.path.exists(path):
        d = load(path)
        if not d["in_progress"] and not spec.get("allow_past"):
            raise Bad(f"{date} is already closed; add \"allow_past\": true if the user asked to correct it")
    else:
        pp = os.path.join(HERE, "data/intake", prev + ".json")
        if not os.path.exists(pp):
            raise Bad(f"no log for {prev}, so {date} can't be opened; check the date")
        p = load(pp)
        if p["in_progress"]:
            notes.append(f"{prev} is still open (no EOD yet)")
        d = {"date": date, "day_number": p["day_number"] + 1, "in_progress": True, "items": [], "sleep": None, "workout_today": False, "caffeine_shots": 0,
             "micros_sperm_priority": dict.fromkeys(MICROS, 0), "steps": None, "status_note": "In progress.", "assumptions": []}
    mic = d["micros_sperm_priority"]

    def add(m, sign=1):
        for k, v in m.items():
            mic[k] = num(max(0, round((mic.get(k) or 0) + sign * v, 1)))

    for r in spec.get("remove", []):
        t = hhmm(r["time"])
        hit = [i for i in d["items"] if i["time"] == t and r["name"].lower() in i["name"].lower()]
        if len(hit) != 1:
            raise Bad(f"remove {r}: matches {len(hit)} items")
        m, sh = unbuild(hit[0], foods)
        m = r.get("micros", m)
        if m is None:
            notes.append(f"micros of the removed {hit[0]['name']} are unknown and were left in")
        add(m or {}, -1)
        d["caffeine_shots"] -= r.get("shots", sh)
        d["items"].remove(hit[0])
    for s in spec.get("items", []):
        i, m, sh = build(s, foods)
        if any((x["time"], x["name"], x["qty"]) == (i["time"], i["name"], i["qty"]) for x in d["items"]):
            raise Bad(f"{i['name']} at {i['time']} is already logged")
        d["items"].append(i)
        add(m)
        d["caffeine_shots"] += sh
    d["items"].sort(key=lambda i: i["time"])
    d["assumptions"] += spec.get("assumptions", [])

    def mirror(name, entry, replace=True):
        p = M(name)
        st = out.setdefault(p, load(p))
        if replace:
            st["entries"] = [e for e in st["entries"] if e["date"] != date]
        st["entries"].append(entry)
        st["entries"].sort(key=lambda e: e["date"])

    if spec.get("sleep"):
        a, b = [hhmm(x.strip()) for x in spec["sleep"].split("-")]
        mins = ((int(b[:2]) * 60 + int(b[3:])) - (int(a[:2]) * 60 + int(a[3:]))) % 1440
        h = round(mins / 60, 2)
        txt = f"{mins // 60}h{mins % 60:02d}m"
        band = "within the 7-9h target band" if 7 <= h <= 9 else ("below" if h < 7 else "above") + " the 7-9h target band"
        sl = {"sleep_start": a, "sleep_end": b, "duration_hours": h, "quality": None}
        d["sleep"] = {**sl, "notes": f"{txt} (night of {prev}) — {band}."}
        d["status_note"] += f" Slept {txt}."
        mirror("sleep", {"date": date, "night_of": prev, **sl, "notes": f"{txt}, {band}."})
    if spec.get("weigh"):
        if "weight_kg" not in spec["weigh"]:
            raise Bad("weigh needs weight_kg")
        mirror("weight", {"date": date, **spec["weigh"], "sample": False, "_source": spec["weigh"].get("_source", "Eufy")})
        d["status_note"] += f" Weigh-in {spec['weigh']['weight_kg']} kg."
    if spec.get("retainers") is not None:
        mirror("retainers", {"date": date, "worn": bool(spec["retainers"]), "note": "worn" if spec["retainers"] else "not worn"})
    for e in spec.get("events", []):
        if e.get("type") not in ("self", "partnered"):
            raise Bad("event type must be self or partnered")
        mirror("ejaculation", {"date": date, "time": hhmm(e["time"]), "type": e["type"], "note": e.get("note", "")}, replace=False)
    if spec.get("steps") is not None:
        d["steps"] = spec["steps"]
    if spec.get("eod"):
        if d["steps"] is None:
            notes.append("closed without steps")
        d["in_progress"] = False
        d["status_note"] = d["status_note"].replace("In progress.", "Closed.")
    if d["sleep"] is None and not sleep_paused(date):
        raise Bad(f"{date} has no sleep yet; include \"sleep\" when opening a day")
    out[path] = d
    return out, notes


def summary(date):
    d = load(os.path.join(REPO, "docs/data", date + ".json"))
    print(f"{date} · day {d['day_number']} · {'in progress' if d['in_progress'] else 'CLOSED'}")
    for k, v in d["macros"].items():
        print(f"  {k:10} {v['consumed']:>8g} / {v['target']:g}   left {v['target'] - v['consumed']:g}")
    print("  caffeine shots", d["caffeine_shots"], "| steps", d["steps"], "| sleep", (d["sleep"] or {}).get("duration_hours"))
    print("  supplements missing:", ", ".join(s["label"] for s in d["supplement_compliance"] if not s["taken"]) or "none")
    if not d["in_progress"]:
        print("  energy", (d.get("energy_score") or {}).get("overall"), "| sperm", (d.get("sperm_score") or {}).get("overall"))


def main():
    foods = load(os.path.join(HERE, "references/quick_foods.json"))
    if "--foods" in sys.argv:
        for k, f in foods.items():
            if isinstance(f, dict):
                print(f"{k:18} per {f['unit']:6} {f['m']}  {f['name']}")
        return
    dry, push = "--dry-run" in sys.argv, "--no-push" not in sys.argv
    spec = json.load(sys.stdin)
    if not dry:
        if run("git", "branch", "--show-current").stdout.strip() == "":
            raise Bad("detached HEAD")
        run("git", "config", "core.hooksPath", ".githooks")
        if push:
            run("git", "pull", "-q", "--no-rebase", "--no-edit", "origin", BRANCH)
    out, notes = apply(copy.deepcopy(spec), foods)
    date = spec["date"]
    if dry:
        d = out[os.path.join(HERE, "data/intake", date + ".json")]
        print(json.dumps(d, indent=1, ensure_ascii=False))
        print("notes:", notes)
        return
    old_files = {p: open(p, "rb").read() for g in ("intake/data/intake/*.json", "intake/data/metrics/*.json", "intake/dashboards/unified_*.html", "docs/data/*.json") for p in glob.glob(os.path.join(REPO, g))}
    try:
        for p, c in out.items():
            save(p, c)
        latest = max(os.path.basename(p)[:10] for p in glob.glob(os.path.join(HERE, "data/intake/*.json")))
        closed = not out[os.path.join(HERE, "data/intake", date + ".json")]["in_progress"]
        if closed:
            run("python3", "generate_dashboard.py", date, "--unified", cwd=HERE)
        trained = "data.js" in run("git", "status", "--porcelain").stdout  # a workout was edited in first
        if closed or trained or spec.get("sleep") or spec.get("weigh"):
            run("node", "sync_training_snapshot.mjs", cwd=HERE)
            if trained:
                run("node", "runner/plan.mjs")
            run("node", "export_training_state.mjs", cwd=HERE)
        for x in sorted({date, latest}):
            run("python3", "export_site_data.py", x, cwd=HERE)
        r = run("python3", "check_day.py", date, cwd=HERE)
        if r.stdout.strip():
            notes.append(r.stdout.strip())
        run("git", "add", "intake", "docs", "data.js", "engine.js", "runner")
        msg = f"{date}: {spec.get('message') or 'log'}" + (f"\n\n{TRAILER}" if TRAILER else "")
        run("git", "commit", "-qm", msg, env={"ALLOW_PAST": date} if spec.get("allow_past") else None)
    except BaseException:
        run("git", "reset", "-q", ok=False)
        for g in ("intake/data/intake/*.json", "intake/data/metrics/*.json", "intake/dashboards/unified_*.html", "docs/data/*.json"):
            for p in glob.glob(os.path.join(REPO, g)):
                if p not in old_files:
                    os.remove(p)
        for p, b in old_files.items():
            with open(p, "wb") as f:
                f.write(b)
        raise
    if push and run("git", "push", "-q", "origin", f"HEAD:{BRANCH}", ok=False).returncode:
        run("git", "fetch", "-q", "origin", BRANCH)
        run("git", "merge", "-q", "--no-edit", "FETCH_HEAD")
        run("git", "push", "-q", "origin", f"HEAD:{BRANCH}")
    summary(date)
    for n in notes:
        print("note:", n)
    print("committed" + (" and pushed" if push else ", NOT pushed"))


if __name__ == "__main__":
    try:
        main()
    except (Bad, json.JSONDecodeError, KeyError) as e:
        sys.exit(f"NOT LOGGED, nothing changed: {e!r}" if isinstance(e, KeyError) else f"NOT LOGGED, nothing changed: {e}")
