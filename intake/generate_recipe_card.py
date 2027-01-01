#!/usr/bin/env python3
"""Render the recipe library (intake/recipes/*.json) into a light/dark HTML page (style: library_style.py).

Each recipe is analyzed through two lenses (see references/nutrition_lenses.json):
  - him: weight loss / muscle retention / sperm optimization
  - her_preconception: portable prenatal block (copied into the 'lihitrack' project)

The full library page (library.html) has a filter/sort table of contents by meal
type (Chicken, Fish, Beef, Snack, Dessert). Individual recipe cards show a
best-practice cooking_guide (easy steps, seasoning + texture tips) when present.

Usage:
  python3 generate_recipe_card.py                # render whole library -> recipes/library.html
  python3 generate_recipe_card.py <recipe_id>    # render a single recipe -> recipes/<id>.html
"""
import json
import sys
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
RECIPES_DIR = HERE / "recipes"

# Order meal types appear in the TOC / filter chips
MEAL_ORDER = ["Chicken", "Fish", "Beef", "Bread", "Snack", "Dessert", "Other"]

# House style tokens (match generate_dashboard.py) — deliberately single-theme dark,
# consistent with the project's other dashboards.
sys.path.insert(0, str(HERE))
from library_style import CSS, JS, FONT_LINK, score_cls, fmt  # noqa: E402

SEARCH_META = ("Browsable recipe library: search, filter by meal type or in-rotation, and open each "
               "recipe for ingredients, cooking steps and nutrition notes. Cards show calories, protein, "
               "carbs, fat and fiber per serving. Like a personal cookbook index.")


def macros(ps, serving_g):
    cells = [("kcal", ps.get("kcal"), ""), ("protein", ps.get("protein_g"), "g"),
             ("carbs", ps.get("carbs_g"), "g"), ("fat", ps.get("fat_g"), "g"), ("fiber", ps.get("fiber_g"), "g")]
    tiles = "".join(f"<div><b{' class=k' if i == 0 else ''}>{fmt(v)}{u if v is not None else ''}</b><span>{l}</span></div>"
                    for i, (l, v, u) in enumerate(cells))
    per = ""
    if serving_g:
        f = 100.0 / serving_g
        per = (f"<div class='per'>Per serving above ({serving_g:g} g) · per 100 g: "
               f"{fmt((ps.get('kcal') or 0) * f)} kcal, {fmt((ps.get('protein_g') or 0) * f)} g protein, "
               f"{fmt((ps.get('carbs_g') or 0) * f)} g carbs, {fmt((ps.get('fat_g') or 0) * f)} g fat</div>")
    else:
        per = "<div class='per'>Per serving (weight not set)</div>"
    return f"<div class='mac'>{tiles}</div>{per}"


def ingredients(r):
    rows = []
    for i in r.get("ingredients") or []:
        if not isinstance(i, dict) or not i.get("item"):
            continue
        note = f"<em>{escape(i['note'])}</em>" if i.get("note") else ""
        qty = i.get("qty")
        q = f"<span class='q'>{escape(qty)}</span>" if qty and qty != "—" else ""
        rows.append(f"<li><span>{escape(i['item'])}{note}</span>{q}</li>")
    return f"<div><h4>Ingredients</h4><ul class='ing'>{''.join(rows)}</ul></div>" if rows else ""


def steps(r):
    s = r.get("cooking_guide") or r.get("steps")
    if not s:
        return ""
    return f"<div><h4>Steps</h4><ol class='st'>{''.join(f'<li>{escape(x)}</li>' for x in s)}</ol></div>"


def lens(title, data, copy=False):
    if not data:
        return ""
    s = data.get("fit_score")
    out = [f"<div{' data-copy' if copy else ''}><h5>{title} · <span class='{score_cls(s)}'>{s if s is not None else '–'}/10</span></h5>"]
    if data.get("verdict"):
        out.append(f"<p class='v'>{escape(data['verdict'])}</p>")
    items = list(data.get("flags") or data.get("prenatal_highlights") or [])
    for a in data.get("safety_advisories") or []:
        if isinstance(a, dict):
            t = a.get("note", "") + (f" (swap: {a['swap']})" if a.get("swap") else "")
        else:
            t = a
        items.append(("⚠ " + t, True))
    for m in data.get("suggested_mods") or []:
        items.append(("Try: " + m, False))
    if items:
        lis = []
        for it in items:
            txt, fl = (it if isinstance(it, tuple) else (it, False))
            lis.append(f"<li{' class=fl' if fl else ''}>{escape(txt)}</li>")
        out.append(f"<ul>{''.join(lis)}</ul>")
    if copy:
        out.append("<button class='copy' type='button' data-ok='Copied' data-fail='Select and copy'>Copy for lihitrack</button>")
    out.append("</div>")
    return "".join(out)


def render_card(r, anchor=False):
    src = r.get("source", {}) or {}
    meal = r.get("meal_type", "Other")
    on = bool(r.get("adopted"))
    rid = escape(r["id"])
    name = escape(r.get("name", r["id"]))
    meta = [escape(meal)]
    if r.get("servings"):
        meta.append(f"{r['servings']} servings")
    keep = {"logged-batch": "logged batch", "him-only": "just for you", "kosher-dairy": "dairy"}
    tags = [keep[t] for t in r.get("tags", []) if t in keep]
    if tags:
        meta.append(escape(", ".join(tags)))
    if src.get("url"):
        meta.append(f"<a href='{escape(src['url'])}'>source</a>")
    a = r.get("analysis", {}) or {}
    him = (a.get("him") or {}).get("fit_score")
    her = (a.get("her_preconception") or {}).get("fit_score")
    tm = ""
    if r.get("template"):
        li = r.get("logged_instance", {}) or {}
        inst = ", ".join(f"{k.replace('_', ' ')} {v}" for k, v in li.items() if k not in ("date", "note"))
        tm = ("<div class='tm'><b>Template:</b> chicken and pasta amounts are set per batch."
              + (f" Logged batch: {escape(inst)}." if inst else "")
              + (f" {escape(r['balance_rule'])}" if r.get("balance_rule") else "") + "</div>")
    serving = f"<div class='per'>Serving: {escape(r['serving_desc'])}</div>" if r.get("serving_desc") else ""
    cook = ingredients(r) + steps(r)
    notes = lens("For you", a.get("him")) + lens("For Lihi (preconception, advisory)", a.get("her_preconception"), copy=True)
    attrs = (f" id='{rid}' data-type='{escape(meal)}' data-rot='{int(on)}' data-name='{escape(r.get('name', r['id']).lower())}'"
             if anchor else "")
    return (f"<article class='rc{' on' if on else ''}'{attrs}>"
            f"<h3><a href='#{rid}'>{name}</a></h3>"
            + ("<div class='meta'><span class='rot'>● In rotation</span></div>" if on else "")
            + f"<div class='meta'>{' · '.join(meta)}</div>"
            f"{macros(r.get('per_serving', {}) or {}, r.get('serving_g'))}{serving}"
            f"<div class='sc'><span>You <b class='{score_cls(him)}'>{him if him is not None else '–'}</b>/10</span>"
            f"<span>Lihi <b class='{score_cls(her)}'>{her if her is not None else '–'}</b>/10</span></div>{tm}"
            + (f"<details><summary>Ingredients and steps</summary><div class='cook'>{cook}</div></details>" if cook else "")
            + (f"<details><summary>Nutrition notes</summary><div class='notes'>{notes}</div></details>" if notes else "")
            + "</article>")


def build_body(recipes):
    groups = {}
    for r in recipes:
        groups.setdefault(r.get("meal_type", "Other"), []).append(r)
    ordered = [m for m in MEAL_ORDER if m in groups] + [m for m in groups if m not in MEAL_ORDER]
    chips = [f"<button class='chip' type='button' data-type='all' aria-pressed='true'>All<small>{len(recipes)}</small></button>"]
    chips += [f"<button class='chip' type='button' data-type='{escape(m)}' aria-pressed='false'>{escape(m)}<small>{len(groups[m])}</small></button>" for m in ordered]
    rot = sum(1 for r in recipes if r.get("adopted"))
    chips.append(f"<button class='chip rot' type='button' aria-pressed='false'>● In rotation<small>{rot}</small></button>")
    bar = (f"<div class='bar'><div class='in'><input id='q' type='search' placeholder='Search recipes' aria-label='Search recipes'>"
           f"<div class='chips'>{''.join(chips)}</div></div></div>")
    secs, idx = [], []
    for m in ordered:
        rs = sorted(groups[m], key=lambda x: (not x.get("adopted"), x.get("name", "")))
        secs.append(f"<section data-type='{escape(m)}'><h2 class='sec'>{escape(m)} <small>{len(rs)}</small></h2>"
                    f"<div class='grid'>{''.join(render_card(r, anchor=True) for r in rs)}</div></section>")
        idx += [f"<li><a href='#{escape(r['id'])}'>{escape(r.get('name', r['id']))}</a>{' ●' if r.get('adopted') else ''}</li>" for r in rs]
    index = f"<details class='idx'><summary>All recipes A–Z</summary><ul>{''.join(sorted(idx, key=lambda s: s.split('>', 2)[2].lower()))}</ul></details>"
    return bar, index + "".join(secs) + "<p class='empty'>No recipes match.</p>"


def page(title, sub, bar, body, js=""):
    return (f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'>"
            f"<meta name='viewport' content='width=device-width,initial-scale=1'>"
            f"<title>{escape(title)}</title><meta name='claude:search' content='{escape(SEARCH_META)}'>"
            f"{FONT_LINK}<style>{CSS}</style></head><body>"
            f"<header class='top'><h1>{escape(title)}</h1><p>{sub}</p></header>{bar}"
            f"<main>{body}</main><div class='foot'>Generated from intake/recipes · scores use intake/references/nutrition_lenses.json</div>{js}</body></html>")


def load_recipes():
    recipes = []
    for f in sorted(RECIPES_DIR.glob("*.json")):
        if f.name.startswith("_"):
            continue
        try:
            recipes.append(json.loads(f.read_text()))
        except json.JSONDecodeError as e:
            print(f"  ! skipping {f.name}: {e}", file=sys.stderr)
    return recipes


def main():
    if len(sys.argv) > 1:
        rid = sys.argv[1]
        f = RECIPES_DIR / f"{rid}.json"
        if not f.exists():
            print(f"No recipe: {f}", file=sys.stderr)
            sys.exit(1)
        r = json.loads(f.read_text())
        out = RECIPES_DIR / f"{rid}.html"
        card = render_card(r).replace("<details>", "<details open>")
        out.write_text(page(r.get("name", rid), "Recipe card", "", f"<div class='grid wide'>{card}</div>"))
        print(f"Wrote {out}")
        return

    recipes = load_recipes()
    if not recipes:
        print("No recipes found in intake/recipes/. Add <id>.json files (see SCHEMA.md).")
        return
    adopted = sum(1 for r in recipes if r.get("adopted"))
    sub = f"{len(recipes)} recipes · {adopted} in rotation · scored for you and for Lihi (preconception)"
    bar, body = build_body(recipes)
    out = RECIPES_DIR / "library.html"
    out.write_text(page("Recipe library", sub, bar, body, JS))
    print(f"Wrote {out} ({len(recipes)} recipe(s), {adopted} adopted)")


if __name__ == "__main__":
    main()
