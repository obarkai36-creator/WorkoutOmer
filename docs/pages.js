/* Page shell (2026-12-23): five pages, themes and the newer charts.
 * Loaded after app.js, which still loads the data and renders the detail panels.
 * Training history: docs/data/training_history.json (export_training_state.mjs). */
const NX = { tab: "today", sub: { train: "Plan", body: "Weight" }, lift: null, heat: "workout", viz: {}, gym: null, gymState: "loading", fr: 30, fm: "avg", seq: 0 };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const DAYMS = 86400000, dnum = (s) => Date.parse(s + "T00:00:00Z") / DAYMS, dstr = (n) => new Date(n * DAYMS).toISOString().slice(0, 10);
const short = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const hm = (t) => { if (!t) return null; const [h, m] = t.replace("~", "").split(":").map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h + m / 60 : null; };
const clock = (h) => { const m = Math.round((((h % 24) + 24) % 24) * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const mmss = (min) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const fact = (v, u, k) => `<div><div class="fv">${v}${u ? `<small>${u}</small>` : ""}</div><div class="fk">${k}</div></div>`;
const card = (h, lede, body) => `<section class="card"><h2>${h}</h2>${lede ? `<p class="lede">${lede}</p>` : ""}${body}</section>`;

/* ---------- themes ---------- */
const THEMES = { night: "Night", sky: "Soft sky", calm: "Calm", editorial: "Editorial", kinetic: "Kinetic" };
const HUES0 = JSON.parse(JSON.stringify(HUES));
function applyTheme(t) {
  if (!THEMES[t]) t = "night";
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("wo-theme-v2", t); } catch (e) {}
  Object.assign(COLORS, { good: css("--good"), warn: css("--warn"), bad: css("--bad"), muted: css("--text-3") });
  for (const k in HUES) Object.assign(HUES[k], t === "sky" ? HUES0[k] : { a: css("--acc"), b: css("--acc") });
  document.querySelector("meta[name=theme-color]").content = css("--bg");
}

/* ---------- chart helper: one axis, hover, table fallback ---------- */
function viz(id, o) { NX.viz[id] = o; return `<div class="viz" data-viz="${id}"></div>${o.noTable ? "" : `<details class="data"><summary>Show data</summary><div class="scrollbox"><table class="datatable"><thead><tr><th></th>${o.series.map((s) => `<th class="num">${s.name}</th>`).join("")}</tr></thead><tbody>${o.labels.map((l, i) => `<tr><td>${l}</td>${o.series.map((s) => `<td class="num">${s.vals[i] == null ? "—" : Array.isArray(s.vals[i]) ? s.vals[i].map(o.f).join("–") : o.f(s.vals[i])}</td>`).join("")}</tr>`).reverse().join("")}</tbody></table></div></details>`}`; }
function drawViz() {
  document.querySelectorAll("[data-viz]").forEach((el) => {
    const o = NX.viz[el.dataset.viz]; if (!o) return;
    const W = Math.max(220, el.clientWidth), H = o.h || 190, L = 40, R = 10, T = 12, B = 22, n = o.labels.length;
    const flat = o.series.flatMap((s) => s.vals.flat()).filter((v) => v != null).concat(o.band || [], (o.refs || []).map((r) => r.v));
    let lo = o.min ?? Math.min(...flat), hi = o.max ?? Math.max(...flat); if (o.min == null) lo -= (hi - lo) * .12 || 1; if (o.max == null) hi += (hi - lo) * .1 || 1;
    const X = (i) => o.xs ? L + 6 + (W - L - R - 12) * (o.xs[i] - o.xs[0]) / ((o.xs[n - 1] - o.xs[0]) || 1) : L + (W - L - R) * (i + .5) / n;
    const Y = (v) => { const p = (v - lo) / (hi - lo); return o.invert ? T + (H - T - B) * p : H - B - (H - T - B) * p; };
    const bw = Math.min(24, (W - L - R) / n - 2);
    let g = "";
    if (o.band) { const a = Y(o.band[0]), b = Y(o.band[1]); g += `<rect x="${L}" width="${W - L - R}" y="${Math.min(a, b)}" height="${Math.abs(a - b)}" fill="var(--acc)" opacity=".1"/>`; }
    const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].find((k) => k * mag >= raw) * mag;
    const ticks = o.ticks || Array.from({ length: 12 }, (_, i) => +((Math.ceil(lo / st) + i) * st).toFixed(6)).filter((v) => v <= hi);
    ticks.forEach((v) => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--border)"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${o.ft ? o.ft(v) : o.f(v)}</text>`; });
    const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L) / 62)))); let lastX = 1e9;
    for (let i = n - 1; i >= 0; i -= step) { const x = Math.min(X(i), W - 18); if (lastX - x < 50) continue; lastX = x; g += `<text x="${x}" y="${H - 5}" text-anchor="middle">${o.labels[i]}</text>`; }
    (o.refs || []).forEach((r) => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(r.v)}" y2="${Y(r.v)}" stroke="var(--text-2)" stroke-dasharray="4 4"/><text x="${W - R}" y="${Y(r.v) + 14}" text-anchor="end">${r.label}</text>`; });
    o.series.forEach((s) => {
      const c = s.color || "var(--acc)";
      if (s.type === "bar") s.vals.forEach((v, i) => { if (v) { const y = Y(v), h = Math.max(1, Y(lo) - y), r = Math.min(4, bw / 2, h); g += `<path d="M${X(i) - bw / 2} ${y + h}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="${c}" opacity="${s.dim && i < n - 1 ? .55 : 1}"/>`; } });
      else if (s.type === "range") s.vals.forEach((v, i) => { if (v) g += `<rect x="${X(i) - bw / 2}" width="${bw}" y="${Y(v[0])}" height="${Math.max(2, Y(v[1]) - Y(v[0]))}" rx="4" fill="${c}"/>`; });
      else {
        const p = s.vals.map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean);
        if (s.type !== "dot") g += `<path d="M${p.map((q) => q.join(" ")).join("L")}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="5 4"' : ""}/>`;
        if (s.type === "dot" || (!s.dash && n <= 30)) p.forEach((q) => { g += `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${c}" stroke="var(--surface-1)" stroke-width="2"/>`; });
      }
    });
    el.innerHTML = `<svg height="${H}" role="img" aria-label="${o.alt || ""}">${g}<line class="cross" y1="${T}" y2="${H - B}" stroke="var(--text-2)" visibility="hidden"/></svg>`;
    const cross = el.querySelector(".cross"), tip = document.getElementById("tip");
    el.onpointermove = (e) => {
      const x = e.clientX - el.getBoundingClientRect().left; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(X(i) - x) < Math.abs(X(b) - x)) b = i;
      cross.setAttribute("x1", X(b)); cross.setAttribute("x2", X(b)); cross.setAttribute("visibility", "visible");
      tip.innerHTML = `<b>${(o.long || o.labels)[b]}</b>${o.series.filter((s) => s.vals[b] != null).map((s) => `<br>${s.name}: ${Array.isArray(s.vals[b]) ? s.vals[b].map(o.f).join("–") : o.f(s.vals[b])}`).join("")}${o.extra && o.extra[b] ? `<br>${o.extra[b]}` : ""}`;
      tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, e.clientX - w / 2)) + "px"; tip.style.top = Math.max(6, e.clientY - tip.offsetHeight - 16) + "px";
    };
    el.onpointerleave = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); };
  });
}
function spark(vals) {
  const p = vals.map((v, i) => v == null ? null : [i, v]).filter(Boolean); if (p.length < 2) return "<svg></svg>";
  const lo = Math.min(...p.map((q) => q[1])), hi = Math.max(...p.map((q) => q[1])), n = vals.length - 1;
  const pts = p.map(([i, v]) => `${(i / n * 100).toFixed(1)} ${(26 - (v - lo) / ((hi - lo) || 1) * 22).toFixed(1)}`);
  return `<svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M${pts.join("L")}" fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

/* ---------- workout history ---------- */
async function loadGym() {
  NX.gymState = "loading";
  for (let i = 0; i < 3; i++) {
    try { NX.gym = await fetchJson("data/training_history.json"); NX.gymState = "ok"; return; }
    catch (e) { await new Promise((r) => setTimeout(r, 600 * (i + 1))); }
  }
  NX.gymState = "failed";
}
const startGym = () => loadGym().then(() => { if (state.current && /train|progress/.test(NX.tab)) renderCurrent(true); });
const sessions = () => (NX.gym ? NX.gym.WORKOUTS : []).map((w) => ({ ...w, d: w.datetime.slice(0, 10) })).filter((w) => w.d <= state.current).sort((a, b) => a.datetime < b.datetime ? -1 : 1);
const runs = () => sessions().flatMap((w) => w.exercises.filter((e) => /Run/.test(e.name) && e.distanceKm && e.durationMin).map((e) => ({ d: w.d, km: e.distanceKm, min: e.durationMin, pace: e.durationMin / e.distanceKm, name: e.name })));
function liftSeries() {
  const m = {};
  sessions().forEach((w) => w.exercises.forEach((e) => {
    const lib = NX.gym.EXERCISE_LIBRARY[e.name] || {}; if (lib.iso) return;
    const b = Math.max(0, ...(e.sets || []).map((s) => s.weight && s.reps ? s.weight * (1 + s.reps / 30) : 0));
    if (b) (m[e.name] = m[e.name] || []).push({ d: w.d, v: b });
  }));
  return m;
}
function setsPerMuscle(from, to) {
  const m = {};
  sessions().filter((w) => dnum(w.d) > from && dnum(w.d) <= to).forEach((w) => w.exercises.forEach((e) => {
    const lib = NX.gym.EXERCISE_LIBRARY[e.name]; if (!lib || !e.sets) return;
    for (const [k, c] of Object.entries(lib.muscles || {})) { const f = c >= .7 ? 1 : c >= .3 ? .5 : 0; m[k] = (m[k] || 0) + f * e.sets.length; }
  }));
  return m;
}
const noGym = () => NX.gymState === "failed" ? `<div class="empty-state">Training history couldn't be loaded. Check your connection, then <button class="linkbtn" id="gymRetry">try again</button></div>` : `<div class="empty-state">Loading training history…</div>`;
async function lastDays(n) { return Promise.all(trailingRows(state.current, n).map((r) => loadDay(r.date).catch(() => null))).then((a) => a.filter(Boolean)); }

/* ---------- Today ---------- */
function pageToday(day, row, isLatest) {
  const m = day.macros, e = day.energy_score, rows = trailingRows(state.current, 14);
  let hero, list = "";
  const fatigued = Object.entries(day.training_sections || {}).filter(([k, s]) => k !== "Cardio" && s.readyInHours > 1).map(([k]) => k.toLowerCase());
  if (isLatest && day.training) {
    const r = day.training, ex = r.suggestedExercises || [], main = ex[0];
    const aim = r.section === "Cardio" && main ? main.target.text : ex.filter((x) => !x.optional).slice(0, 3).map((x) => `${x.name} ${x.target && x.target.plan ? x.target.plan.replace(/\*/g, " × ") : ""}`).join(", ");
    const say = [r.readyNow ? "Ready now" : `Rest ${fmt(r.restHours, 0)}h first`, e ? `energy ${e.overall}` : "", day.sleep ? `slept ${fmt(day.sleep.duration_hours, 1)}h` : "", fatigued.length ? `still recovering: ${fatigued.join(", ")}` : "all muscles recovered"].filter(Boolean).join(" · ");
    hero = `<section class="nhero"><div><div class="k">Next session</div><div class="big">${r.deload ? "Full-body deload" : r.section}</div></div><div class="aim">${aim}</div><div class="ready">${say}</div><div class="acts"><button class="copybtn" id="copyPlanToday">Copy session</button><span class="small muted"></span><button class="go" data-go="train:Plan">See the full plan</button></div></section>`;
    list = todayRecCard(day).match(/<table[\s\S]*<\/table>/)[0];
    list = card(`${r.section} targets`, r.suggestedCount ? `Go for ${r.suggestedCount} of ${r.totalAvailable}. The arrows switch to an alternative exercise.` : "", list);
  } else {
    const w = day.workout_logs && day.workout_logs.length ? day.workout_logs : day.workout_log ? [day.workout_log] : [], did = day.workout_today && w.length;
    hero = `<section class="nhero"><div><div class="k">${short(state.current)}</div><div class="big">${did ? w.map((x) => x.type.replace(/^Strength — /, "").replace(/ \(PPL\)/, "")).join(" + ") : "Rest day"}</div></div><div class="ready">${did ? w.map((x) => x.notes || "").join("<br>") : "No workout logged."}</div><div class="acts"><button class="go" data-go="train:Log">Session log</button></div></section>`;
  }
  const c = m.calories, diff = c.target - c.consumed, untracked = day.exclude_from_monthly_macros;
  const bar = (n, k, more) => { const v = m[k]; return `<div class="mbar"><span>${n}</span><div class="track"><div class="fill" style="width:${Math.min(100, v.pct || 0)}%;background:${pctColor(v.pct, more ? "moreIsFine" : "ceiling")}"></div></div><span><b>${fmt(v.consumed)}</b> / ${v.target}g</span></div>`; };
  const left = `<section class="card left"><h2>Food</h2><div class="big2">${fmt(Math.abs(diff))}<small>${diff >= 0 ? (day.in_progress ? "kcal left today" : "kcal under target") : "kcal over target"}</small></div><div class="small muted">${fmt(c.consumed)} of ${c.target} kcal${untracked ? " · not fully tracked" : ""}</div>${bar("Protein", "protein_g", 1)}${bar("Carbs", "carbs_g")}${bar("Fat", "fat_g")}${bar("Fiber", "fiber_g", 1)}</section>`;
  const wt = [...state.index.days.filter((r) => r.date <= state.current && r.weight_kg != null)];
  const T = (go, n, v, u, s, sp) => `<button class="st" data-go="${go}"><div class="n">${n}</div><div class="v">${v}${u ? `<small>${u}</small>` : ""}</div><div class="s">${s}</div>${spark(sp)}</button>`;
  const tiles = `<div class="tiles">
    ${T("body:Sleep", "Sleep", day.sleep ? fmt(day.sleep.duration_hours, 1) : "—", "h", day.sleep ? `${day.sleep.sleep_start}–${day.sleep.sleep_end}` : day.sleep_paused ? "paused" : "not logged", rows.map((r) => r.sleep_hours))}
    ${T("body:Weight", "Weight", wt.length ? fmt(wt.at(-1).weight_kg, 1) : "—", "kg", wt.length ? `weighed ${short(wt.at(-1).date)}` : "", wt.slice(-10).map((r) => r.weight_kg))}
    ${T("body:Weight", "Steps", day.steps ? fmt(day.steps) : "—", "", day.steps ? "" : "not logged", rows.map((r) => r.steps))}
    ${T("body:Energy", "Energy", e ? e.overall : "—", "", e ? e.band.label : "no score", rows.map((r) => r.energy_score))}
    ${T("body:Sperm", "Sperm score", day.sperm_score ? day.sperm_score.overall : "—", "", day.sperm_trend ? `90-day ${day.sperm_trend.overall}` : "", rows.map((r) => r.sperm_score))}
    ${T("train:Recovery", "Training load", day.training_load ? fmt(day.training_load.acwr, 2) : "—", "× usual", "7-day vs 28-day", rows.map((r) => r.acwr))}
  </div>`;
  const supp = day.supplement_compliance || [], ok = (s) => s.taken || s.met_via_food;
  const st = alcoholFreeStreak(state.current);
  const sup = card(`Supplements ${supp.filter(ok).length} of ${supp.length}`, "", `<div class="suppline" style="margin-top:10px">${supp.map((s) => `<span class="schip ${ok(s) ? "ok" : "miss"}">${ok(s) ? "✓" : "Missing:"} ${s.label.replace(/ \(.*\)$/, "")}</span>`).join("")}<span class="extra">${day.caffeine_shots ?? "—"} espresso shots · retainers ${day.retainers ? (day.retainers.worn ? "worn" : "skipped") : "not logged"} · ${st ?? "—"} days alcohol-free</span></div>`);
  const notes = (day.status_note ? card("Status note", "", `<div class="status-note-text">${day.status_note}</div>`) : "") + (day.suggestions && day.suggestions.length ? card("Suggestions", "", `<ul class="tips">${day.suggestions.map((s) => `<li>${s}</li>`).join("")}</ul>`) : "");
  return `<div class="stack"><div class="today-top">${hero}${left}</div>${day.planned_workout ? `<div class="dgrid">${plannedWorkoutPanel(day)}</div>` : ""}${list}${tiles}${sup}${notes}</div>`;
}

/* ---------- Train ---------- */
const TRAIN_GROUPS = { Plan: /Adjusted plan|Recommended next|Section readiness/, Recovery: /fatigue|Load ratio|Load &|alerts/, Strength: /Exercise lookup|Program balance|PRs/, Cardio: /Aerobic/, Log: /session log|Bodyweight/ };
function pageTrain(day, isLatest) {
  const sub = NX.sub.train, box = document.createElement("div");
  box.innerHTML = renderTrainingDetail(day, isLatest);
  [...box.querySelectorAll(".dpanel")].forEach((p) => { const h = p.querySelector("h4").textContent, g = Object.keys(TRAIN_GROUPS).find((k) => TRAIN_GROUPS[k].test(h)) || "Log"; if (g !== sub) p.remove(); });
  const old = box.querySelector(".dpanel") ? box.innerHTML : (sub === "Log" || sub === "Strength" ? "" : `<div class="empty-state">This view is only computed for the latest day.</div>`);
  let add = "";
  if (sub === "Strength") add = NX.gym ? strengthViews() : noGym();
  if (sub === "Recovery") add = `<p class="lede small muted" style="margin:0">Load ratio compares the last 7 days with your usual 28. Read it as a trend: it describes training stress, not fitness, and it isn't a precise injury threshold.</p>`;
  if (sub === "Cardio") add = NX.gym ? runCards() : noGym();
  return subs("train", Object.keys(TRAIN_GROUPS)) + `<div class="stack">${sub === "Recovery" ? add + old : sub === "Plan" ? old : add + old}</div>`;
}
function subs(tab, names) { return `<div class="subs">${names.map((n) => `<button data-go="${tab}:${n}" aria-pressed="${NX.sub[tab] === n}">${n}</button>`).join("")}</div>`; }
function strengthViews() {
  const ls = liftSeries(), names = Object.keys(ls).filter((k) => ls[k].length >= 3).sort((a, b) => ls[b].length - ls[a].length);
  if (!names.length) return "";
  if (!ls[NX.lift] || ls[NX.lift].length < 3) NX.lift = ls["Bench Press"] && ls["Bench Press"].length >= 3 ? "Bench Press" : names[0];
  const s = ls[NX.lift], best = Math.max(...s.map((p) => p.v));
  const mini = names.slice(0, 9).map((n) => { const a = ls[n], dl = a.at(-1).v - a[0].v; return `<button data-lift="${n}" aria-pressed="${n === NX.lift}"><div class="n">${n}</div><div class="v">${fmt(a.at(-1).v)}kg</div><div class="dl">${dl >= 0 ? "+" : "−"}${fmt(Math.abs(dl))} since ${short(a[0].d)}</div>${spark(a.map((p) => p.v))}</button>`; }).join("");
  const e1 = card("Estimated 1RM by lift", `Best set of each session, converted with weight × (1 + reps ÷ 30). Two-dumbbell lifts count both hands.`, `<select class="lift-pick" aria-label="Lift">${names.slice().sort().map((n) => `<option${n === NX.lift ? " selected" : ""}>${n}</option>`).join("")}</select><div class="facts" style="margin-top:12px">${fact(fmt(s.at(-1).v), "kg", `latest, ${short(s.at(-1).d)}`)}${fact(fmt(best), "kg", "best")}${fact(s.length, "", "sessions logged")}</div>${viz("e1rm", { labels: s.map((p) => short(p.d)), xs: s.map((p) => dnum(p.d)), series: [{ name: "Est. 1RM", type: "line", vals: s.map((p) => p.v) }], f: (v) => fmt(v) + "kg", ft: (v) => fmt(v), alt: `${NX.lift} estimated 1RM over time` })}<div style="height:14px"></div><div class="lifts">${mini}</div>`);
  const t = dnum(state.current), now = setsPerMuscle(t - 7, t), prev = setsPerMuscle(t - 35, t - 7);
  const ks = Object.keys(NX.gym.MUSCLES).filter((k) => k !== "cardio"), mx = Math.max(20, ...ks.map((k) => Math.max(now[k] || 0, (prev[k] || 0) / 4)));
  const bars = ks.map((k) => { const v = now[k] || 0, p = (prev[k] || 0) / 4; return `<div class="hbar" title="Previous 4-week average: ${fmt(p, 1)} sets"><span>${NX.gym.MUSCLES[k].label}</span><div class="bar"><div style="width:${v / mx * 100}%;background:var(--acc)"></div><i style="left:${p / mx * 100}%"></i></div><span class="num">${fmt(v, v % 1 ? 1 : 0)} sets</span></div>`; }).join("");
  return e1 + card("Sets per muscle, last 7 days", "The upright mark is your average week over the 4 weeks before. A main muscle counts as a full set and an assisting one as half. A common guide for growth is roughly 10–20 a week.", bars);
}

/* ---------- running ---------- */
const riegel = (r) => r.min * Math.pow(10 / r.km, 1.06);
function weekKm(n) { const t = dnum(state.current), rs = runs(), out = []; for (let i = n - 1; i >= 0; i--) { const a = t - 7 * (i + 1), b = t - 7 * i, x = rs.filter((r) => dnum(r.d) > a && dnum(r.d) <= b); out.push({ end: dstr(b), km: x.reduce((s, r) => s + r.km, 0), long: Math.max(0, ...x.map((r) => r.km)) }); } return out; }
function runCards() {
  const wk = weekKm(12), last = wk.at(-1), base = avg(wk.slice(-5, -1).map((w) => w.km)), rs = runs().slice(-12);
  return card("Running distance per week", "Runs only, in 7-day blocks ending on the day shown.", `<div class="facts">${fact(fmt(last.km, 1), "km", "last 7 days")}${fact(fmt(base, 1), "km", "average of the 4 weeks before")}${fact(fmt(last.long, 1), "km", "longest run this week")}</div>${viz("wk", { labels: wk.map((w) => short(w.end)), series: [{ name: "Distance", type: "bar", vals: wk.map((w) => w.km), dim: 1 }], min: 0, f: (v) => fmt(v, 1) + "km", ft: (v) => fmt(v), extra: wk.map((w) => w.long ? `longest ${fmt(w.long, 1)}km` : "no runs"), alt: "Weekly running distance" })}`)
    + (rs.length ? card("Pace by run", "Lower on the chart is slower. Compare similar runs, because intervals, hills and treadmill runs aren't like for like. Heart rate would make this far more useful, and your runs don't record it yet.", viz("pace", { labels: rs.map((r) => short(r.d)), series: [{ name: "Pace", type: "line", vals: rs.map((r) => r.pace) }], invert: 1, f: (v) => mmss(v) + "/km", ft: mmss, extra: rs.map((r) => `${fmt(r.km, 2)}km, ${r.name.toLowerCase()}`), alt: "Pace of the last 12 runs" })) : "");
}
function pageProgress() {
  if (!NX.gym) return `<div class="stack">${noGym()}${heatCard()}</div>`;
  const P = NX.gym.RUN_PLAN, t = dnum(state.current), end = dnum(P.phases.at(-1).until), start = dnum(P.start), days = end - t;
  const pr = runs().filter((r) => r.km >= 3 && r.d >= P.start).map((r) => ({ ...r, p: riegel(r) })), lp = pr.at(-1), bp = pr.length ? pr.reduce((a, b) => b.p < a.p ? b : a) : null;
  const cur = P.phases.find((p) => state.current <= p.until) || P.phases.at(-1);
  let s = start; const seg = P.phases.map((p) => { const e = dnum(p.until), len = e - s, done = Math.max(0, Math.min(1, (t - s) / len)), h = `<div style="flex:${len}"><div class="seg"><i style="width:${done * 100}%"></i></div><span class="${p === cur ? "now" : ""}">${p.name}</span></div>`; s = e; return h; }).join("");
  const road = card("Road to the 10K", "Goal: 60–65 minutes by the end of February.", `<div class="facts">${fact(Math.max(0, days), "days", `to ${short(dstr(end))}`)}${bp ? fact(mmss(bp.p), "", `best projected finish, from ${fmt(bp.km, 1)}km on ${short(bp.d)}`) : ""}${bp ? fact(bp.p <= 65 ? "On goal" : mmss(bp.p - 65), "", bp.p <= 65 ? "inside the 60–65 range" : "still to take off for 65:00") : ""}</div><div class="phases">${seg}</div>
    <ul class="runlist" style="margin-top:14px"><li><b>Long run (Cardio day)</b><br>${cur.long.text}</li><li><b>Quality run (Pull day)</b><br>${cur.quality.text}</li><li><b>Easy run (Push day)</b><br>${cur.easy.text}</li></ul>`);
  const proj = pr.length > 1 ? card("Projected 10K finish", "Each run of 3km or more since the plan began, scaled to 10km with Riegel's formula. Easy runs and intervals read slow, so treat this as a rough guide. The shaded band is your goal.", viz("proj", { labels: pr.map((r) => short(r.d)), xs: pr.map((r) => dnum(r.d)), series: [{ name: "Projected 10K", type: "line", vals: pr.map((r) => r.p) }], band: [60, 65], f: mmss, ft: (v) => fmt(v) + "m", extra: pr.map((r) => `from ${fmt(r.km, 2)}km in ${mmss(r.min)}`), alt: "Projected 10K time per run" })) : "";
  return `<div class="stack">${road}${proj}${runCards()}${heatCard()}</div>`;
}
const HEAT = {
  workout: ["Workouts", (r) => r.workout_today ? 1 : 0, (r) => r.workout_today ? r.workout_type || "workout" : "rest"],
  protein: ["Protein target", (r) => r.in_progress || r.exclude_from_monthly_macros ? null : Math.min(1, r.protein_g / state.index.profile_targets.protein_g), (r) => r.exclude_from_monthly_macros ? "food not tracked" : `${fmt(r.protein_g)}g protein`],
  supp: ["Supplements", (r) => r.supplements_total ? r.supplements_taken / r.supplements_total : null, (r) => `${r.supplements_taken} of ${r.supplements_total} taken`],
  sleep: ["Sleep 7–9h", (r) => r.sleep_hours == null ? null : r.sleep_hours >= 7 && r.sleep_hours <= 9 ? 1 : .35, (r) => r.sleep_hours == null ? "not logged" : `${fmt(r.sleep_hours, 1)}h`],
  retainers: ["Retainers", (r) => r.retainers_worn == null ? null : r.retainers_worn ? 1 : 0, (r) => r.retainers_worn == null ? "not logged" : r.retainers_worn ? "worn" : "skipped"],
};
function heatCard() {
  const [, val, txt] = HEAT[NX.heat], weeks = innerWidth < 760 ? 18 : 26, t = dnum(state.current), dow = (new Date(t * DAYMS).getUTCDay()), first = t - dow - 7 * (weeks - 1);
  let cells = ""; for (let d = first; d <= t; d++) { const r = indexRow(dstr(d)), v = r ? val(r) : null; cells += r ? `<button data-day="${r.date}" data-tip="${short(r.date)}: ${txt(r)}" aria-label="${r.date}: ${txt(r)}" style="${v == null ? "opacity:.45" : v > 0 ? `background:color-mix(in srgb,var(--acc) ${Math.round(18 + v * v * 82)}%,var(--surface-inset))` : ""}"></button>` : "<span></span>"; }
  // Month names sit over the week that contains the 1st (first column: the month it starts in).
  let months = "", lastCol = -9; const mon = (n) => new Date(n * DAYMS).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  for (let w = 0; w < weeks; w++) {
    const s = first + 7 * w, one = [0, 1, 2, 3, 4, 5, 6].map((k) => s + k).find((n) => n <= t && dstr(n).endsWith("-01"));
    const soon = w === 0 && !one && [1, 2].some((k) => [0, 1, 2, 3, 4, 5, 6].some((j) => dstr(s + 7 * k + j).endsWith("-01")));
    if ((one || (w === 0 && !soon)) && w - lastCol > 2) { months += `<span style="grid-column:${w + 1}">${mon(one || s)}</span>`; lastCol = w; }
  }
  const all = state.index.days.filter((r) => dnum(r.date) > t - 28 && r.date <= state.current).map(val).filter((v) => v != null);
  return card("Consistency", `Last ${weeks} weeks, one column per week. Stronger color means closer to target; faded means not logged. Tap a day to open it.`, `<select class="heat-pick" aria-label="What to show">${Object.entries(HEAT).map(([k, v]) => `<option value="${k}"${k === NX.heat ? " selected" : ""}>${v[0]}</option>`).join("")}</select><div class="facts" style="margin-top:12px">${fact(all.filter((v) => v >= 1).length, `of ${all.length}`, "days fully hit, last 28 logged")}</div><div class="heatwrap"><div class="heat-m" style="grid-template-columns:repeat(${weeks},1fr)">${months}</div><div class="heat-d">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((n) => `<span>${n}</span>`).join("")}</div><div class="heat" style="grid-template-columns:repeat(${weeks},1fr)">${cells}</div></div>`);
}

/* ---------- Fuel ---------- */
async function pageFuel(day) {
  const T = state.index.profile_targets, rows = excludeUntracked(trailingRows(state.current, 7)), a = (k) => avg(rows.map((r) => r[k]));
  const wt = state.index.days.filter((r) => r.date <= state.current && r.weight_kg != null).at(-1), kg = wt ? wt.weight_kg : null;
  const week = card("Your 7-day average", `One day over or under matters less than the week. Based on ${rows.length} fully tracked day${rows.length === 1 ? "" : "s"}.`, `<div class="facts">${fact(fmt(a("calories")), "kcal", `target ${fmt(T.calories_kcal)}`)}${fact(fmt(a("protein_g")), "g protein", `target ${T.protein_g}`)}${kg && a("protein_g") ? fact(fmt(a("protein_g") / kg, 2), "g/kg", `protein for bodyweight · ${fmt(day.macros.protein_g.consumed / kg, 2)} on this day`) : ""}${fact(fmt(a("fat_g")), "g fat", `target ${T.fat_g}`)}${fact(fmt(a("fiber_g")), "g fiber", `target ${T.fiber_g}`)}</div>`);
  const ds = await lastDays(14), win = ds.map((d) => { const x = d.exclude_from_monthly_macros ? [] : (d.items || []).filter((i) => i.kcal > 10 && i.category !== "supplement").map((i) => hm(i.time)).filter((v) => v != null); return x.length ? [Math.min(...x), Math.max(...x)] : null; });
  const cnt = win.filter(Boolean), inW = cnt.filter((w) => w[0] >= 9 && w[1] <= 20).length;
  const eat = card("Eating window", `First to last food each day. ${inW} of ${cnt.length} tracked days stayed inside your 09:00–20:00 window (shaded).`, viz("eat", { labels: ds.map((d) => short(d.date)), series: [{ name: "Eating", type: "range", vals: win }], band: [9, 20], min: 5, max: 24, ticks: [6, 12, 18, 24], invert: 1, f: clock, ft: (v) => v === 24 ? "24:00" : clock(v), alt: "Eating window per day" }));
  const seg = (attr, cur, opts) => `<div class="seg-ctl">${opts.map(([v, n]) => `<button data-${attr}="${v}" aria-pressed="${String(cur) === String(v)}">${n}</button>`).join("")}</div>`;
  const det = renderNutritionDetail(day).replace("Calories &amp; macros — full history", "Calories &amp; macros").replace(/<div class="chart-box"><canvas id="chNutr"><\/canvas><\/div>/, `<div class="chart-ctl">${seg("fr", NX.fr, [[30, "30 days"], [90, "90 days"], [9999, "All"]])}${seg("fm", NX.fm, [["avg", "7-day average"], ["day", "Daily"]])}</div><h5>Calories</h5><div class="chart-box"><canvas id="chNutr"></canvas></div><h5>Macros, grams</h5><div class="chart-box"><canvas id="chMacro"></canvas></div>`);
  return `<div class="stack">${week}${det}${eat}${card("Recipes", "", `<p class="lede">Your analyzed recipes, filterable by meal type.</p><a href="https://claude.ai/code/artifact/f7578491-c080-44eb-b485-5ce2b62a432e" style="color:var(--acc);text-decoration:underline">Open the recipe library</a>`)}</div>`;
}

/* ---------- Body ---------- */
const BODY = { Weight: "bodycomp", Sleep: "sleep", Energy: "energy", Sperm: "sperm", Supplements: "supplements" };
async function pageBody(day, isLatest) {
  const sub = NX.sub.body, key = BODY[sub]; let add = "";
  if (sub === "Weight") add = weightCard();
  if (sub === "Sleep") add = await sleepCard();
  const R = { bodycomp: renderBodyCompDetail, sleep: renderSleepDetail, energy: renderEnergyDetail, sperm: renderSpermDetail, supplements: renderSupplementsDetail };
  return subs("body", Object.keys(BODY)) + `<div class="stack">${add}${await R[key](day, isLatest)}</div>`;
}
function weightCard() {
  const all = state.index.days.filter((r) => r.date <= state.current && r.weight_kg != null), t = dnum(state.current), w = all.filter((r) => dnum(r.date) > t - 90);
  if (w.length < 3) return "";
  const xs = w.map((r) => dnum(r.date)), ys = w.map((r) => r.weight_kg), mx = avg(xs), my = avg(ys), slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0), rate = slope * 7;
  const [lo, hi] = state.index.goals.target_weight_kg || [76, 78], tr = state.index.goals.target_loss_rate_kg_per_week || .4, need = ys.at(-1) - hi, eta = need > 0 ? dstr(t + Math.round(need / tr * 7)) : null;
  const last30 = all.filter((r) => dnum(r.date) > t - 30).length;
  return card("Pace towards your goal", `${rate <= -tr * .75 ? "You're losing at about the planned pace." : rate < -.05 ? "You're losing, but slower than planned." : "Weight is holding steady, not dropping yet."} You've weighed in ${last30} time${last30 === 1 ? "" : "s"} in the last 30 days. Two or three a week would make this trend reliable.`, `<div class="facts">${fact(`${rate > 0 ? "+" : "−"}${fmt(Math.abs(rate), 2)}`, "kg/week", "trend over the last 90 days")}${fact(`−${fmt(tr, 1)}`, "kg/week", "planned pace")}${eta ? fact(short(eta), "", `when you'd reach ${hi}kg at the planned pace`) : ""}</div><div class="key"><span><i style="background:var(--acc)"></i>Weigh-in</span><span><i style="background:var(--text-2)"></i>Trend (dashed)</span><span><i style="background:var(--acc);opacity:.2"></i>Goal ${lo}–${hi}kg</span></div>${viz("wt", { labels: w.map((r) => short(r.date)), xs, series: [{ name: "Weigh-in", type: "line", vals: ys }, { name: "Trend", type: "line", dash: 1, color: "var(--text-2)", vals: xs.map((x) => my + slope * (x - mx)) }], band: [lo, hi], f: (v) => fmt(v, 1) + "kg", ft: (v) => fmt(v, 1), alt: "Weight trend against the goal range" })}`);
}
async function sleepCard() {
  const ds = await lastDays(15), out = [];
  for (let i = 1; i < ds.length; i++) {
    const d = ds[i], p = ds[i - 1]; if (!d.sleep) continue;
    const noon = (h) => h == null ? null : h < 12 ? h + 12 : h - 12; // hours after midday
    let a = noon(hm(d.sleep.sleep_start)), b = noon(hm(d.sleep.sleep_end)); if (a == null || b == null || b <= a) continue;
    const caf = dnum(d.date) - dnum(p.date) === 1 ? (p.items || []).filter((x) => /espresso|coffee|cappuccino|latte/i.test(x.name) && x.category === "drink").map((x) => hm(x.time)).filter((h) => h != null) : [];
    out.push({ d: d.date, r: [a, b], c: caf.length ? Math.max(...caf) - 12 : null });
  }
  if (out.length < 3) return "";
  const bed = out.map((o) => o.r[0]), m = avg(bed), sd = Math.sqrt(avg(bed.map((x) => (x - m) ** 2))) * 60, gaps = out.filter((o) => o.c != null).map((o) => o.r[0] - o.c), late = out.filter((o) => o.c != null && o.c > 4).length;
  return card("Bedtime and last coffee", `Bars run from falling asleep to waking. Dots mark the last coffee of the day before. ${late ? `${late} of ${gaps.length} were after your 16:00 cutoff.` : "All were before your 16:00 cutoff."}`, `<div class="facts">${fact(clock(m + 12), "", `average bedtime, last ${out.length} nights`)}${fact("±" + fmt(sd), "min", "bedtime swing; steadier is better")}${gaps.length ? fact(fmt(avg(gaps), 1), "h", "average gap from last coffee to sleep") : ""}</div><div class="key"><span><i style="background:var(--acc)"></i>Asleep</span><span><i style="background:var(--warn);border-radius:50%"></i>Last coffee</span></div>${viz("bed", { h: 230, labels: out.map((o) => short(o.d)), series: [{ name: "Asleep", type: "range", vals: out.map((o) => o.r) }, { name: "Last coffee", type: "dot", color: "var(--warn)", vals: out.map((o) => o.c) }], refs: [{ v: 4, label: "16:00 cutoff" }], min: Math.min(0, ...out.map((o) => o.c ?? 0)), max: Math.max(22, ...out.map((o) => o.r[1])), ticks: [0, 6, 12, 18], invert: 1, f: (v) => clock(v + 12), alt: "Sleep window and last coffee per night" })}`);
}

/* ---------- shell: replaces the modal navigation ---------- */
const ICON = { today: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2", train: "M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12", fuel: "M7 3v7a3 3 0 0 0 3 3v8M4 3v5M10 3v5M17 3c-2 2-3 5-3 8h3v10", body: "M3 12h4l3-7 4 14 3-7h4", progress: "M4 19V5M4 19h16M8 15l4-5 3 3 5-7" };
const TABS = { today: "Today", train: "Train", fuel: "Fuel", body: "Body", progress: "Progress" };
document.getElementById("tabs").innerHTML = Object.entries(TABS).map(([k, n]) => `<button data-go="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>${n}</button>`).join("");
document.getElementById("themePick").innerHTML = Object.entries(THEMES).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");

const _draw = window.drawCharts;
window.lineChart = (id, labels, datasets, opts = {}) => {
  destroyChart(id); const el = document.getElementById(id); if (!el) return;
  const tick = { color: css("--text-2"), font: { size: 11 } };
  state.charts[id] = new Chart(el, { type: "line", data: { labels, datasets: datasets.map((d) => ({ borderWidth: 2, ...d })) }, options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: "index", intersect: false }, scales: { x: { ticks: { ...tick, maxRotation: 0, autoSkip: true, maxTicksLimit: innerWidth < 760 ? 5 : 8 }, grid: { display: false } }, y: { min: opts.yMin, max: opts.yMax, ticks: { ...tick, maxTicksLimit: 5 }, grid: { color: css("--border") } } }, plugins: { legend: { display: datasets.length > 1, labels: { color: css("--text-2"), usePointStyle: true, pointStyle: "line", pointStyleWidth: 20, font: { size: 12 } } } } } });
};
window.barChart = (id, labels, data, colors) => {
  destroyChart(id); const el = document.getElementById(id); if (!el) return;
  const tick = { color: css("--text-2"), font: { size: 11 } };
  state.charts[id] = new Chart(el, { type: "bar", data: { labels, datasets: [{ data, backgroundColor: id === "chAcwr" ? css("--acc") : colors, borderRadius: 4, maxBarThickness: 24 }] }, options: { responsive: true, maintainAspectRatio: false, animation: false, scales: { x: { ticks: tick, grid: { display: false } }, y: { ticks: { ...tick, maxTicksLimit: 5 }, grid: { color: css("--border") }, beginAtZero: true } }, plugins: { legend: { display: false } } } });
};
window.drawCharts = (key, day) => {
  if (key !== "nutrition") return _draw(key, day);
  // Calories and grams sit on different scales, so they get separate charts.
  const T = state.index.profile_targets, t = dnum(state.current), all = excludeUntracked(state.index.days).filter((r) => r.date <= state.current);
  const rows = all.filter((r) => dnum(r.date) > t - NX.fr), l = rows.map((r) => short(r.date));
  const daily = (k) => rows.map((r) => r[k]), week = (k) => rows.map((r) => Math.round(avg(all.filter((x) => dnum(x.date) <= dnum(r.date) && dnum(x.date) > dnum(r.date) - 7).map((x) => x[k]))));
  const vals = NX.fm === "avg" ? week : daily, S = (label, data, c, o = {}) => ({ label, data, borderColor: c, backgroundColor: c, pointRadius: 0, tension: .25, ...o });
  const dark = /night|kinetic/.test(document.documentElement.dataset.theme), c = dark ? ["#338ced", "#e76624", "#00a888", "#d28e05"] : ["#257de0", "#f47230", "#00b894", "#f2a600"];
  lineChart("chNutr", l, [S(NX.fm === "avg" ? "7-day average" : "Calories", vals("calories"), c[0], { borderWidth: 2.5 }), ...(NX.fm === "avg" ? [S("Each day", daily("calories"), css("--text-3") + "77", { borderWidth: 1 })] : []), S("Target", rows.map(() => T.calories_kcal), css("--text-2"), { borderDash: [4, 4], borderWidth: 1.5 })]);
  lineChart("chMacro", l, [S("Protein", vals("protein_g"), c[0]), S("Carbs", vals("carbs_g"), c[1]), S("Fat", vals("fat_g"), c[2]), S("Fiber", vals("fiber_g"), c[3])]);
};
window.renderCurrent = async (keep) => {
  const seq = ++NX.seq, el = document.getElementById("content"), y = scrollY; let day;
  try { day = await loadDay(state.current); } catch (e) { el.innerHTML = `<div class="empty-state">Couldn't load ${state.current}. Check your connection and try again.</div>`; return; }
  const row = indexRow(state.current), isLatest = state.current === state.latestDate; NX.viz = {};
  const html = await { today: () => pageToday(day, row, isLatest), train: () => pageTrain(day, isLatest), fuel: () => pageFuel(day), body: () => pageBody(day, isLatest), progress: () => pageProgress() }[NX.tab]();
  if (seq !== NX.seq) return;
  el.innerHTML = html;
  document.getElementById("subtitle").textContent = `Day ${day.day_number ?? "?"} · ${short(state.current)}${day.in_progress ? " · in progress" : ""}`;
  document.getElementById("footer").textContent = `Updated ${state.index.generated.replace("T", " ")} · ${state.index.days_logged} days logged`;
  document.querySelectorAll("#tabs button").forEach((b) => b.dataset.go === NX.tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  drawViz(); const k = { train: "training", fuel: "nutrition", body: BODY[NX.sub.body] }[NX.tab]; if (k) drawCharts(k, day);
  scrollTo(0, keep === true ? y : 0);
};
function go(to, push = true) {
  const [t, s] = to.split(":"); if (!TABS[t]) return; NX.tab = t; if (s) NX.sub[t] = s;
  if (push) try { history.pushState(null, "", location.pathname + location.search + "#" + to); } catch (e) {}
  if (state.current) renderCurrent();
}
window.openDetail = (key) => go({ nutrition: "fuel", training: "train:Plan" }[key] || "body:" + Object.keys(BODY).find((k) => BODY[k] === key));
window.closeDetail = () => {};
document.addEventListener("click", (e) => {
  if (e.target.id === "gymRetry") { startGym(); renderCurrent(true); return; }
  const f = e.target.closest("[data-fr],[data-fm]");
  if (f) { if (f.dataset.fr) NX.fr = +f.dataset.fr; else NX.fm = f.dataset.fm; f.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === f)); drawCharts("nutrition"); return; }
  const g = e.target.closest("[data-go]"), l = e.target.closest("[data-lift]"), d = e.target.closest("[data-day]");
  if (g) go(g.dataset.go); else if (l) { NX.lift = l.dataset.lift; renderCurrent(true); } else if (d) { NX.tab = "today"; go("today"); setDate(d.dataset.day); }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "themePick") { applyTheme(e.target.value); renderCurrent(true); }
  if (e.target.matches(".lift-pick")) { NX.lift = e.target.value; renderCurrent(true); }
  if (e.target.matches(".heat-pick")) { NX.heat = e.target.value; renderCurrent(true); }
});
document.addEventListener("pointerover", (e) => { const c = e.target.closest("[data-tip]"), tip = document.getElementById("tip"); if (c) { tip.textContent = c.dataset.tip; tip.hidden = false; const r = c.getBoundingClientRect(); tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, r.left - tip.offsetWidth / 2)) + "px"; tip.style.top = r.top - tip.offsetHeight - 8 + "px"; } else if (!e.target.closest(".viz")) tip.hidden = true; });
addEventListener("popstate", () => go(location.hash.slice(1) ? decodeURIComponent(location.hash.slice(1)) : "today", false));
/* ---------- automatic refresh: on returning to the page, and each minute while it is visible ---------- */
let checking = false, checked = Date.now();
async function refreshData() {
  if (checking || document.hidden || !state.index || !state.current || Date.now() - checked < 5000) return;
  checking = true; checked = Date.now();
  try {
    const idx = await fetchJson("data/index.json");
    if (idx.generated === state.index.generated) return;
    const latest = idx.latest_date || idx.days.at(-1).date, date = state.current === state.latestDate ? latest : state.current;
    const [day, gym] = await Promise.all([fetchJson(`data/${date}.json`), fetchJson("data/training_history.json").catch(() => NX.gym)]);
    const moved = state.current !== state.latestDate; // the user may have changed day meanwhile
    state.index = idx; state.dates = idx.days.map((d) => d.date); state.latestDate = latest;
    if (!moved) state.current = date;
    state.cache = { [date]: day }; if (gym) { NX.gym = gym; NX.gymState = "ok"; }
    const pick = document.getElementById("datePick"); pick.max = state.dates.at(-1); pick.value = state.current;
    updateNavButtons(); await renderCurrent(true);
  } catch (e) { /* offline: keep what is on screen and try again later */ }
  finally { checking = false; }
}
document.addEventListener("visibilitychange", refreshData); addEventListener("focus", refreshData); addEventListener("pageshow", refreshData); addEventListener("online", refreshData);
setInterval(refreshData, 60000);
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(drawViz, 120); });
applyTheme(document.documentElement.dataset.theme); document.getElementById("themePick").value = document.documentElement.dataset.theme;
if (location.hash) go(decodeURIComponent(location.hash.slice(1)), false);
startGym();
startApp();
