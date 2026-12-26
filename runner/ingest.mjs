#!/usr/bin/env node
/* ingest.mjs — move finished Omer Runner sessions (runner/runs/*.json) into the
 * main workout data:
 *   - data.js WORKOUTS (newest first, same shape as hand-logged runs)
 *   - intake/data/metrics/workouts.json entries (nutrition dashboard mirror)
 * Idempotent: ingested ids are recorded in runner/ingested.json, and data.js is
 * also checked for the runId, so re-running never duplicates a session.
 * Run by .github/workflows/runner_ingest.yml; safe to run by hand:  node runner/ingest.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const p = (...x) => path.join(REPO, ...x);
const RUNS = p("runner/runs"), LEDGER = p("runner/ingested.json");
const DATA = p("data.js"), METRICS = p("intake/data/metrics/workouts.json");

const ledger = JSON.parse(fs.readFileSync(LEDGER, "utf-8"));
let dataJs = fs.readFileSync(DATA, "utf-8");
const metrics = JSON.parse(fs.readFileSync(METRICS, "utf-8"));

// Calorie model (shared with the app) + weight history from both logs.
const calCtx = {}; vm.createContext(calCtx);
vm.runInContext(fs.readFileSync(p("runner/calories.js"), "utf-8"), calCtx);
const weights = [];
try { const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(dataJs, ctx);
  for (const b of ctx.window.GYM_DATA.BODYWEIGHT || []) weights.push({ d: b.datetime.slice(0, 10), kg: b.kg }); } catch {}
try { for (const w of JSON.parse(fs.readFileSync(p("intake/data/metrics/weight.json"), "utf-8")).entries || [])
  if (w.weight_kg && !w.sample) weights.push({ d: w.date, kg: w.weight_kg }); } catch {}
weights.sort((a, b) => a.d.localeCompare(b.d));
function weightOn(date) {           // latest weigh-in on/before the run, else the earliest one
  let kg = weights.length ? weights[0].kg : null;
  for (const w of weights) if (w.d <= date) kg = w.kg;
  return kg;
}

const pace = (m) => { const a = Math.floor(m), s = Math.round((m - a) * 60); return `${a}:${String(s).padStart(2, "0")}`; };
const exerciseName = (r) => r.activity === "walk" ? "Outdoor Walk" : r.distanceKm >= 8 ? "Long Run" : "Outdoor Run";

function valid(r) {
  return r && typeof r.id === "string" && /^run-[\w-]+$/.test(r.id) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r.datetime) &&
    ["run", "walk"].includes(r.activity) && r.distanceKm > 0 && r.distanceKm < 100 && r.durationMin > 0 && r.durationMin < 600;
}

const anchor = "const WORKOUTS = [\n";
if (!dataJs.includes(anchor)) throw new Error("WORKOUTS anchor not found in data.js");

const added = [];
const files = fs.existsSync(RUNS) ? fs.readdirSync(RUNS).filter((f) => f.endsWith(".json")).sort() : [];
for (const f of files) {
  let r;
  try { r = JSON.parse(fs.readFileSync(path.join(RUNS, f), "utf-8")); } catch { console.warn("skip (bad JSON):", f); continue; }
  if (!valid(r)) { console.warn("skip (invalid):", f); continue; }
  if (ledger.ingested.includes(r.id) || dataJs.includes(`runId: "${r.id}"`)) continue;

  const name = exerciseName(r);
  const ex = { name, distanceKm: +r.distanceKm.toFixed(2), durationMin: +r.durationMin.toFixed(2) };
  if (r.elevationGainM > 0) ex.elevationGainM = Math.round(r.elevationGainM);
  const kg = weightOn(r.datetime.slice(0, 10));
  const cal = kg ? calCtx.estimateCalories({ distanceKm: r.distanceKm, durationMin: r.durationMin, elevationGainM: r.elevationGainM, weightKg: kg }) : null;
  if (cal) ex.kcal = cal.kcal;
  const splits = Array.isArray(r.splitsMin) && r.splitsMin.length ? ` · splits ${r.splitsMin.map(pace).join(", ")}` : "";
  // Pace for every 500 m (from app build 15 on): kept in the metrics entry; the full record stays in runner/runs/.
  const segs = Array.isArray(r.segments) ? r.segments.filter((x) => x && x.km > 0 && x.pace > 0 && x.pace < 60 && x.toKm > 0) : [];
  const ivs = r.intervals && Array.isArray(r.intervals.reps) ? r.intervals.reps.filter((x) => x && x.pace > 0 && x.pace < 60) : [];
  const ivNote = ivs.length ? ` · intervals (${String(r.intervals.workout || "").slice(0, 120)}): ${ivs.map((x) => pace(x.pace)).join(", ")}` : "";
  const segNote = segs.length ? ` · per 500 m ${segs.map((x) => pace(x.pace) + (x.km < 0.5 ? ` (last ${x.km} km)` : "")).join(", ")}` : "";
  const note = `${r.activity === "walk" ? "Walk" : "Run"} — ${ex.distanceKm} km @ ${pace(r.avgPaceMinKm)}/km (Omer Runner, auto-logged)${cal ? ` · ~${cal.kcal} kcal (net ${cal.netKcal}; ACSM ${cal.gait}, ${cal.grade}% grade, ${kg} kg)` : ""}${splits}${ivNote}${segNote}`;
  const exStr = "{ " + Object.entries(ex).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ") + " }";
  const block =
    `  // ${r.datetime.slice(0, 10)} — ${name} auto-logged by Omer Runner\n` +
    `  {\n    datetime: "${r.datetime}", runId: "${r.id}", note: ${JSON.stringify(note)},\n` +
    `    exercises: [\n      ${exStr},\n    ],\n  },\n\n`;

  // Insert before the first existing entry that is older (WORKOUTS is newest first).
  // An entry starts at its "  {" line, or at the comment lines directly above it.
  const start = dataJs.indexOf(anchor) + anchor.length;
  const end = dataJs.indexOf("\n];", start);
  const lines = dataJs.slice(start, end).split("\n");
  let off = start, pos = end + 1, cmtStart = null;
  for (const ln of lines) {
    if (/^  \/\//.test(ln)) { if (cmtStart == null) cmtStart = off; }
    else if (/^  \{/.test(ln)) {
      const dm = /datetime: "([^"]+)"/.exec(dataJs.slice(off, off + 300));
      if (dm && dm[1] < r.datetime) { pos = cmtStart ?? off; break; }
      cmtStart = null;
    } else if (ln.trim() === "") cmtStart = null;
    off += ln.length + 1;
  }
  dataJs = dataJs.slice(0, pos) + block + dataJs.slice(pos);

  metrics.entries.push({
    date: r.datetime.slice(0, 10), type: name, duration_min: Math.round(r.durationMin),
    intensity: r.activity === "walk" ? "easy" : "moderate",
    notes: `${ex.distanceKm} km · ${pace(r.avgPaceMinKm)}/km${ex.elevationGainM ? ` · +${ex.elevationGainM} m` : ""}`,
    ...(cal ? { kcal: cal.kcal, net_kcal: cal.netKcal, weight_kg_used: kg } : {}),
    ...(ivs.length ? { intervals: ivs.map((x) => ({ n: +x.n, min: +x.min, km: +x.km, pace_min_km: +x.pace })) } : {}),
    ...(segs.length ? { pace_segments: segs.map((x) => ({ to_km: +x.toKm, km: +x.km, pace_min_km: +x.pace, gain_m: +x.gainM || 0 })) } : {}),
    _source: "omer-runner", run_id: r.id,
  });
  ledger.ingested.push(r.id);
  added.push(`${name} ${ex.distanceKm} km (${r.datetime})`);
}

if (!added.length) { console.log("No new runner sessions."); process.exit(0); }
metrics.entries.sort((a, b) => a.date.localeCompare(b.date));
fs.writeFileSync(DATA, dataJs);
fs.writeFileSync(METRICS, JSON.stringify(metrics, null, 2) + "\n");
fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + "\n");
console.log("Ingested:\n  " + added.join("\n  "));
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `summary=${added.join("; ")}\n`);
