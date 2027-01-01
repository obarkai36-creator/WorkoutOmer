/* =============================================================================
 * engine.js — the "personal trainer" brain.
 * -----------------------------------------------------------------------------
 * Pure functions. Reads window.GYM_DATA (from data.js) and produces everything
 * the dashboard renders. Two data sources:
 *   - SNAPSHOT : latest-vs-best per exercise  -> Workload Progress, balance
 *   - WORKOUTS : dated sessions               -> fatigue, recovery, timing, ACWR
 * ========================================================================== */

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

const READY_THRESHOLD = 30;             // % below which a muscle is "ready"
const UNDERRECOVERED_THRESHOLD = 60;    // training above this % = too soon
const MIN_SESSIONS_FOR_ACWR = 6;        // need this many in 28d for a reliable ratio

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round = (v, d = 0) => { const p = 10 ** d; return Math.round(v * p) / p; };
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

function rpeFromHr(avgHr, age = 30) {
  const maxHr = 220 - age;
  const frac = clamp(avgHr / maxHr, 0.4, 1);
  return clamp(round((frac - 0.4) / 0.6 * 10, 1), 1, 10);
}
function est1RM(weight, reps) {
  if (weight <= 0 || reps <= 0) return 0;
  return weight * (1 + reps / 30);
}

/* Volume / 1RM for a SNAPSHOT record: {sets,reps,weight} | {scheme:[...]} | iso */
function recStats(rec, iso) {
  if (!rec) return { volume: 0, top1RM: 0, topWeight: 0 };
  const parts = rec.scheme ? rec.scheme : [rec];
  let volume = 0, top1RM = 0, topWeight = 0;
  for (const p of parts) {
    const setsN = p.sets || 1;
    const w = p.weight || 0;
    if (iso || p.seconds) {
      volume += setsN * (p.seconds || 0) * w;   // load·seconds
    } else {
      volume += setsN * (p.reps || 0) * w;      // volume load
      const orm = est1RM(w, p.reps || 0);
      if (orm > top1RM) top1RM = orm;
    }
    if (w > topWeight) topWeight = w;
  }
  return { volume, top1RM, topWeight };
}

/* ---- normalize dated WORKOUTS --------------------------------------------- */
function computeSessionExercise(ex, lib, athlete) {
  const def = lib[ex.name];
  if (!def) { console.warn(`Unknown exercise "${ex.name}"`); return { load: 0, top1RM: 0, muscles: {}, kind: "strength" }; }

  let load = 0, top1RM = 0, topWeight = 0;
  if (def.kind === "aerobic") {
    const rpe = ex.rpe != null ? ex.rpe : (ex.avgHr ? rpeFromHr(ex.avgHr) : 6);
    load = (ex.durationMin || 0) * rpe * 1.5;
  } else {
    const base = def.bodyweight ? (athlete.bodyweightKg || 75) : 0;
    for (const s of ex.sets || []) {
      const w = (s.weight != null ? s.weight : 0) + base + (s.added || 0);
      if (def.iso || s.seconds) { load += w * (s.seconds || 0); }
      else {
        load += w * (s.reps || 0);
        const orm = est1RM(w, s.reps || 0);
        if (orm > top1RM) top1RM = orm;
      }
      if (w > topWeight) topWeight = w;
    }
  }
  const muscles = {};
  for (const [m, share] of Object.entries(def.muscles)) muscles[m] = load * share;
  return { load, top1RM, topWeight, muscles, kind: def.kind };
}

function normalize(data) {
  const { ATHLETE, EXERCISE_LIBRARY } = data;
  const workouts = data.WORKOUTS.map((w) => {
    const t = new Date(w.datetime).getTime();
    const exercises = (w.exercises || []).map((ex) => ({ ...ex, ...computeSessionExercise(ex, EXERCISE_LIBRARY, ATHLETE) }));
    const muscleLoad = {};
    for (const ex of exercises)
      for (const [m, v] of Object.entries(ex.muscles)) muscleLoad[m] = (muscleLoad[m] || 0) + v;
    return { ...w, t, exercises, muscleLoad, isAerobic: exercises.some((e) => e.kind === "aerobic") };
  });
  workouts.sort((a, b) => b.t - a.t);
  return workouts;
}

/* Estimate a representative "hard session" load per muscle from the snapshot:
 * the sum of the muscle's three biggest movements. Used so that incidental
 * (secondary) work reads as proportionally less fatiguing than a focused day. */
function snapshotReference(data) {
  const perMuscle = {};
  for (const ex of data.SNAPSHOT) {
    const lib = data.EXERCISE_LIBRARY[ex.name];
    if (!lib) continue;
    const { volume } = recStats(ex.latest, ex.iso);
    for (const [m, share] of Object.entries(lib.muscles)) (perMuscle[m] = perMuscle[m] || []).push(volume * share);
  }
  const ref = {};
  for (const [m, arr] of Object.entries(perMuscle)) { arr.sort((a, b) => b - a); ref[m] = sum(arr.slice(0, 3)); }
  return ref;
}

/* Per-muscle reference = max(heaviest logged session, representative snapshot session). */
function referenceLoads(workouts, muscles, snapRef) {
  const ref = {};
  for (const m of Object.keys(muscles)) ref[m] = 0;
  for (const w of workouts)
    for (const [m, v] of Object.entries(w.muscleLoad)) if (v > (ref[m] || 0)) ref[m] = v;
  for (const m of Object.keys(ref)) ref[m] = Math.max(ref[m], snapRef[m] || 0, 1);
  return ref;
}

/* ---- fatigue (exponential recovery; recoveryHours = time to reach ready) --
 * Everything is in % of a hard session for that muscle:
 *  - lifting: kg-volume / the muscle's reference session;
 *  - cardio and sport: library `impact` (% per hour at RPE 6), never volume;
 *  - SORENESS reports replace the modelled value at the time of the report. */
const TAU_FACTOR = Math.log(100 / READY_THRESHOLD);
const NOVEL_DAYS = 21, NOVEL_BOOST = 1.25, NOVEL_RECOVERY = 1.5;
function fatigueDoses(workouts, lib, muscles, ref) {
  const family = (w) => new Set(w.exercises.map((e) => lib[e.name] && lib[e.name].family).filter(Boolean));
  const strainOf = (w) => w.exercises.reduce((o, e) => {
    for (const [m, share] of Object.entries((lib[e.name] && lib[e.name].strain) || {})) o[m] = (o[m] || 0) + e.load * share;
    return o;
  }, {});
  const strains = workouts.map(strainOf), strainRef = {};
  for (const s of strains) for (const [m, v] of Object.entries(s)) strainRef[m] = Math.max(strainRef[m] || 1, v);
  const doses = [];   // { m, t, pct, slow }
  workouts.forEach((w, i) => {
    for (const ex of w.exercises) {
      const def = lib[ex.name];
      if (!def) continue;
      if (def.kind === "aerobic") {
        const rpe = ex.rpe != null ? ex.rpe : (ex.avgHr ? rpeFromHr(ex.avgHr) : 6);
        const novel = !!def.family && !workouts.some((o) => o.t < w.t && w.t - o.t <= NOVEL_DAYS * DAY && family(o).has(def.family));
        for (const [m, rate] of Object.entries(def.impact || {}))
          doses.push({ m, t: w.t, pct: rate * ((ex.durationMin || 0) / 60) * (rpe / 6) * (novel ? NOVEL_BOOST : 1), slow: novel ? NOVEL_RECOVERY : 1 });
        if (ex.muscles.cardio) doses.push({ m: "cardio", t: w.t, pct: (ex.muscles.cardio / ref.cardio) * 100, slow: 1 });
      } else {
        for (const [m, v] of Object.entries(ex.muscles)) doses.push({ m, t: w.t, pct: (v / ref[m]) * 100, slow: 1 });
      }
    }
    for (const [m, v] of Object.entries(strains[i])) doses.push({ m, t: w.t, pct: (v / strainRef[m]) * 100, slow: 1 });
  });
  return doses.filter((d) => muscles[d.m] && d.pct > 0);
}
function muscleFatigue(workouts, muscles, ref, now, lib, soreness) {
  const all = fatigueDoses(workouts, lib, muscles, ref);
  const result = {};
  for (const m of Object.keys(muscles)) {
    const tau = muscles[m].recoveryHours / TAU_FACTOR;
    // Newest report for this muscle (future ones are ignored when replaying a past day;
    // 3 h of slack covers local clock times read on a UTC machine).
    const rep = (soreness || []).filter((r) => r.muscles[m] != null).map((r) => ({ t: new Date(r.at).getTime(), pct: r.muscles[m] }))
      .filter((r) => r.t <= now + 3 * HOUR).sort((a, b) => b.t - a.t)[0];
    const doses = all.filter((d) => d.m === m && (!rep || d.t > rep.t));
    if (rep) doses.push({ t: rep.t, pct: rep.pct, slow: 1 });
    // Sessions logged with a clock time slightly ahead of `now` count at full
    // freshness (hours clamped to 0) instead of being skipped.
    const at = (when) => sum(doses.map((d) => d.pct * Math.exp(-Math.max(0, (when - d.t) / HOUR) / (tau * d.slow))));
    const pct = clamp(at(now), 0, 100);
    let readyInH = 0;
    if (pct > READY_THRESHOLD) {
      let lo = 0, hi = 24 * 21;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (at(now + mid * HOUR) > READY_THRESHOLD) lo = mid; else hi = mid; }
      readyInH = hi;
    }
    result[m] = { key: m, label: muscles[m].label, section: muscles[m].section, pct: round(pct), readyInHours: round(readyInH, 1), ready: pct <= READY_THRESHOLD, reported: !!rep && now - rep.t < 4 * DAY };
  }
  return result;
}

function sectionFatigue(fatigue, order) {
  const groups = {};
  for (const f of Object.values(fatigue)) (groups[f.section] = groups[f.section] || []).push(f);
  const out = {};
  for (const [section, items] of Object.entries(groups)) {
    out[section] = {
      section,
      // The most fatigued muscle, not the average: an average hid one very sore muscle.
      pct: Math.max(...items.map((i) => i.pct)),
      readyInHours: round(Math.max(...items.map((i) => i.readyInHours)), 1),
      muscles: items.sort((a, b) => b.pct - a.pct),
    };
  }
  // Return in display order.
  const ordered = {};
  for (const s of order) if (out[s]) ordered[s] = out[s];
  for (const s of Object.keys(out)) if (!ordered[s]) ordered[s] = out[s];
  return ordered;
}

/* ---- workload progress from SNAPSHOT (grouped by section) ----------------- */
function snapshotProgress(data, workouts) {
  const todayNames = new Set((workouts[0]?.exercises || []).map((e) => e.name));
  const groups = {};
  for (const ex of data.SNAPSHOT) {
    const L = recStats(ex.latest, ex.iso);
    const B = recStats(ex.best, ex.iso);
    const muscles = Object.keys(data.EXERCISE_LIBRARY[ex.name]?.muscles || {});
    // Strength metric: estimated 1RM for rep-based lifts (accounts for weight AND
    // reps, so a heavier set at fewer reps can still be a PR). Timed/iso holds
    // have no 1RM, so fall back to load (weight x seconds).
    const useRM = !ex.iso && (L.top1RM > 0 || B.top1RM > 0);
    const Lm = useRM ? L.top1RM : L.volume;
    const Bm = useRM ? B.top1RM : B.volume;
    const peak = Math.max(Lm, Bm);
    const pct = peak > 0 ? round((Lm / peak) * 100) : 100;
    const item = {
      name: ex.name, section: ex.section, iso: !!ex.iso, muscles,
      latestText: ex.latest?.text || "", bestText: ex.best?.text || "",
      latestVol: round(L.volume), bestVol: round(B.volume), pct,
      latest1RM: round(L.top1RM, 1), best1RM: round(B.top1RM, 1),
      metric: useRM ? "1RM" : "load",
      isPR: Lm >= Bm, belowPR: pct < 99,
      gap: round(Math.max(0, Bm - Lm)),
      inToday: todayNames.has(ex.name),
    };
    (groups[ex.section] = groups[ex.section] || []).push(item);
  }
  // Order by SECTION_ORDER.
  const ordered = {};
  for (const s of data.SECTION_ORDER) if (groups[s]) ordered[s] = groups[s];
  return ordered;
}

/* ---- balance from SNAPSHOT (whole program) -------------------------------- */
function balance(data) {
  const muscles = data.MUSCLES;
  let push = 0, pull = 0, quad = 0, ham = 0, core = 0;
  const bySection = {};
  for (const ex of data.SNAPSHOT) {
    const lib = data.EXERCISE_LIBRARY[ex.name];
    if (!lib) continue;
    const { volume } = recStats(ex.latest, ex.iso);
    for (const [m, share] of Object.entries(lib.muscles)) {
      const v = volume * share;
      const sec = muscles[m].section;
      bySection[sec] = (bySection[sec] || 0) + v;
      if (muscles[m].role === "push") push += v;
      if (muscles[m].role === "pull") pull += v;
      if (m === "quads") quad += v;
      if (m === "hamstrings") ham += v;
      if (m === "core") core += v;
    }
  }
  return {
    bySection,
    pushPull: pull > 0 ? round(push / pull, 2) : null,
    quadHam: ham > 0 ? round(quad / ham, 2) : null,
    hasCore: core > 0,
  };
}

/* ---- weekly load + ACWR (guarded for sparse data) -------------------------
 * ACWR is a coupled EWMA of daily training stress (Williams et al. 2016 /
 * Murray et al. 2017's "EWMA-ACWR" method: lambda = 2/(N+1) applied once per
 * calendar day to that day's total session stress, 0 on rest days) — not a
 * 7-day/28-day box-sum ratio. The box-sum version only changes value when a
 * workout's timestamp crosses the 7-day or 28-day window edge, so on a quiet
 * rest day where nothing crosses either edge the ratio is bit-for-bit frozen
 * — it reads as "the score didn't update" even though nothing is wrong. The
 * EWMA version recomputes both averages fresh every calendar day, so the
 * ratio drifts a little daily even without a new session (chronic decays
 * slower than acute, so real rest days correctly nudge it down). Same
 * 0.8/1.3/1.5 injury-risk zone bands apply — they're the bands the sports-
 * science literature uses for the EWMA method too, not carried over blindly. */
function sessionStress(w, ref) {
  return sum(Object.entries(w.muscleLoad).map(([m, v]) => (v / ref[m]) * 100));
}
const LAMBDA_ACUTE = 2 / (7 + 1);      // 7-day EWMA span
const LAMBDA_CHRONIC = 2 / (28 + 1);   // 28-day EWMA span
const EWMA_LOOKBACK_DAYS = 84;         // lead-in so the running average isn't cold-starting at 0

/* Coupled EWMA acute/chronic load as of `asOf` — walks day-by-day from
 * `asOf - EWMA_LOOKBACK_DAYS` so both averages have settled past their
 * startup transient by the time they reach the date being asked about. */
function ewmaAcwrAt(workouts, ref, asOf) {
  const endDay = Math.floor(asOf / DAY);
  const startDay = endDay - EWMA_LOOKBACK_DAYS;
  const byDay = new Map();
  for (const w of workouts) {
    const d = Math.floor(w.t / DAY);
    if (d < startDay || d > endDay) continue;
    byDay.set(d, (byDay.get(d) || 0) + sessionStress(w, ref));
  }
  let acute = 0, chronic = 0;
  for (let d = startDay; d <= endDay; d++) {
    const load = byDay.get(d) || 0;
    acute = load * LAMBDA_ACUTE + acute * (1 - LAMBDA_ACUTE);
    chronic = load * LAMBDA_CHRONIC + chronic * (1 - LAMBDA_CHRONIC);
  }
  return { acute, chronic };
}
function loadTrends(workouts, ref, now) {
  const weeks = [];
  for (let i = 5; i >= 0; i--) {
    const end = now - i * 7 * DAY, start = end - 7 * DAY;
    const inWeek = workouts.filter((w) => w.t > start && w.t <= end);
    // ACWR as it stood at the end of this week — same EWMA formula as the
    // live number below, just replayed at each past week's end date, so the
    // trend shows how the ratio actually got here rather than a single point.
    const last28AtEnd = workouts.filter((w) => end - w.t > 0 && end - w.t <= 28 * DAY);
    const { acute: acuteAtEnd, chronic: chronicAtEnd } = ewmaAcwrAt(workouts, ref, end);
    const acwrAtEnd = (last28AtEnd.length >= MIN_SESSIONS_FOR_ACWR && chronicAtEnd > 0) ? round(acuteAtEnd / chronicAtEnd, 2) : null;
    weeks.push({ label: i === 0 ? "This wk" : `-${i}w`, stress: round(sum(inWeek.map((w) => sessionStress(w, ref)))), sessions: inWeek.length, acwr: acwrAtEnd });
  }
  const last28 = workouts.filter((w) => now - w.t <= 28 * DAY);
  const { acute, chronic } = ewmaAcwrAt(workouts, ref, now);

  let acwr = null, acwrZone = "insufficient";
  if (last28.length >= MIN_SESSIONS_FOR_ACWR && chronic > 0) {
    acwr = round(acute / chronic, 2);
    acwrZone = acwr > 1.5 ? "danger" : acwr > 1.3 ? "caution" : acwr < 0.8 ? "detraining" : "ok";
  }
  return { weeks, acute: round(acute, 2), chronic: round(chronic, 2), acwr, acwrZone, sessions28: last28.length };
}

/* ---- next-session lift target ---------------------------------------------
 * Turns "your best" into an actual next-session target using double
 * progression: add reps each session until a rep ceiling, then step the
 * weight up and drop back to a restart rep count. If the latest session came
 * in below best (a bad day, travel gym, fatigue), the target is to rebuild to
 * best first rather than pushing past it blindly. */
const REP_CEILING = 12, REP_RESTART = 8;
function weightIncrement(w) {
  if (w >= 100) return 5;
  if (w >= 40) return 2.5;
  if (w >= 15) return 2;
  return 1;
}
// Concrete next-session prescription in the user's own logging style
// ("72.5kg*4*7", "24kg each*4*12", "BW*2*25s") so the site's Copy button can
// paste it straight back into the logging chat.
function planLoad(best) {
  return String(best.text || "").split(" × ")[0].replace(/\s*\(.*$/, "").trim() || (best.weight ? best.weight + "kg" : "BW");
}
function withPlan(t, best, iso, bar) {
  if (!t) return t;
  const lbl = planLoad(best);
  if (iso) {
    const secs = best.scheme ? best.scheme.map((p) => p.seconds || 0) : null;
    const bump = t.status === "progress" ? 5 : 0;
    t.plan = secs ? `${/\d+s/.test(lbl) ? "BW" : lbl}*${secs.map((x) => x + bump + "s").join("+")}` : `${lbl}*${best.sets}*${(best.seconds || 0) + bump}s`;
  } else if (bar) {
    // Barbell lifts: prescribe plates per side (total = 2×side + bar).
    const side = Math.max(0, ((best.weight || 0) - bar) / 2);
    const weightStep = t.status === "progress" && /kg/.test(t.text) && !/rep/.test(t.text);
    const ns = weightStep ? side + (side >= 20 ? 2.5 : 1.25) : side;
    const reps = weightStep ? REP_RESTART : (best.reps || 0) + (t.status === "progress" ? 1 : 0);
    t.plan = `${ns}kg each side*${best.sets}*${reps}`;
    if (weightStep) t.text = `+${ns - side}kg each side (reset to ${best.sets}×${REP_RESTART})`;
  } else if (t.status === "progress" && /^\+\d/.test(t.text) && /kg/.test(t.text) && !/rep/.test(t.text)) {
    const w = best.weight || 0;
    const each = /each/.test(lbl);
    const per = each ? w / 2 : w;
    const nw = per + weightIncrement(per);
    const load = /^BW/.test(lbl) ? lbl : each ? `${nw}kg each` : `${nw}kg`;
    t.plan = `${load}*${best.sets}*${REP_RESTART}`;
  } else {
    t.plan = `${lbl}*${best.sets}*${(best.reps || 0) + (t.status === "progress" ? 1 : 0)}`;
  }
  return t;
}
function nextLiftTarget(e, holdLoad) {
  // SNAPSHOT `stayAtWeight: "<reason>"`: the user asked to stay at the latest
  // weight (e.g. form rebuild) — repeat it instead of rebuilding to best.
  if (e.stayAtWeight && e.latest) {
    const what = `${planLoad(e.latest)} × ${e.latest.sets}×${e.latest.reps}`;
    return withPlan({ status: "hold", text: `Stay at ${what} (form)`, note: `Staying at this weight — ${e.stayAtWeight}. Best is ${e.best?.text || "n/a"}.` }, e.latest, e.iso, e.bar);
  }
  const t = nextLiftTargetBase(e, holdLoad);
  return e.best ? withPlan(t, e.best, e.iso, e.bar) : t;
}
function nextLiftTargetBase(e, holdLoad) {
  const best = e.best, latest = e.latest;
  if (!best) return null;
  const bestStats = recStats(best, e.iso);
  const latestStats = recStats(latest, e.iso);
  const atBest = e.iso
    ? latestStats.volume >= bestStats.volume * 0.999
    : latestStats.top1RM >= bestStats.top1RM * 0.999;

  if (!atBest) {
    return { status: "rebuild", text: `Rebuild to best (${best.text})`, note: `Last session came in under your best (${best.text}) — rebuild to that before pushing further.` };
  }
  if (holdLoad) {
    return { status: "hold", text: `Hold at best (${best.text})`, note: `Load ratio is elevated — repeat your best (${best.text}) rather than pushing for a PR this session.` };
  }
  if (e.iso) {
    // best can be a flat {sets, seconds} (uniform sets) or a {scheme: [...]}
    // record for mixed-duration holds (e.g. "35s + 30s + 25s") — the two
    // shapes need different "+5s" phrasing since scheme has no single
    // .sets/.seconds to read.
    if (best.scheme) {
      const aimText = best.scheme.map((p) => `${(p.seconds || 0) + 5}s`).join(" + ");
      return { status: "progress", text: `+5s each (aim ${aimText})`, note: `Add 5s to each set from your best (${best.text}) — aim for ${aimText}.` };
    }
    const seconds = (best.seconds || 0) + 5;
    return { status: "progress", text: `+5s (aim ${best.sets}×${seconds}s)`, note: `Add 5s per set from your best (${best.text}) — aim for ${best.sets}×${seconds}s.` };
  }
  if ((best.reps || 0) < REP_CEILING) {
    const reps = best.reps + 1;
    return { status: "progress", text: `+1 rep (aim ${best.sets}×${reps})`, note: `Add 1 rep per set at the same weight — aim for ${best.sets}×${reps} from ${best.text}.` };
  }
  const inc = weightIncrement(best.weight || 0);
  return { status: "progress", text: `+${inc}kg (reset to ${best.sets}×${REP_RESTART})`, note: `You're at ${best.reps} reps on ${best.text} — step the weight up ~${inc}kg and reset to ${best.sets}×${REP_RESTART}.` };
}

/* Exercises to leave out of the Next Session suggestion list specifically
 * (SNAPSHOT/Workload Progress/balance still track them in full) — either
 * superseded by another exercise or deliberately deduped so only one variant
 * of a redundant pair gets suggested. */
const SUGGESTION_EXCLUDE = new Set([
  "Leg Extensions",              // machine maxed out; superseded by Single-Leg Extensions
  "Standing Calf Raises (Frame)", // keep only Calf Raises Machine in suggestions
]);

const EXTREME_ACWR = 2.0; // well past the danger-zone floor (>1.5) — high enough to justify a deload even right after another one

/* ---- deload check ----------------------------------------------------------
 * Whether the next session should be a light, full-body deload rather than
 * the normal per-section progression pick. Primary driver is training load
 * from the logged entries (ACWR danger zone); short-sleep and a notable
 * bodyweight drop are lifestyle-fatigue signals that strengthen the call but
 * aren't required on their own — they're reported either way so the reasoning
 * is visible, not just the verdict. Deloads are never recommended back-to-back
 * (the whole point is one lighter session to bring load back down) unless the
 * ratio is still extreme afterward. */
function deloadCheck(trends, sleep, bw, lastWasDeload) {
  const reasons = [];
  const loadSpike = !!(trends && trends.acwrZone === "danger");
  const extreme = !!(trends && trends.acwr != null && trends.acwr >= EXTREME_ACWR);
  const blockedByRecentDeload = loadSpike && lastWasDeload && !extreme;

  if (loadSpike && !blockedByRecentDeload) reasons.push(`Load ratio (ACWR) ${trends.acwr} is in the danger zone (>1.5) from your recent logged sessions.`);
  if (extreme && lastWasDeload) reasons.push(`Load ratio (ACWR) ${trends.acwr} is still extremely high (≥${EXTREME_ACWR}) even after your last session was a deload — another one is warranted despite training back-to-back.`);

  const shortSleep = !!(sleep && sleep.any && sleep.avg7 != null && sleep.avg7 < 7);
  if (shortSleep) reasons.push(`7-day average sleep is only ${sleep.avg7}h — under-recovered going into training.`);

  const bwDrop = !!(bw && bw.any && bw.delta != null && bw.delta <= -0.5);
  if (bwDrop) reasons.push(`Bodyweight dropped ${Math.abs(bw.delta)}kg since your last weigh-in — another sign of accumulated fatigue/under-recovery.`);

  return { recommend: loadSpike && !blockedByRecentDeload, reasons };
}

/* Pick each section's highest-1RM non-iso lift as the one compound exercise
 * to include in a deload session (skips bodyweight iso holds, which don't
 * have a top1RM and would otherwise never win). */
function primaryLiftForSection(data, section) {
  let top = null, topRM = -1;
  for (const e of data.SNAPSHOT) {
    if (e.section !== section || e.iso) continue;
    const B = recStats(e.best, false);
    if (B.top1RM > topRM) { topRM = B.top1RM; top = e; }
  }
  return top;
}

function deloadRound(w) {
  return Math.round(w / 2.5) * 2.5;
}

function deloadTarget(e) {
  const best = e.best;
  if (!best) return null;
  const weight = deloadRound((best.weight || 0) * 0.87);
  const reps = Math.max(5, (best.reps || 8) - 2);
  return {
    status: "deload",
    text: `${weight}kg × ${best.sets}×${reps} (deload)`,
    note: `~13% lighter than your best (${best.text}), reps capped well short of failure — recovery session, no PR attempt.`,
  };
}

/* ---- next recommended session --------------------------------------------- */
function recommendSession(data, workouts, sectionFat, now, bal, trends, sleep, bw) {
  const lastWasDeload = !!(workouts[0] && /deload/i.test(workouts[0].note || ""));
  const deload = deloadCheck(trends, sleep, bw, lastWasDeload);
  if (deload.recommend) {
    const sections = ["Chest", "Back", "Shoulders", "Legs", "Arms"];
    const suggestedExercises = sections
      .map((s) => primaryLiftForSection(data, s))
      .filter(Boolean)
      .map((e) => {
        const B = recStats(e.best, false);
        return { name: e.name, best: e.best?.text || "", best1RM: round(B.top1RM, 1), iso: false, target: deloadTarget(e) };
      });
    const aerobicLast7 = workouts.filter((w) => now - w.t <= 7 * DAY && w.isAerobic).length;
    const lastAerobicDeload = workouts.find((w) => w.isAerobic);
    return {
      section: "Full Body",
      deload: true,
      deloadReasons: deload.reasons,
      fatigue: null,
      restHours: 0,
      readyNow: true,
      readyAt: new Date(now),
      neverLogged: false,
      daysSince: null,
      suggestedExercises,
      guidance: deload.reasons,
      ranked: [],
      aerobicLast7, aerobicTarget: data.ATHLETE.weeklyTarget.aerobicSessions,
      daysSinceAerobic: lastAerobicDeload ? round((now - lastAerobicDeload.t) / DAY, 1) : null,
    };
  }

  if (data.PROGRAM) return programRecommendation(data, workouts, sectionFat, now, bal, trends);

  const muscles = data.MUSCLES;
  // Trainable sections = those with at least one strength exercise in the snapshot.
  // Core isn't suggested as a standalone session — it still fully tracks
  // fatigue/workload/balance and any Core exercises logged as part of a real
  // workout still count normally; it just never wins the top-level pick.
  const trainable = [...new Set(data.SNAPSHOT.map((e) => e.section))]
    .filter((s) => sectionFat[s] && s !== "Cardio" && s !== "Core");

  if (!trainable.length) return null;

  // When was each section last actually trained? Classified by the strength
  // exercises performed (each exercise's SNAPSHOT section, else the section of
  // its highest-credit muscle), not by share of muscle load: a load-share cut
  // missed combined days (Chest sat at 34-40% on "Chest + Arms" sessions and
  // never registered) while aerobic sessions credit ~30% to Legs, so no single
  // load threshold works. A section counts if it got 2+ exercises, or at least
  // 40% of that session's strength exercises — one accessory doesn't count.
  const snapSection = Object.fromEntries(data.SNAPSHOT.map((e) => [e.name, e.section]));
  const exSection = (name) => {
    if (snapSection[name]) return snapSection[name];
    const def = data.EXERCISE_LIBRARY[name];
    if (!def) return null;
    const top = Object.entries(def.muscles).sort((a, b) => b[1] - a[1])[0];
    return top && muscles[top[0]] ? muscles[top[0]].section : null;
  };
  const lastTrained = {};
  for (const w of workouts) {
    const counts = {};
    let strengthCount = 0;
    for (const ex of w.exercises) {
      if (ex.kind !== "strength") continue;
      const s = exSection(ex.name);
      if (!s) continue;
      counts[s] = (counts[s] || 0) + 1;
      strengthCount++;
    }
    for (const s of trainable) {
      if (lastTrained[s] != null || !counts[s]) continue;
      if (counts[s] >= 2 || counts[s] / strengthCount >= 0.4) lastTrained[s] = w.t;
    }
  }

  // Sensible tie-break priority when several sections are comparably recovered —
  // nudged by the program-wide push/pull balance so a corrective section wins
  // instead of the fixed default order. Physiological readiness always outranks
  // this: balance never pulls in a section that's meaningfully less recovered
  // than the alternatives — it only decides among sections within
  // READY_TOLERANCE_HOURS of each other. That window used to be exact-equality
  // only, which almost never fired (readyInHours is a float that's rarely
  // identical across sections), so the push/pull alert kept re-appearing
  // without ever actually changing what got recommended. A first widening to
  // 24h overshot badly, though: it let a section still 20+ hours from ready
  // (e.g. trained yesterday, still fatigued) outrank one already at 0h/fully
  // recovered, since both fell inside the same 24h band — exactly the
  // "meaningfully less recovered" case this is supposed to never do. 6h (vs
  // 36-72h section recovery windows) still lets the correction win between
  // options that are genuinely close to ready, without overriding a fully
  // recovered section in favor of one that plainly isn't.
  const READY_TOLERANCE_HOURS = 6;
  // Base priority is neutral (0) for every section — when readiness is tied,
  // the section that's gone longest without training should win the tie, not
  // a fixed rotation order. The old fixed table (Legs:0, Back:1, Shoulders:2,
  // Chest:3, Arms:4) put daysSince behind it as only a tertiary tiebreak, so
  // a section pinned at the front (Legs) could beat one untrained for over a
  // week (Shoulders) whenever both simply happened to be fully recovered —
  // exactly the "meaningfully less recovered" case this logic is supposed to
  // never do, just expressed through the tiebreak order instead of the
  // readiness window. Push/pull correction still gets a real, deliberate
  // nudge when the program is meaningfully imbalanced, since that's an
  // intentional signal rather than an arbitrary default.
  const priority = { Legs: 0, Back: 0, Shoulders: 0, Chest: 0, Arms: 0 };
  if (bal && bal.pushPull != null) {
    if (bal.pushPull > 1.3) { priority.Back = -1; priority.Chest = 1; }
    else if (bal.pushPull < 0.7) { priority.Chest = -1; priority.Back = 1; }
  }
  const ranked = trainable
    .map((s) => ({
      section: s,
      fatigue: sectionFat[s].pct,
      readyInHours: sectionFat[s].readyInHours,
      daysSince: lastTrained[s] != null ? round((now - lastTrained[s]) / DAY, 1) : null,
    }))
    .sort((a, b) => {
      if (Math.abs(a.readyInHours - b.readyInHours) > READY_TOLERANCE_HOURS) {
        return a.readyInHours - b.readyInHours;
      }
      return (
        (priority[a.section] ?? 9) - (priority[b.section] ?? 9) ||
        (b.daysSince == null ? 99 : b.daysSince) - (a.daysSince == null ? 99 : a.daysSince) ||
        a.fatigue - b.fatigue
      );
    });

  const pick = ranked[0];
  const restHours = pick.readyInHours;

  // Exercises for the picked section. "best" is kept as a reference point;
  // "target" is the actual next-session ask, computed from latest-vs-best via
  // double progression (see nextLiftTarget) — ordered and annotated below to
  // reflect what actually keeps the program balanced this session.
  // Danger-zone ACWR is the same signal that puts "no PR attempts" in the
  // guidance text below — the per-exercise targets need to agree with that,
  // not keep suggesting weight/rep PRs while the copy says to hold flat.
  const holdLoad = !!(trends && trends.acwrZone === "danger");
  let suggestedExercises = data.SNAPSHOT
    .filter((e) => e.section === pick.section && !SUGGESTION_EXCLUDE.has(e.name))
    .map((e) => {
      const B = recStats(e.best, e.iso);
      const lib = data.EXERCISE_LIBRARY[e.name];
      const target = nextLiftTarget(e, holdLoad);
      return { name: e.name, best: e.best?.text || "", best1RM: round(B.top1RM, 1), iso: !!e.iso, target, lib };
    });

  // An exercise can be added to EXERCISE_LIBRARY (catalog-ready, muscle
  // credits assigned) before it's ever actually been performed — it has no
  // SNAPSHOT row yet (no real latest/best data exists), so the filter above
  // alone would silently omit it from the rotation until someone happens to
  // log a session with it. Surface it here too, as an explicit "not yet
  // attempted" placeholder, so a newly-catalogued exercise is visible and
  // pickable the same week it's added, not just after the fact. Section is
  // inferred from whichever muscle it credits most, since EXERCISE_LIBRARY
  // entries (unlike SNAPSHOT rows) don't carry an explicit section field.
  const snapshotNames = new Set(data.SNAPSHOT.map((e) => e.name));
  for (const [name, lib] of Object.entries(data.EXERCISE_LIBRARY)) {
    if (lib.kind !== "strength" || snapshotNames.has(name) || SUGGESTION_EXCLUDE.has(name)) continue;
    const topMuscle = Object.entries(lib.muscles).sort((a, b) => b[1] - a[1])[0];
    if (!topMuscle || muscles[topMuscle[0]].section !== pick.section) continue;
    suggestedExercises.push({
      name, best: "", best1RM: 0, iso: !!lib.iso, lib,
      target: { status: "new", text: "Not yet attempted", note: "No logged sessions yet — pick a comfortable starting weight/reps and it'll get its own target from there." },
      isNew: true,
    });
  }

  const guidance = [];
  // "preferred" flags the exercises that actively correct whatever imbalance
  // is driving the guidance text — the sort order alone isn't visible once
  // the site just renders a table, so this gives the UI something explicit
  // to badge rather than making the user infer it from row order.
  if (pick.section === "Legs" && bal && bal.quadHam != null && bal.quadHam > 2.5) {
    const hamBias = (e) => (e.lib?.muscles?.hamstrings || 0) - (e.lib?.muscles?.quads || 0);
    suggestedExercises.sort((a, b) => hamBias(b) - hamBias(a));
    suggestedExercises.forEach((e) => { if (hamBias(e) > 0) e.preferred = true; });
    guidance.push(`Quads are outpacing hamstrings ${bal.quadHam}× across the program — lead with RDLs / leg curls / glute-hamstring work today rather than quad-dominant lifts.`);
  } else if (pick.section === "Arms" && bal && bal.pushPull != null) {
    const armBias = (e) => (e.lib?.muscles?.biceps || 0) - (e.lib?.muscles?.triceps || 0);
    if (bal.pushPull > 1.3) {
      suggestedExercises.sort((a, b) => armBias(b) - armBias(a));
      suggestedExercises.forEach((e) => { if (armBias(e) > 0) e.preferred = true; });
      guidance.push(`Push is ahead of pull ${bal.pushPull}× program-wide — favor biceps/curl work over triceps today.`);
    } else if (bal.pushPull < 0.7) {
      suggestedExercises.sort((a, b) => armBias(a) - armBias(b));
      suggestedExercises.forEach((e) => { if (armBias(e) < 0) e.preferred = true; });
      guidance.push(`Pull is ahead of push ${round(1 / bal.pushPull, 2)}× program-wide — favor triceps/press work over curls today.`);
    }
  } else if (pick.section === "Shoulders" && bal && bal.pushPull != null) {
    // Shoulders itself carries no push/pull role — only each exercise's
    // secondary muscle (back=pull vs triceps=push) moves the ratio.
    const shoulderBias = (e) => (e.lib?.muscles?.back || 0) - (e.lib?.muscles?.triceps || 0);
    if (bal.pushPull > 1.3) {
      suggestedExercises.sort((a, b) => shoulderBias(b) - shoulderBias(a));
      suggestedExercises.forEach((e) => { if (shoulderBias(e) > 0) e.preferred = true; });
      guidance.push(`Push is ahead of pull ${bal.pushPull}× program-wide — favor Rear Delt Machine / Shoulder Shrugs over the shoulder presses today.`);
    } else if (bal.pushPull < 0.7) {
      suggestedExercises.sort((a, b) => shoulderBias(a) - shoulderBias(b));
      suggestedExercises.forEach((e) => { if (shoulderBias(e) < 0) e.preferred = true; });
      guidance.push(`Pull is ahead of push ${round(1 / bal.pushPull, 2)}× program-wide — favor the shoulder presses over Rear Delt Machine / Shrugs today.`);
    }
  } else if (pick.section === "Back" && bal && bal.pushPull != null && bal.pushPull > 1.3) {
    // Back is pull-only, but not evenly — rows with a biceps secondary
    // correct harder than Pullover (diluted by a chest secondary) or Dead
    // Hang (weak 0.3 back share, forearms-dominant).
    const backBias = (e) => (e.lib?.muscles?.back || 0) + (e.lib?.muscles?.biceps || 0) - (e.lib?.muscles?.chest || 0);
    suggestedExercises.sort((a, b) => backBias(b) - backBias(a));
    suggestedExercises.forEach((e) => { if (backBias(e) >= 1.3) e.preferred = true; });
    guidance.push(`Push is ahead of pull ${bal.pushPull}× program-wide — good timing for a pull day; lead with the rows (Diverging Seated Row / Low Row / Lat Pulldown / Reverse Incline DB Row) over Pullover or Dead Hang for the strongest correction.`);
  } else if (pick.section === "Chest" && bal && bal.pushPull != null) {
    // Chest is push-only either way — the lever here is fly variants
    // (chest-only, "single push") vs. press variants (chest+triceps,
    // "double push"), not whether to train chest at all.
    const chestBias = (e) => -(e.lib?.muscles?.triceps || 0);
    if (bal.pushPull > 1.3) {
      suggestedExercises.sort((a, b) => chestBias(b) - chestBias(a));
      suggestedExercises.forEach((e) => { if (chestBias(e) === 0) e.preferred = true; });
      guidance.push(`Push is already ahead of pull ${bal.pushPull}× program-wide, but Chest is what's recovered today — favor fly variants (single push credit) over presses (double push credit) to avoid widening the gap further.`);
    } else if (bal.pushPull < 0.7) {
      suggestedExercises.sort((a, b) => chestBias(a) - chestBias(b));
      suggestedExercises.forEach((e) => { if (chestBias(e) < 0) e.preferred = true; });
      guidance.push(`Pull is ahead of push ${round(1 / bal.pushPull, 2)}× program-wide — good timing for a push day; favor press variants (double push credit) over flys for the strongest correction.`);
    }
  }
  // Show every trainable exercise for the picked section (some, like Legs or
  // Arms, have a dozen+) rather than an arbitrary top-N cut — but a real
  // session doesn't run all of them, so also estimate how many to actually
  // do today from how many this section's own past sessions typically used.
  suggestedExercises = suggestedExercises.map(({ lib, ...rest }) => rest);
  const sectionExerciseNames = new Set(suggestedExercises.map((e) => e.name));
  const pastSessionSizes = [];
  for (const w of workouts) {
    const total = sum(Object.values(w.muscleLoad)) || 1;
    const secLoad = sum(Object.entries(w.muscleLoad).filter(([m]) => muscles[m].section === pick.section).map(([, v]) => v));
    if (secLoad / total <= 0.4) continue;
    const count = w.exercises.filter((ex) => sectionExerciseNames.has(ex.name)).length;
    if (count > 0) pastSessionSizes.push(count);
  }
  const totalAvailable = suggestedExercises.length;
  let typicalSessionSize = 4;
  if (pastSessionSizes.length) {
    pastSessionSizes.sort((a, b) => a - b);
    const mid = Math.floor(pastSessionSizes.length / 2);
    typicalSessionSize = pastSessionSizes.length % 2
      ? pastSessionSizes[mid]
      : Math.round((pastSessionSizes[mid - 1] + pastSessionSizes[mid]) / 2);
  }
  const minCount = Math.min(3, totalAvailable);
  let suggestedCount = clamp(typicalSessionSize, minCount, totalAvailable);
  if (trends && trends.acwrZone === "danger") suggestedCount = clamp(suggestedCount - 1, minCount, totalAvailable);

  if (trends && trends.acwrZone === "danger")
    guidance.push(`Load ratio ${trends.acwr} is in the danger zone — keep weight/sets flat this session, no PR attempts.`);
  else if (trends && trends.acwrZone === "caution")
    guidance.push(`Load ratio ${trends.acwr} is climbing — fine to train, but cap volume growth (~10%) rather than chasing a big PR.`);
  else if (trends && trends.acwrZone === "detraining")
    guidance.push(`Load ratio ${trends.acwr} has dipped — a normal, or even a slightly harder, session is fine.`);

  const aerobicLast7 = workouts.filter((w) => now - w.t <= 7 * DAY && w.isAerobic).length;
  const lastAerobic = workouts.find((w) => w.isAerobic);

  return {
    section: pick.section,
    fatigue: pick.fatigue,
    restHours: round(restHours, 1),
    readyNow: restHours < 1,
    readyAt: new Date(now + restHours * HOUR),
    neverLogged: pick.daysSince == null,
    daysSince: pick.daysSince,
    suggestedExercises, guidance, ranked,
    suggestedCount, totalAvailable, typicalSessionSize,
    aerobicLast7, aerobicTarget: data.ATHLETE.weeklyTarget.aerobicSessions,
    daysSinceAerobic: lastAerobic ? round((now - lastAerobic.t) / DAY, 1) : null,
  };
}

/* ---- program-driven recommendation (PROGRAM in data.js) -------------------
 * Picks the next Push / Pull / Legs / Cardio day and builds its exercise list
 * slot-by-slot so every region of every muscle is covered. Within a slot the
 * least-recently-performed option is chosen, so variants rotate week to week
 * (e.g. incline barbell -> incline Smith -> incline DB for the upper chest).
 * Day readiness follows the day's primary section (Push: Chest, Pull: Back,
 * Legs and Cardio: Legs, since runs load them); among ready days the one trained
 * longest ago wins. 1-2 core exercises rotate onto every session. */
const PROGRAM_PRIMARY_SECTION = { Push: "Chest", Pull: "Back", Legs: "Legs", Cardio: "Legs" };
function programRecommendation(data, workouts, sectionFat, now, bal, trends) {
  const P = data.PROGRAM;
  const dayNames = Object.keys(P.days);
  const exDay = {};
  for (const d of dayNames) {
    for (const slot of P.days[d].slots || []) for (const o of slot.options) if (!exDay[o]) exDay[o] = d;
    for (const o of P.days[d].options || []) if (!exDay[o]) exDay[o] = d;
  }
  // Older sessions map onto P/P/L by exercise: chest/triceps/front+side delts
  // -> Push, back/biceps/rear delts/traps/grip -> Pull, legs -> Legs.
  const lastDone = {};
  const lastEx = {};
  for (const w of workouts) {
    for (const ex of w.exercises) if (lastEx[ex.name] == null) lastEx[ex.name] = w.t;
    const counts = {};
    let n = 0;
    for (const ex of w.exercises) {
      if (ex.kind !== "strength") continue;
      const d = exDay[ex.name];
      if (!d || d === "Cardio") continue;
      counts[d] = (counts[d] || 0) + 1;
      n++;
    }
    for (const [d, c] of Object.entries(counts))
      if (lastDone[d] == null && (c >= 2 || c / n >= 0.4)) lastDone[d] = w.t;
    // Cardio (long-run) day = an aerobic-only session; a short run tacked onto
    // a Push/Pull lift doesn't count as the week's long run.
    if (w.isAerobic && n === 0 && lastDone.Cardio == null) lastDone.Cardio = w.t;
  }

  const READY_TOLERANCE_HOURS = 6;
  const ranked = dayNames.map((d) => {
    const sec = PROGRAM_PRIMARY_SECTION[d];
    const f = sec && sectionFat[sec];
    return {
      section: d,
      fatigue: f ? f.pct : 0,
      readyInHours: f ? f.readyInHours : 0,
      daysSince: lastDone[d] != null ? round((now - lastDone[d]) / DAY, 1) : null,
    };
  }).sort((a, b) => {
    const ar = a.readyInHours > READY_TOLERANCE_HOURS, br = b.readyInHours > READY_TOLERANCE_HOURS;
    if (ar !== br) return ar ? 1 : -1;
    if (ar) return a.readyInHours - b.readyInHours;
    return (b.daysSince == null ? 999 : b.daysSince) - (a.daysSince == null ? 999 : a.daysSince);
  });
  let pick = ranked[0];
  // Manual day override (PROGRAM.override = { day, until: "YYYY-MM-DD" }).
  if (P.override && P.days[P.override.day] && new Date(now).toISOString().slice(0, 10) <= P.override.until)
    pick = ranked.find((r) => r.section === P.override.day) || pick;
  // Per-date schedule (PROGRAM.schedule = { "YYYY-MM-DD": day }), Israel local date.
  // Before a scheduled date, show the next scheduled day.
  if (P.schedule) {
    const today = new Date(now).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
    const ilDate = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
    // Skip a scheduled date whose session is already logged that day.
    const next = Object.keys(P.schedule).sort().find((d) => d >= today && !(lastDone[P.schedule[d]] != null && ilDate(lastDone[P.schedule[d]]) === d));
    if (next && P.days[P.schedule[next]]) pick = ranked.find((r) => r.section === P.schedule[next]) || pick;
  }
  // Ordered queue (PROGRAM.queue = { since: "YYYY-MM-DD", order: [day, ...] }):
  // the next day in `order` not yet done since `since`, in sequence. Walks don't
  // count as the Cardio day; only runs do.
  if (P.queue && Array.isArray(P.queue.order)) {
    const since = Date.parse(P.queue.since + "T00:00:00+02:00");
    const classify = (w) => {
      const counts = {};
      let n = 0;
      for (const ex of w.exercises) {
        if (ex.kind !== "strength") continue;
        const d = exDay[ex.name];
        if (!d || d === "Cardio") continue;
        counts[d] = (counts[d] || 0) + 1;
        n++;
      }
      if (n === 0) return w.exercises.some((ex) => /Run/.test(ex.name)) ? "Cardio" : null;
      const [d, c] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      return c >= 2 || c / n >= 0.4 ? d : null;
    };
    const done = workouts.filter((w) => w.t >= since).sort((a, b) => a.t - b.t).map(classify);
    let i = 0;
    for (const d of done) if (d === P.queue.order[i]) i++;
    if (i < P.queue.order.length) pick = ranked.find((r) => r.section === P.queue.order[i]) || pick;
  }
  const day = P.days[pick.section];
  const holdLoad = !!(trends && trends.acwrZone === "danger");
  const snap = Object.fromEntries(data.SNAPSHOT.map((e) => [e.name, e]));

  const entry = (name, region, alternatives, optional) => {
    const e = snap[name];
    const lib = data.EXERCISE_LIBRARY[name] || {};
    if (!e) return {
      name, region, alternatives, optional: !!optional, best: "", best1RM: 0, iso: !!lib.iso, isNew: true,
      target: { status: "new", text: "Not yet attempted", note: "No logged sessions yet — pick a comfortable starting weight/reps." },
    };
    const B = recStats(e.best, e.iso);
    return { name, region, alternatives, optional: !!optional, best: e.best?.text || "", best1RM: round(B.top1RM, 1), iso: !!e.iso, target: nextLiftTarget(e, holdLoad) };
  };
  const pickOption = (options) => {
    const usable = options.filter((o) => !SUGGESTION_EXCLUDE.has(o));
    const pool = usable.length ? usable : options;
    return [...pool].sort((a, b) => (lastEx[a] ?? -Infinity) - (lastEx[b] ?? -Infinity))[0];
  };

  const guidance = [];
  const sore = ((sectionFat.Legs && sectionFat.Legs.muscles) || []).filter((m) => m.pct >= 50);
  const soreText = sore.map((m) => `${m.label.toLowerCase()} ${m.pct}%`).join(", ");
  if (sore.length && (pick.section === "Cardio" || pick.section === "Legs"))
    guidance.push(`Legs are still recovering (${soreText}): wait ~${Math.round(pick.readyInHours)}h, or keep it to an easy walk.`);
  else if (sore.length && day.run)
    guidance.push(`Legs are still recovering (${soreText}): lift, but leave out the run.`);
  let suggestedExercises = [];
  if (day.cardio) {
    const o = pickOption(day.options);
    suggestedExercises.push({ name: o, region: "Cardio", alternatives: day.options.filter((x) => x !== o), best: "", best1RM: 0, iso: false,
      target: { status: "cardio", text: day.note || "Zone 2 cardio" } });
  } else {
    for (const slot of day.slots) {
      const o = pickOption(slot.options);
      // Alternatives carry their own best + next-session target so any of
      // them can be swapped in with a ready-made goal.
      const alts = slot.options.filter((x) => x !== o).map((a) => {
        const r = entry(a, slot.region, [], slot.optional);
        return { name: a, best: r.best, target: r.target, isNew: !!r.isNew };
      });
      suggestedExercises.push(entry(o, slot.region, alts, slot.optional));
    }
  }
  // 10K plan run attached to this day (easy after Push, quality after Pull,
  // long run on the Cardio day), from the current RUN_PLAN phase.
  const RP = data.RUN_PLAN;
  let runRow = null;
  // Moved run (RUN_PLAN.next = { kind, date, since, note, day }): replaces the run on `day`
  // until any run is logged after `since`.
  const moved = RP && RP.next && RP.next.day === pick.section &&
    !workouts.some((w) => String(w.datetime).slice(0, 10) > RP.next.since && w.exercises.some((x) => /\bRun$/.test(x.name)));
  // RUN_PLAN.skip = { day, date } or { day, until }: that day's session has no run on that
  // (Israel) date, or on any date up to and including `until`.
  const ilToday = new Date(now).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
  const skipRun = RP && RP.skip && RP.skip.day === pick.section &&
    (RP.skip.date === ilToday || (RP.skip.until && ilToday <= RP.skip.until));
  const runKind = skipRun ? null : moved ? RP.next.kind : day.run;
  if (RP && runKind) {
    const today = new Date(now).toISOString().slice(0, 10);
    const phase = RP.phases.find((p) => today <= p.until) || RP.phases[RP.phases.length - 1];
    // Baseline test until a session of this run type has been logged since
    // the plan started (easy = run inside a Push session, quality = inside a
    // Pull session, long = aerobic-only session).
    const start = Date.parse((RP.start || "2026-01-01") + "T00:00:00");
    const doneType = workouts.some((w) => {
      if (w.t < start || !w.isAerobic) return false;
      // Any single run of 30+ min already proves the easy baseline (30 min continuous).
      if (runKind === "easy" && w.exercises.some((x) => /\bRun$/.test(x.name) && x.durationMin >= 30)) return true;
      const days = new Set(w.exercises.filter((x) => x.kind === "strength").map((x) => exDay[x.name]).filter(Boolean));
      if (runKind === "long") return days.size === 0;
      return days.has(runKind === "easy" ? "Push" : "Pull");
    });
    const r = (!doneType && RP.baseline && RP.baseline[runKind]) || phase[runKind];
    const label = { easy: "Easy run", quality: "Quality run", long: "Long run" }[runKind];
    runRow = { name: day.cardio ? "Outdoor Run" : `${label} (after lifting)`, region: `Run — ${phase.name} phase · ${RP.goal}`,
      alternatives: day.cardio ? ["Treadmill Run"] : [], best: "", best1RM: 0, iso: false, run: runKind,
      target: { status: "run", text: r.text, plan: r.plan } };
  }
  if (day.cardio && runRow) suggestedExercises = [runRow];
  else if (runRow) suggestedExercises.push(runRow);
  if (runRow && trends && (trends.acwrZone === "danger" || trends.acwrZone === "caution"))
    guidance.push(`Load ratio ${trends.acwr} is ${trends.acwrZone === "danger" ? "high" : "climbing"} — keep today's run easy and at the short end; skip the quality component if legs feel heavy.`);
  if (runRow && !day.cardio) guidance.push("Lift first, then run (or run later in the day). Lifting sessions are trimmed to 6 core regions + 1 core exercise to leave room for the run; optional rows only if fresh.");

  // Core: rotate PROGRAM.coreRotation by sessions since adoption.
  const since = Date.parse(P.adopted + "T00:00:00");
  const sessionsSince = workouts.filter((w) => w.t >= since).length;
  const core = P.coreRotation[sessionsSince % P.coreRotation.length];
  for (const c of core) suggestedExercises.push({ ...entry(c, "Core (rotating)", [], false), core: true });

  if (pick.section === "Push" && bal && bal.pushPull > 1.3)
    guidance.push(`Push is ahead of pull ${bal.pushPull}× — keep presses to the listed sets and don't add extra pressing volume today.`);
  if (pick.section === "Pull" && bal && bal.pushPull > 1.3)
    guidance.push(`Push is ahead of pull ${bal.pushPull}× — today's pull day helps; include the optional pullover/shrug slots if time allows.`);
  if (pick.section === "Legs" && bal && bal.quadHam > 2.5)
    guidance.push(`Quads are outpacing hamstrings ${bal.quadHam}× — do the RDL and leg curl slots first.`);
  if (trends && trends.acwrZone === "danger")
    guidance.push(`Load ratio ${trends.acwr} is in the danger zone — keep weight/sets flat this session, no PR attempts.`);
  else if (trends && trends.acwrZone === "caution")
    guidance.push(`Load ratio ${trends.acwr} is climbing — fine to train, but cap volume growth (~10%) rather than chasing a big PR.`);
  guidance.push(day.cardio ? "Long-run day of the 4-day week (10K plan)." : "Each row is one muscle region; the listed exercise is this week's rotation pick — alternatives rotate in on later sessions. Optional rows fill the session if time allows.");

  const strength = suggestedExercises.filter((e) => !e.core && !e.optional).length;
  const aerobicLast7 = workouts.filter((w) => now - w.t <= 7 * DAY && w.isAerobic).length;
  const lastAerobic = workouts.find((w) => w.isAerobic);
  return {
    section: pick.section,
    program: P.name,
    fatigue: pick.fatigue,
    restHours: round(pick.readyInHours, 1),
    readyNow: pick.readyInHours < 1,
    readyAt: new Date(now + pick.readyInHours * HOUR),
    neverLogged: pick.daysSince == null,
    daysSince: pick.daysSince,
    suggestedExercises, guidance, ranked,
    suggestedCount: day.cardio ? suggestedExercises.length : Math.min(P.targetExercises, strength) + core.length + (runRow ? 1 : 0),
    totalAvailable: suggestedExercises.length,
    typicalSessionSize: day.cardio ? 1 : P.targetExercises,
    aerobicLast7, aerobicTarget: data.ATHLETE.weeklyTarget.aerobicSessions,
    daysSinceAerobic: lastAerobic ? round((now - lastAerobic.t) / DAY, 1) : null,
  };
}

/* ---- injury / overtraining alerts ----------------------------------------- */
function injuryAlerts(data, fatigue, trends, bal, rec, now) {
  const alerts = [];

  if (trends.acwrZone === "insufficient")
    alerts.push({ level: "low", title: "Building a load baseline", detail: `Only ${trends.sessions28} session(s) logged in the last 28 days, so the acute:chronic load ratio isn't reliable yet. Keep logging and this becomes a real injury-risk gauge.` });
  else if (trends.acwrZone === "danger")
    alerts.push({ level: "high", title: "Training load spike", detail: `Load ratio ${trends.acwr} (>1.5). Sharp jumps are the classic soft-tissue injury setup — hold volume flat or deload.` });
  else if (trends.acwrZone === "caution")
    alerts.push({ level: "med", title: "Load climbing fast", detail: `Load ratio ${trends.acwr} (sweet spot 0.8–1.3). Keep added volume under ~10% next week.` });
  else if (trends.acwrZone === "detraining")
    alerts.push({ level: "low", title: "Load dropped off", detail: `Load ratio ${trends.acwr} (<0.8). A normal training week will bring this back up.` });

  // Heavily fatigued muscles right now.
  for (const f of Object.values(fatigue)) {
    if (f.pct >= 80)
      alerts.push({ level: "low", title: `${f.label} fatigued (${f.pct}%)`, detail: `Recovers in ~${f.readyInHours}h. Avoid loading it hard before then — it has not recovered yet.` });
  }

  // Long aerobic gap.
  if (rec && rec.daysSinceAerobic != null && rec.daysSinceAerobic > 21)
    alerts.push({ level: "med", title: "Aerobic base slipping", detail: `${rec.daysSinceAerobic} days since your last logged cardio. Your heart-rate fitness and between-session recovery fade without it — fit in an easy run or bike.` });

  // Push/pull imbalance (program-wide).
  if (bal.pushPull != null && bal.pushPull > 1.4)
    alerts.push({ level: "med", title: "Push outpacing pull", detail: `Push volume is ${bal.pushPull}× pull across your program. A press-dominant ratio rounds the shoulders forward and stresses the rotator cuff — add rows / rear-delt work.` });
  else if (bal.pushPull != null && bal.pushPull < 0.7)
    alerts.push({ level: "low", title: "Pull outpacing push", detail: `Pull volume is ${round(1 / bal.pushPull, 2)}× push. Balance with more pressing.` });

  // Quad/ham imbalance.
  if (bal.quadHam != null && bal.quadHam > 3)
    alerts.push({ level: "med", title: "Hamstrings undertrained", detail: `Quad volume is ${bal.quadHam}× hamstrings. A big front/back gap raises hamstring-strain and knee risk — prioritise leg curls / RDLs.` });

  if (alerts.filter((a) => a.level !== "low").length === 0)
    alerts.unshift({ level: "ok", title: "No major red flags", detail: "Nothing acutely concerning. The notes below are housekeeping, not warnings." });

  const order = { high: 0, med: 1, low: 2, ok: 3 };
  alerts.sort((a, b) => order[a.level] - order[b.level]);
  return alerts;
}

/* ---- suggested changes ---------------------------------------------------- */
function suggestedChanges(data, progress, bal, rec) {
  const changes = [];

  // Lifts currently below their PR (biggest gaps first).
  const below = [];
  for (const items of Object.values(progress)) for (const it of items) if (it.belowPR) below.push(it);
  below.sort((a, b) => a.pct - b.pct);
  if (below.length) {
    const top = below.slice(0, 3).map((b) => `${b.name} (${b.pct}% of best)`);
    changes.push(`You're below your PR on ${below.length} lift${below.length > 1 ? "s" : ""} — closest wins first: ${top.join(", ")}. Add a rep or a set before adding weight.`);
  }

  // Balance.
  if (bal.pushPull != null && bal.pushPull > 1.3)
    changes.push(`Add pulling volume — push is ${bal.pushPull}× your pull. Aim toward ~1:1 to keep shoulders healthy.`);
  if (bal.quadHam != null && bal.quadHam > 2.5)
    changes.push(`Hamstrings lag quads (${bal.quadHam}×). Keep RDLs/leg curls heavy and add a set.`);

  // Direct core work.
  if (!bal.hasCore)
    changes.push(`No direct core work is tracked. Add planks / hanging leg raises — it carries over to your pressing and squatting stability.`);

  // Aerobic dose.
  if (rec && rec.daysSinceAerobic != null && rec.daysSinceAerobic > 14)
    changes.push(`Bring cardio back into the week (last logged ${rec.daysSinceAerobic} days ago). 1–2 easy zone-2 sessions speeds recovery between lifting days.`);
  else if (rec && rec.aerobicLast7 < rec.aerobicTarget)
    changes.push(`Only ${rec.aerobicLast7}/${rec.aerobicTarget} aerobic sessions this week — add an easy run or row.`);

  if (!changes.length) changes.push("Program looks balanced. Keep adding small increments and logging sessions.");
  return changes;
}

/* ---- workout timing ------------------------------------------------------- */
function timingStats(workouts, now) {
  if (!workouts.length) return null;
  const times = workouts.map((w) => w.t).sort((a, b) => a - b);
  const gaps = [];
  for (let i = 1; i < times.length; i++) gaps.push((times[i] - times[i - 1]) / DAY);
  const avgGap = gaps.length ? round(sum(gaps) / gaps.length, 1) : null;
  const longestGap = gaps.length ? round(Math.max(...gaps), 1) : null;
  const perWeek = round(workouts.filter((w) => now - w.t <= 28 * DAY).length / 4, 1);

  // Sessions with timeUnknown (placeholder clock-times — e.g. full-day step
  // totals with no real start time) are excluded here so they don't skew the
  // typical-time stat, but still count everywhere else (gaps, frequency, dow).
  const timedWorkouts = workouts.filter((w) => !w.timeUnknown);
  const hours = timedWorkouts.map((w) => new Date(w.t).getHours());
  const avgHour = hours.length ? round(sum(hours) / hours.length) : null;
  // Derived from avgHour (not a separate morning-session count) so the label
  // always matches the "~Xh:00" figure shown next to it.
  const todPref = avgHour == null ? null : avgHour < 12 ? "morning" : avgHour < 17 ? "afternoon" : "evening";

  const dow = [0, 0, 0, 0, 0, 0, 0];
  for (const w of workouts) dow[new Date(w.t).getDay()]++;

  return { avgGap, longestGap, perWeek, avgHour, todPref, dow, daysSinceLast: round((now - times[times.length - 1]) / DAY, 1), total: workouts.length };
}

/* ---- bodyweight log ------------------------------------------------------- */
function bodyweight(data) {
  const log = (data.BODYWEIGHT || []).slice().sort((a, b) => new Date(b.datetime) - new Date(a.datetime));
  if (!log.length) return { any: false, current: data.ATHLETE.bodyweightKg || 75, history: [] };
  const current = log[0].kg, prev = log[1]?.kg ?? null;
  const earliest = log[log.length - 1].kg;
  return {
    any: true, current, prev,
    delta: prev != null ? round(current - prev, 2) : null,
    totalChange: log.length > 1 ? round(current - earliest, 2) : null,
    latestDate: log[0].datetime,
    min: Math.min(...log.map((e) => e.kg)), max: Math.max(...log.map((e) => e.kg)),
    history: log,
  };
}

/* ---- sleep log -------------------------------------------------------------
 * Manual nightly entries (SLEEP in data.js). Feeds the Sleep panel and a
 * short recovery caution on the Next Session recommendation. */
function sleepSummary(data, now) {
  const log = (data.SLEEP || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  if (!log.length) return { any: false, history: [] };
  const current = log[0];
  const last7 = log.filter((e) => (now - new Date(e.date).getTime()) / DAY <= 7);
  const avg7 = last7.length ? round(sum(last7.map((e) => e.hours)) / last7.length, 1) : null;
  const status = current.hours < 6 ? "low" : current.hours > 9.5 ? "long" : "good";
  return { any: true, current, avg7, status, history: log };
}

/* ---- relative strength (lift ÷ bodyweight) -------------------------------- */
function relativeStrength(data, bwKg) {
  const bw = bwKg || data.ATHLETE.bodyweightKg || 75;
  const KEY = ["Bench Press", "Incline Bench Press", "Decline Bench Press", "Converging Shoulder Press",
    "Diverging Seated Row", "Low Row", "Leg Press", "Seated Dips"];
  const items = [];
  for (const name of KEY) {
    const ex = data.SNAPSHOT.find((e) => e.name === name);
    if (!ex) continue;
    const B = recStats(ex.best, ex.iso);
    const orm = B.top1RM || B.topWeight;
    if (!orm) continue;
    items.push({ name, oneRM: round(orm, 1), ratio: round(orm / bw, 2) });
  }
  items.sort((a, b) => b.ratio - a.ratio);
  return { bodyweightKg: bw, items };
}

/* ---- aerobic / cardio summary --------------------------------------------- */
function aerobicSummary(workouts, athlete, now) {
  const sessions = [];
  for (const w of workouts)
    for (const ex of w.exercises) {
      if (ex.kind !== "aerobic") continue;
      const dist = ex.distanceKm || 0, dur = ex.durationMin || 0;
      // A session logged with only a distance (no duration) — or vice versa
      // — has no real pace; dividing by/into a missing value used to yield
      // 0 min/km, which then won by default as "bestPace" and dragged the
      // average down. Only compute pace when both are actually known.
      sessions.push({ t: w.t, name: ex.name, distanceKm: dist, durationMin: dur, avgHr: ex.avgHr || null, pace: dist > 0 && dur > 0 ? dur / dist : null });
    }
  sessions.sort((a, b) => b.t - a.t);
  if (!sessions.length) return { any: false };

  const withDist = sessions.filter((s) => s.distanceKm > 0);
  const withPace = sessions.filter((s) => s.pace != null);
  const withHr = sessions.filter((s) => s.avgHr != null);
  const maxHr = 220 - (athlete.age || 30);
  const zones = { Z1: 0, Z2: 0, Z3: 0, Z4: 0, Z5: 0 };
  for (const s of withHr) { const f = s.avgHr / maxHr; zones[f < 0.6 ? "Z1" : f < 0.7 ? "Z2" : f < 0.8 ? "Z3" : f < 0.9 ? "Z4" : "Z5"]++; }

  let paceTrend = null;
  if (withPace.length >= 2) {
    const recent = withPace.slice(0, Math.min(3, withPace.length));
    const prior = withPace.slice(recent.length, recent.length + 3);
    if (prior.length) paceTrend = round(sum(recent.map((s) => s.pace)) / recent.length - sum(prior.map((s) => s.pace)) / prior.length, 2);
  }
  return {
    any: true, count: sessions.length,
    km7: round(sum(sessions.filter((s) => now - s.t <= 7 * DAY).map((s) => s.distanceKm)), 1),
    km28: round(sum(sessions.filter((s) => now - s.t <= 28 * DAY).map((s) => s.distanceKm)), 1),
    totalKm: round(sum(sessions.map((s) => s.distanceKm)), 1),
    longest: withDist.length ? round(Math.max(...withDist.map((s) => s.distanceKm)), 2) : 0,
    avgHr: withHr.length ? round(sum(withHr.map((s) => s.avgHr)) / withHr.length) : null,
    bestPace: withPace.length ? Math.min(...withPace.map((s) => s.pace)) : null,
    avgPace: withPace.length ? sum(withPace.map((s) => s.pace)) / withPace.length : null,
    paceTrend, zones, maxHr,
    daysSinceLast: round((now - sessions[0].t) / DAY, 1),
    recent: sessions.slice(0, 5),
  };
}

/* ---- top-level assembly --------------------------------------------------- */
function analyze(data, now = Date.now()) {
  const workouts = normalize(data);
  const ref = referenceLoads(workouts, data.MUSCLES, snapshotReference(data));
  const fatigue = muscleFatigue(workouts, data.MUSCLES, ref, now, data.EXERCISE_LIBRARY, data.SORENESS);
  const sections = sectionFatigue(fatigue, data.SECTION_ORDER);
  const progress = snapshotProgress(data, workouts);
  const bal = balance(data);
  const trends = loadTrends(workouts, ref, now);
  const bw = bodyweight(data);
  const sleep = sleepSummary(data, now);
  const recommendation = recommendSession(data, workouts, sections, now, bal, trends, sleep, bw);
  const alerts = injuryAlerts(data, fatigue, trends, bal, recommendation, now);
  const changes = suggestedChanges(data, progress, bal, recommendation);
  const timing = timingStats(workouts, now);
  const relstrength = relativeStrength(data, bw.current);
  const aerobic = aerobicSummary(workouts, data.ATHLETE, now);
  return { now, workouts, ref, fatigue, sections, progress, balance: bal, trends, recommendation, alerts, changes, timing, relstrength, aerobic, bodyweight: bw, sleep };
}

if (typeof window !== "undefined") window.GYM_ENGINE = { analyze, READY_THRESHOLD };
