#!/usr/bin/env node
/* plan.mjs — builds runner/plan.json, the app's link to the main workout log:
 *   - recent: latest runs/walks from data.js (incl. ones logged by hand)
 *   - nextRun: a goal for the next run, derived from the same engine the
 *     dashboard uses (leg fatigue, recent run volume/pace, gap since last run,
 *     weekly aerobic target)
 * Also writes the goal into intake/data/metrics/workouts.json report_snapshot
 * (next_run) so the daily dashboard shows it too.
 * Run by runner_ingest.yml after every run and every data.js change. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const sb = { window: {}, console }; vm.createContext(sb);
for (const f of ["data.js", "engine.js", "runner/calories.js"]) vm.runInContext(fs.readFileSync(path.join(REPO, f), "utf-8"), sb, { filename: f });
const data = sb.window.GYM_DATA, now = Date.now(), DAY = 864e5;
const a = sb.window.GYM_ENGINE.analyze(data, now);

const bw = [...(data.BODYWEIGHT || [])].sort((x, y) => x.datetime.localeCompare(y.datetime));
function kcalFor(dt, ex) {           // estimate for sessions logged without kcal
  let kg = bw.length ? bw[0].kg : null; for (const b of bw) if (b.datetime <= dt) kg = b.kg;
  const c = kg && ex.durationMin ? sb.window.estimateCalories({ distanceKm: ex.distanceKm, durationMin: ex.durationMin, elevationGainM: ex.elevationGainM || 0, weightKg: kg }) : null;
  return c ? c.kcal : null;
}
const RUNS = new Set(["Outdoor Run", "Long Run", "Rehabilitation Run", "Treadmill Run"]);
const sessions = [];
for (const w of a.workouts) for (const ex of w.exercises)
  if (ex.kind === "aerobic" && ex.distanceKm > 0)
    sessions.push({ t: w.t, date: w.datetime.slice(0, 10), name: ex.name, km: ex.distanceKm, min: ex.durationMin,
                    pace: ex.durationMin / ex.distanceKm, kcal: ex.kcal || kcalFor(w.datetime, ex), hr: ex.avgHr || null, run: RUNS.has(ex.name) });
sessions.sort((x, y) => y.t - x.t);
const runs = sessions.filter((s) => s.run);

const r1 = (x) => Math.round(x * 10) / 10;
const median = (xs) => { const v = [...xs].sort((p, q) => p - q); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null; };
const fmt = (m) => { const a = Math.floor(m), s = Math.round((m - a) * 60); return `${a}:${String(s).padStart(2, "0")}`; };
const toMin = (t) => { const [m, s] = t.split(":").map(Number); return m + s / 60; };

const last5 = runs.slice(0, 5);
const typical = median(last5.map((r) => r.km)) || 2.5;
const pace = median(last5.map((r) => r.pace)) || 7;
const gap = runs.length ? (now - runs[0].t) / DAY : 999;
const runs7 = runs.filter((r) => now - r.t <= 7 * DAY);
const legs = Object.values(a.fatigue).filter((m) => m.section === "Legs");
const legPct = Math.max(0, ...legs.map((m) => m.pct));
const legReadyH = Math.max(0, ...legs.map((m) => m.readyInHours || 0));
const hrCap = Math.round((220 - (data.ATHLETE.age || 30)) * 0.78);
const target = data.ATHLETE.weeklyTarget?.aerobicSessions || 2;
const why = [];

/* ---- 10K plan (data.js RUN_PLAN) — the main workout's own run programme ---- */
const RP = data.RUN_PLAN, P = data.PROGRAM;
const today = new Date(now).toISOString().slice(0, 10);
const phase = RP ? (RP.phases.find((p) => today <= p.until) || RP.phases[RP.phases.length - 1]) : null;
const exDay = {};
if (P) for (const [d, def] of Object.entries(P.days)) for (const sl of def.slots || []) for (const o of sl.options) exDay[o] = d;
function baselineDone(kind) {          // same rule as engine.js recommendSession
  const start = Date.parse((RP.start || "2026-01-01") + "T00:00:00");
  return a.workouts.some((w) => {
    if (w.t < start || !w.isAerobic) return false;
    if (kind === "easy" && w.exercises.some((x) => RUNS.has(x.name) && x.durationMin >= 30)) return true;
    const days = new Set(w.exercises.filter((x) => x.kind === "strength").map((x) => exDay[x.name]).filter(Boolean));
    return kind === "long" ? days.size === 0 : days.has(kind === "easy" ? "Push" : "Pull");
  });
}
function parsePlan(r) {                // "5.5km*6:40-7:00/km", "?km*25-30min easy", "5km*@6:15"
  const km = /(?:^|[^\d.])(\d+(?:\.\d+)?)(?:-\d+(?:\.\d+)?)?km/.exec(r.plan); const mins = /(\d+)(?:-(\d+))?\s*min/.exec(r.plan);
  const pr = /(\d:\d\d)-(\d:\d\d)\/km/.exec(r.text + " " + r.plan); const at = /@\s*~?(\d:\d\d)/.exec(r.plan) || /~(\d:\d\d)\/km/.exec(r.text);
  let lo = pr ? toMin(pr[1]) : at ? toMin(at[1]) - 0.1 : null, hi = pr ? toMin(pr[2]) : at ? toMin(at[1]) + 0.1 : null;
  return { km: km && !/^\?/.test(r.plan) ? +km[1] : null, min: mins ? (mins[2] ? +mins[2] : +mins[1]) : null, lo, hi };
}
// Interval sessions ("5 × 3 min at ~6:00/km, 2 min easy jog between"): the goal is the whole session.
// Same reading and defaults as parseIntervals() in runner/app.js (5 min warm-up and cool-down).
function intervalSession(text, pWork, pEasy) {
  const m = /(\d+)(?:\s*[-–]\s*\d+)?\s*[×x]\s*\(?\s*(\d+(?:\.\d+)?)\s*min/i.exec(text || ""); if (!m) return null;
  const rec = /(\d+(?:\.\d+)?)\s*min/i.exec(text.slice(m.index + m[0].length));
  const wu = /(\d+)\s*min[^.,;]*warm/i.exec(text), cd = /(\d+)\s*min[^.,;]*cool/i.exec(text);
  const reps = +m[1], work = reps * m[2], easy = (reps - 1) * (rec ? +rec[1] : 2) + (wu ? +wu[1] : 5) + (cd ? +cd[1] : 5);
  return { label: `${reps} × ${m[2]} min`, min: work + easy, km: work / pWork + easy / pEasy };
}
const LABEL = { easy: "Easy run", quality: "Quality run", long: "Long run" };
const DAY_OF = { easy: "Push", quality: "Pull", long: "Cardio" };
const planFor = (kind) => { const base = RP.baseline?.[kind] && !baselineDone(kind); const r = base ? RP.baseline[kind] : phase[kind];
  return { kind, label: (base ? "Baseline · " : "") + LABEL[kind], day: DAY_OF[kind], text: r.text, plan: r.plan, ...parsePlan(r) }; };

let type, km, p, lo, hi, minGoal = null, iv = null, kind = null, planText = null, upcoming = [];
if (RP && P) {
  upcoming = ["easy", "quality", "long"].map(planFor);
  const order = Object.keys(P.days), recSec = a.recommendation.deload ? null : a.recommendation.section;
  let i = Math.max(0, order.indexOf(recSec));
  // Kind of the most recent run session (aerobic-only = long; inside Push = easy; inside Pull = quality).
  const lastRunW = a.workouts.find((w) => w.exercises.some((x) => RUNS.has(x.name)));
  let lastKind = null;
  if (lastRunW) {
    const days = new Set(lastRunW.exercises.filter((x) => x.kind === "strength").map((x) => exDay[x.name]).filter(Boolean));
    lastKind = days.size === 0 ? "long" : days.has("Push") ? "easy" : days.has("Pull") ? "quality" : null;
  }
  const justDone = lastRunW && now - lastRunW.t < 3 * DAY ? lastKind : null;   // don't repeat a run type done in the last 3 days
  for (let k = 0; k < order.length; k++, i = (i + 1) % order.length) {
    const rk = P.days[order[i]].run;
    // The next session always keeps its own run (same as the site); only later days skip a repeat.
    if (rk && ((k === 0 && recSec) || rk !== justDone)) { kind = rk; break; }
  }
  // Manually moved run (RUN_PLAN.next = { kind, date, since, note }): holds until a run is logged after `since`.
  const moved = RP.next && !runs.some((r) => r.date > RP.next.since) ? RP.next : null;
  if (moved) kind = moved.kind;
  const g = upcoming.find((u) => u.kind === kind);
  type = g.label; planText = g.text;
  lo = g.lo ?? pace + 0.3; hi = g.hi ?? pace + 0.7; p = (lo + hi) / 2;
  km = g.km; if (!km && g.min) { minGoal = g.min; km = g.min / p; }
  iv = kind === "quality" ? intervalSession(g.text, p, pace + 0.7) : null;
  if (iv) { minGoal = Math.round(iv.min); km = iv.km; }
  if (!km) km = typical;
  why.push(`10K plan · ${phase.name} phase (until ${phase.until}) · goal ${RP.goal}.`);
  if (moved && !moved.date) why.push(moved.note[0].toUpperCase() + moved.note.slice(1) + ".");
  else if (moved) why.push(`Planned for ${new Date(moved.date + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" })} (${moved.note}).`);
  else why.push(recSec && recSec !== g.day ? `Next lift is ${recSec} (no run); this run is for your ${g.day} day.` : `Scheduled with your ${g.day} day.`);
} else {
  type = "Easy run"; km = typical * 1.05; p = pace + 0.4; lo = p - 0.15; hi = p + 0.25;
}
// Safety checks on top of the plan
if (gap > 21) { km = Math.min(km, Math.max(1.5, typical * 0.8)); minGoal = null; iv = null; why.push(`${Math.round(gap)} days since your last run — capped at ~80% of your usual ${r1(typical)} km.`); }
if (legPct >= 60) why.push(`Legs ${Math.round(legPct)}% fatigued (${legs.filter((m) => m.pct >= 50).map((m) => m.label.toLowerCase()).join(", ")}) — wait until recovered, or walk instead.`);
if (a.trends.acwr && a.trends.acwr > 1.5) { km *= 0.85; why.push(`Training load ratio ${a.trends.acwr} is high — distance trimmed 15%.`); }
km = r1(km);
why.push(`${runs7.length} runs in the last 7 days (weekly aerobic target ${target}); last run ${runs[0] ? `${runs[0].km} km @ ${fmt(runs[0].pace)}/km on ${runs[0].date}` : "—"}.`);
const notBefore = legPct >= 60 && legReadyH > 0 ? new Date(now + legReadyH * 3600e3).toISOString() : null;
const goalText = iv ? `${iv.label} @ ${fmt(p)}/km · ${minGoal} min in total (~${km} km)` : minGoal ? `${minGoal} min (~${km} km) @ ${fmt(p)}/km` : `${km} km @ ${fmt(p)}/km`;

const plan = {
  generatedAt: new Date(now).toISOString(),
  nextRun: { type, kind, planText, goalText, durationGoalMin: minGoal, distanceKm: km, targetPaceMinKm: +p.toFixed(2), paceRange: [+lo.toFixed(2), +hi.toFixed(2)],
             targetPace: `${fmt(p)}/km`, paceRangeText: `${fmt(lo)}–${fmt(hi)}/km`, hrCap, notBefore, why,
             liftingNext: a.recommendation.deload ? "Full Body (Deload)" : a.recommendation.section },
  upcoming: upcoming.map(({ kind, label, day, text, plan }) => ({ kind, label, day, text, plan })),
  phase: phase ? { name: phase.name, until: phase.until, goal: RP.goal } : null,
  stats: { typicalRunKm: r1(typical), medianPace: `${fmt(pace)}/km`, daysSinceLastRun: Math.round(gap),
           runsThisWeek: runs7.length, weeklyTarget: target, km7: a.aerobic.km7, km28: a.aerobic.km28, longest: a.aerobic.longest },
  recent: sessions.slice(0, 12).map((s) => ({ date: s.date, name: s.name, km: s.km, min: s.min, pace: `${fmt(s.pace)}/km`, kcal: s.kcal, hr: s.hr })),
};
fs.writeFileSync(path.join(REPO, "runner/plan.json"), JSON.stringify(plan, null, 2) + "\n");

const wPath = path.join(REPO, "intake/data/metrics/workouts.json");
const w = JSON.parse(fs.readFileSync(wPath, "utf-8"));
w.report_snapshot = { ...(w.report_snapshot || {}), next_run: `${type} ${goalText}` };
fs.writeFileSync(wPath, JSON.stringify(w, null, 2) + "\n");
console.log(JSON.stringify(plan.nextRun, null, 2));
