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
const RUNS = new Set(["Outdoor Run", "Long Run", "Rehabilitation Run"]);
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

const last5 = runs.slice(0, 5);
const typical = median(last5.map((r) => r.km)) || 2.5;
const pace = median(last5.map((r) => r.pace)) || 7;
const gap = runs.length ? (now - runs[0].t) / DAY : 999;
const runs28 = runs.filter((r) => now - r.t <= 28 * DAY);
const runs7 = runs.filter((r) => now - r.t <= 7 * DAY);
const longest28 = Math.max(0, ...runs28.map((r) => r.km));
const longRecent = runs.some((r) => now - r.t <= 14 * DAY && r.km >= typical * 1.3);
const legs = Object.values(a.fatigue).filter((m) => m.section === "Legs");
const legPct = Math.max(0, ...legs.map((m) => m.pct));
const legReadyH = Math.max(0, ...legs.map((m) => m.readyInHours || 0));
const hrCap = Math.round((220 - (data.ATHLETE.age || 30)) * 0.78);   // top of easy/aerobic effort
const target = data.ATHLETE.weeklyTarget?.aerobicSessions || 2;
const why = [];

let type, km, p, lo, hi;
if (gap > 21) {
  type = "Return run"; km = Math.max(1.5, typical * 0.8); p = pace + 0.5;
  why.push(`${Math.round(gap)} days since your last run — rebuild at ~80% of your usual ${r1(typical)} km, easy effort.`);
} else if (legPct >= 60) {
  type = "Recovery run"; km = Math.max(1.5, typical * 0.7); p = pace + 0.7;
  why.push(`Legs are ${Math.round(legPct)}% fatigued from lifting — keep it short and easy (or walk).`);
} else if (!longRecent && runs7.length >= 1) {
  type = "Long run"; km = Math.min(Math.max(longest28, typical) * 1.1 + 0.5, typical * 1.6); p = pace + 0.4;
  why.push("No long run in the last 2 weeks — extend distance at an easy, conversational pace.");
} else if (runs.length && runs[0].pace > pace) {
  type = "Tempo run"; km = typical; p = pace - 0.2;
  why.push(`Last run was easy — a controlled tempo: 10 min easy warm-up, then hold ~${fmt(pace - 0.2)}/km.`);
} else {
  type = "Easy run"; km = typical * 1.05; p = pace + 0.4;
  why.push("Build aerobic base: slightly longer than usual, relaxed pace.");
}
if (longest28 > 0 && gap <= 21 && km > longest28 * 1.15 + 0.5) { km = longest28 * 1.15 + 0.5; why.push("Capped to +15% of your longest recent run (injury-risk rule)."); }
if (a.trends.acwr && a.trends.acwr > 1.5) { km *= 0.85; why.push(`Training load ratio ${a.trends.acwr} is high — distance trimmed 15%.`); }
km = r1(km); lo = p - 0.15; hi = p + 0.25;
why.push(`${runs7.length}/${target} aerobic sessions this week.`);
const notBefore = legPct >= 60 && legReadyH > 0 ? new Date(now + legReadyH * 3600e3).toISOString() : null;

const plan = {
  generatedAt: new Date(now).toISOString(),
  nextRun: { type, distanceKm: km, targetPaceMinKm: +p.toFixed(2), paceRange: [+lo.toFixed(2), +hi.toFixed(2)],
             targetPace: `${fmt(p)}/km`, paceRangeText: `${fmt(lo)}–${fmt(hi)}/km`, hrCap, notBefore, why,
             liftingNext: a.recommendation.deload ? "Full Body (Deload)" : a.recommendation.section },
  stats: { typicalRunKm: r1(typical), medianPace: `${fmt(pace)}/km`, daysSinceLastRun: Math.round(gap),
           runsThisWeek: runs7.length, weeklyTarget: target, km7: a.aerobic.km7, km28: a.aerobic.km28, longest: a.aerobic.longest },
  recent: sessions.slice(0, 12).map((s) => ({ date: s.date, name: s.name, km: s.km, min: s.min, pace: `${fmt(s.pace)}/km`, kcal: s.kcal, hr: s.hr })),
};
fs.writeFileSync(path.join(REPO, "runner/plan.json"), JSON.stringify(plan, null, 2) + "\n");

const wPath = path.join(REPO, "intake/data/metrics/workouts.json");
const w = JSON.parse(fs.readFileSync(wPath, "utf-8"));
w.report_snapshot = { ...(w.report_snapshot || {}), next_run: `${type} ${km} km @ ${fmt(p)}/km` };
fs.writeFileSync(wPath, JSON.stringify(w, null, 2) + "\n");
console.log(JSON.stringify(plan.nextRun, null, 2));
