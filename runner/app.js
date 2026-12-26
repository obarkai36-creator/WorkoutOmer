/* Omer Runner — GPS run/walk tracker that auto-syncs finished sessions to the
 * WorkoutOmer repo. Flow: record (Geolocation) → Finish → summary queued in
 * localStorage → committed via GitHub Contents API → runner_ingest.yml Action
 * writes it into data.js WORKOUTS + intake/data/metrics/workouts.json. */
(() => {
  const $ = (id) => document.getElementById(id);
  const LS = { q: "runner.queue", hist: "runner.history", cfg: "runner.cfg", live: "runner.live" };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  // GPS filtering
  const MAX_ACC_M = 30;          // ignore fixes worse than this
  const MAX_SPEED_MS = 7.5;      // ~27 km/h: anything faster is a GPS jump
  const MIN_STEP_M = 3;          // ignore jitter while standing

  let type = "run", state = "idle"; // idle | running | paused
  let watchId = null, wakeLock = null, tick = null;
  let s = null; // live session

  // Body weight for live calories: Settings override, else latest weigh-in from the repo's data.js.
  const weightKg = () => +(load(LS.cfg, {}).weightKg) || +localStorage.getItem("runner.repoWeight") || null;
  async function refreshWeight() {
    try {
      const c = cfg(), r = await fetch(`https://raw.githubusercontent.com/${c.repo}/${c.branch}/data.js`, { cache: "no-store" });
      const m = /bodyweightKg:\s*([\d.]+)/.exec(await r.text()); if (m) localStorage.setItem("runner.repoWeight", m[1]);
    } catch {}
  }
  { const c = load(LS.cfg, {}); if (c.branch === "claude/epic-bardeen-4l8r4c") { c.branch = window.RUNNER_CONFIG.branch; save(LS.cfg, c); } } // moved to the live log branch
  const cfg = () => ({ ...window.RUNNER_CONFIG, ...load(LS.cfg, {}) });

  /* ---------- math ---------- */
  function hav(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  const fmtT = (ms) => { const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const fmtP = (minPerKm) => { if (!isFinite(minPerKm) || minPerKm <= 0 || minPerKm > 40) return "–:––";
    const m = Math.floor(minPerKm), x = Math.round((minPerKm - m) * 60); return m + ":" + String(x === 60 ? 59 : x).padStart(2, "0"); };
  const localStamp = (d) => { const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  const movingMs = () => s ? s.movingMs + (state === "running" ? Date.now() - s.segStart : 0) : 0;

  /* ---------- recording ---------- */
  function newSession() {
    return { type, startedAt: Date.now(), segStart: Date.now(), movingMs: 0, distM: 0, gainM: 0,
             last: null, lastAlt: null, recent: [], splits: [], splitStartMs: 0,
             segs: [], segStartMs: 0, segGain: 0, lastMs: 0, cueKm: 0, cueMs: 0 };
  }
  const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  // Native plugins must be registered through @capacitor/core (www/capacitor.js); Capacitor.Plugins alone is empty.
  const reg = (n) => { try { return window.Capacitor.registerPlugin(n); } catch { return null; } };
  const BG = isNative ? reg("BackgroundGeolocation") : null;
  const LN = isNative ? reg("LocalNotifications") : null;
  let bgWatcher = null;

  /* ---------- voice guide: distance + pace only ---------- */
  const SEG_KM = 0.5;                 // pace is kept for every 500 m
  const TTS = isNative ? reg("TextToSpeech") : null; // Android's WebView has no speechSynthesis
  const voiceKm = () => { const v = load("runner.voiceKm", 0.5); return [0, 0.5, 1].includes(v) ? v : 0.5; };
  function say(text) {
    const fail = (e) => { $("voiceOut").textContent = "Voice unavailable: " + ((e && e.message) || "no speech engine on this phone"); };
    $("voiceOut").textContent = "";
    try {
      if (TTS) TTS.speak({ text, lang: "en-US", rate: 1, queueStrategy: 1 }).catch(fail); // 1 = queue, don't cut off the last cue
      else if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; window.speechSynthesis.speak(u); }
      else fail();
    } catch (e) { fail(e); }
  }
  const sayPace = (m) => { let a = Math.floor(m), x = Math.round((m - a) * 60); if (x === 60) { a++; x = 0; } return `${a} minute${a === 1 ? "" : "s"}${x ? " " + x : ""}`; };
  const sayKm = (km) => `${+km.toFixed(1)} kilometer${km === 1 ? "" : "s"}`;
  function cue(km, pace, avg) {
    if (s && s.iv && !s.iv.done) return; // the interval timer does the talking
    const g = type === "run" ? goal() : null, r = g && g.kind !== "quality" ? g.paceRange : null; // interval runs change pace on purpose
    let t = `${sayKm(km)}. Pace, ${sayPace(pace)}. Average, ${sayPace(avg)}.`;
    if (r) t += pace < r[0] ? " Faster than target." : pace > r[1] ? " Slower than target." : " On target.";
    if (g && !g.durationGoalMin && km >= g.distanceKm && km - voiceKm() < g.distanceKm) t += " Goal distance reached.";
    say(t);
  }
  function renderVoice() { const v = voiceKm(); $("voice").textContent = v ? `🔊 Voice · every ${v === 1 ? "1 km" : "500 m"}` : "🔇 Voice off"; }
  $("voice").onclick = () => { const o = [0.5, 1, 0], v = o[(o.indexOf(voiceKm()) + 1) % 3]; save("runner.voiceKm", v);
    if (s) { s.cueKm = Math.floor(s.distM / 1000 / (v || 1)) * (v || 1); s.cueMs = null; }
    renderVoice(); if (v) say(`Voice guide, every ${v === 1 ? "kilometer" : "500 meters"}.`); };

  /* Called after every accepted GPS step: closes each 500 m / 1 km mark passed. The time at the
   * mark is interpolated by distance, so a late GPS fix doesn't blur the paces. */
  function closeMarks(prevM, prevMs, nowMs) {
    const at = (m) => prevMs + (nowMs - prevMs) * (m - prevM) / (s.distM - prevM);
    while (s.distM >= (s.splits.length + 1) * 1000) { const t = at((s.splits.length + 1) * 1000); s.splits.push(+((t - s.splitStartMs) / 60000).toFixed(2)); s.splitStartMs = t; }
    if (!s.segs) return;               // session started in an older app version
    while (s.distM >= (s.segs.length + 1) * SEG_KM * 1000) {
      const toKm = (s.segs.length + 1) * SEG_KM, t = at(toKm * 1000);
      s.segs.push({ toKm, km: SEG_KM, min: +((t - s.segStartMs) / 60000).toFixed(3), pace: +((t - s.segStartMs) / 60000 / SEG_KM).toFixed(2), gainM: Math.round(s.gainM - s.segGain) });
      s.segStartMs = t; s.segGain = s.gainM;
    }
    const v = voiceKm(), k = v && Math.floor(s.distM / 1000 / v + 1e-9) * v;
    if (v && k > s.cueKm) { // speak once, for the latest mark only
      const t = at(k * 1000), from = s.cueMs == null ? null : s.cueMs, avg = t / 60000 / k;
      cue(k, from == null ? s.segs[Math.round(k / SEG_KM) - 1].pace : (t - from) / 60000 / (k - s.cueKm), avg);
      s.cueKm = k; s.cueMs = t;
    }
  }
  const segsOf = (r) => r.segments?.length ? r.segments : (r.splitsMin || []).map((m, i) => ({ toKm: i + 1, km: 1, pace: m })); // runs saved before 500 m paces
  function segTable(segs) {
    if (!segs.length) return "";
    const ps = segs.map((x) => x.pace), lo = Math.min(...ps), hi = Math.max(...ps);
    return `<div class="segs">${segs.map((x) => `<span>${+(x.toKm - x.km).toFixed(2)}–${+x.toKm.toFixed(2)} km</span><i><u style="width:${Math.round(hi > lo ? 35 + 65 * (hi - x.pace) / (hi - lo) : 100)}%"></u></i><b>${fmtP(x.pace)}</b>`).join("")}</div>`;
  }

  /* ---------- interval timer (quality runs) ----------
   * Built from the plan text, e.g. "Intervals: 5 × 3 min at ~6:00/km, 2 min easy jog between" or
   * "Run/walk 6-8 × (2 min run / 1 min walk)". Runs on moving time (pauses freeze it) and is
   * driven by both the 1 s tick and every GPS fix, so it keeps going with the screen off. */
  function parseIntervals(text) {
    if (!text) return null;
    const m = /(\d+)(?:\s*[-–]\s*\d+)?\s*[×x]\s*\(?\s*(\d+(?:\.\d+)?)\s*min/i.exec(text); if (!m) return null;
    const rest = text.slice(m.index + m[0].length), rec = /(\d+(?:\.\d+)?)\s*min/i.exec(rest);
    const pc = /(?:@|at)\s*~?(\d:\d\d)/i.exec(text), wu = /(\d+)\s*min[^.,;]*warm/i.exec(text), cd = /(\d+)\s*min[^.,;]*cool/i.exec(text);
    const toMin = (t) => { const [a, b] = t.split(":").map(Number); return a + b / 60; };
    return { reps: +m[1], workMin: +m[2], recMin: rec ? +rec[1] : 2, pace: pc ? toMin(pc[1]) : null,
             wuMin: wu ? +wu[1] : 5, cdMin: cd ? +cd[1] : 5 };
  }
  function ivWorkout() {             // the plan's quality session (next goal if it is one, else from "other runs")
    const p = load("runner.plan", null); if (!p) return null;
    const q = p.nextRun?.kind === "quality" ? p.nextRun.planText : (p.upcoming || []).find((u) => u.kind === "quality")?.text;
    return parseIntervals(q);
  }
  // Default: ON when the next goal is the quality run; a tap overrides it until the next run is finished.
  const ivArmed = () => { const v = load("runner.ivArmed", null); return v == null ? load("runner.plan", null)?.nextRun?.kind === "quality" : v; };
  function ivLabel(w) { return `${w.reps} × ${w.workMin} min${w.pace ? ` @ ${fmtP(w.pace)}/km` : ""}, ${w.recMin} min easy between · ${w.wuMin} min warm-up, ${w.cdMin} min cool-down`; }
  function renderIvArm() {
    const w = ivWorkout(), b = $("ivArm");
    if (!w || state !== "idle" || type !== "run") { b.classList.add("hidden"); return; }
    b.classList.remove("hidden");
    b.innerHTML = `<span class="sw${ivArmed() ? " on" : ""}"></span><div><b>Interval timer</b><small>${ivLabel(w)}</small></div>`;
  }
  $("ivArm").onclick = () => { save("runner.ivArmed", !ivArmed()); renderIvArm(); };
  function ivPhases(w) {
    const ph = [{ kind: "warm", min: w.wuMin, label: "Warm-up" }];
    for (let i = 1; i <= w.reps; i++) {
      ph.push({ kind: "work", n: i, min: w.workMin, label: `Interval ${i} of ${w.reps}` });
      if (i < w.reps) ph.push({ kind: "rec", n: i, min: w.recMin, label: "Recover" });
    }
    ph.push({ kind: "cool", min: w.cdMin, label: "Cool-down" });
    return ph;
  }
  const buzz = (p) => navigator.vibrate?.(p);
  const mins = (n) => `${n} minute${n === 1 ? "" : "s"}`;
  function ivStart(w) {
    s.iv = { w, ph: ivPhases(w), i: 0, t0: 0, m0: 0, half: false, warned: false, res: [], done: false };
    say(`Interval workout. ${w.reps} times ${mins(w.workMin)}. Warm-up, ${mins(w.wuMin)}, easy.`);
  }
  function ivTick() {
    const v = s && s.iv; if (!v || v.done || state !== "running") return;
    const now = movingMs(), p = v.ph[v.i], left = p.min * 60000 - (now - v.t0), next = v.ph[v.i + 1];
    if (p.kind === "work" && !v.half && left <= p.min * 30000) {
      v.half = true; const km = (s.distM - v.m0) / 1000;
      if (km > 0.03) say(`Halfway. Pace, ${sayPace((now - v.t0) / 60000 / km)}.`);
    }
    if (next && next.kind === "work" && !v.warned && left <= 10000) { v.warned = true; say("10 seconds."); buzz(200); }
    if (left > 0) return;
    // close this phase
    if (p.kind === "work") {
      const km = (s.distM - v.m0) / 1000, min = (now - v.t0) / 60000;
      v.res.push({ n: p.n, min: +min.toFixed(2), km: +km.toFixed(3), pace: km > 0 ? +(min / km).toFixed(2) : null });
    }
    const last = v.res[v.res.length - 1];
    v.i++; v.t0 = now; v.m0 = s.distM; v.half = false; v.warned = false;
    const q = v.ph[v.i];
    if (!q) { v.done = true; say("Workout complete. Keep moving easy, or finish when ready."); buzz([300, 150, 300, 150, 300]); return; }
    if (q.kind === "work") { say(`${q.label}. Go!${v.w.pace ? ` Target, ${sayPace(v.w.pace)}.` : ""}`); buzz([500]); }
    else if (q.kind === "rec") { say(`Interval ${p.n} done.${last?.pace ? ` Pace, ${sayPace(last.pace)}.` : ""} Recover, ${mins(q.min)}, easy.`); buzz([200, 100, 200]); }
    else if (q.kind === "cool") {
      const ps = v.res.filter((r) => r.pace), avg = ps.length ? ps.reduce((a, r) => a + r.pace, 0) / ps.length : null;
      say(`Last interval done.${last?.pace ? ` Pace, ${sayPace(last.pace)}.` : ""}${avg ? ` Interval average, ${sayPace(avg)}.` : ""} Cool-down, ${mins(q.min)}.`); buzz([200, 100, 200]);
    }
  }
  function renderIv() {
    const v = s && s.iv, box = $("ivLive");
    if (!v) { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    if (v.done) { $("ivPhase").textContent = "Interval workout complete"; $("ivLeft").textContent = "✓";
      $("ivInfo").textContent = v.res.map((r) => `#${r.n} ${fmtP(r.pace)}`).join(" · "); return; }
    const p = v.ph[v.i], now = movingMs(), left = Math.max(0, p.min * 60000 - (now - v.t0)), km = (s.distM - v.m0) / 1000;
    $("ivPhase").textContent = p.label + (p.kind === "work" && v.w.pace ? ` · target ${fmtP(v.w.pace)}/km` : "");
    $("ivLeft").textContent = fmtT(left);
    $("ivInfo").textContent = (p.kind === "work" && km > 0.03 ? `this interval ${fmtP((now - v.t0) / 60000 / km)}/km` : "")
      + (v.res.length ? `${p.kind === "work" && km > 0.03 ? " · " : ""}done: ${v.res.map((r) => fmtP(r.pace)).join(", ")}` : "");
  }

  function onPos(p) {
    const { latitude: lat, longitude: lon, accuracy, altitude, altitudeAccuracy } = p.coords;
    $("gps").textContent = `${BG ? "Background GPS" : "GPS"} ±${Math.round(accuracy)} m`;
    ivTick();
    if (state !== "running" || accuracy > MAX_ACC_M) return;
    const pt = { lat, lon, t: p.timestamp };
    if (s.last) {
      const d = hav(s.last, pt), dt = (pt.t - s.last.t) / 1000;
      if (d < MIN_STEP_M) return;
      if (dt > 0 && d / dt > MAX_SPEED_MS) { s.last = pt; return; }
      const prevM = s.distM, prevMs = s.lastMs ?? 0, nowMs = movingMs();
      s.distM += d;
      s.recent.push({ d, t: pt.t }); s.recent = s.recent.filter((r) => pt.t - r.t < 30000);
      // Elevation gain with a 3 m hysteresis so GPS altitude noise doesn't add phantom climbing.
      if (altitude != null && (altitudeAccuracy == null || altitudeAccuracy <= 20)) {
        if (s.lastAlt == null || altitude < s.lastAlt) s.lastAlt = altitude;
        else if (altitude - s.lastAlt >= 3) { s.gainM += altitude - s.lastAlt; s.lastAlt = altitude; }
      }
      closeMarks(prevM, prevMs, nowMs);
    }
    s.last = pt; s.lastMs = movingMs();
    save(LS.live, { ...s, movingMs: s.lastMs, type, state }); // keep the running time too, so a resumed session stays correct
  }
  let segShown = -1;
  function render() {
    if (!s) return;
    const ms = movingMs(), km = s.distM / 1000;
    $("dist").textContent = km.toFixed(2);
    $("time").textContent = fmtT(ms);
    $("pace").textContent = km > 0.05 ? fmtP(ms / 60000 / km) : "–:––";
    const rd = s.recent.reduce((a, r) => a + r.d, 0);
    $("cur").textContent = rd > 20 ? fmtP((30 / 60) / (rd / 1000)) : "–:––";
    $("elev").textContent = Math.round(s.gainM);
    const kg = weightKg(), cal = kg && km > 0.05 ? estimateCalories({ distanceKm: km, durationMin: ms / 60000, elevationGainM: s.gainM, weightKg: kg }) : null;
    $("kcal").textContent = cal ? cal.kcal : 0;
    const n = (s.segs || []).length; if (n !== segShown) { segShown = n; $("liveSegs").innerHTML = n ? `<div class="lbl">Pace per 500 m (longer bar = faster)</div>` + segTable(s.segs) : ""; $("liveSegs").classList.toggle("hidden", !n); }
    renderGoal(km, rd > 20 ? (30 / 60) / (rd / 1000) : null, ms);
    ivTick(); renderIv();
  }
  async function lock() { try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {} }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && state === "running") lock(); });

  function startWatch() {
    if (BG) {   // native app
      LN?.requestPermissions?.().catch(() => {}); // Android 13+: show the tracking notification: foreground service keeps GPS alive with the screen off / app in background
      BG.addWatcher({ backgroundTitle: "Omer Runner is tracking", backgroundMessage: "Recording your " + type + ". Tap to open.",
                      requestPermissions: true, stale: false, distanceFilter: 2 },
        (loc, err) => {
          if (err) {
            const m = err.message || "";
            $("gps").textContent = /disabled/i.test(m) ? "Phone Location is OFF — turn on Location in quick settings, then Finish and Start again"
              : /denied/i.test(m) ? "Location not fully allowed — set Allow all the time + Use precise location, then Finish and Start again (" + m + ")"
              : "GPS error: " + (m || err.code);
            return;
          }
          if (loc) onPos({ coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy, altitude: loc.altitude, altitudeAccuracy: loc.altitudeAccuracy }, timestamp: loc.time || Date.now() });
        }).then((id) => (bgWatcher = id));
      $("gps").textContent = "Background GPS on — waiting for fix…";
      return true;
    }
    if (isNative) $("gps").textContent = "⚠ Background GPS unavailable — screen must stay on";
    if (!("geolocation" in navigator)) { alert("This browser has no GPS access."); return false; }
    watchId = navigator.geolocation.watchPosition(onPos,
      (e) => { $("gps").textContent = e.code === 1 ? "Location permission denied — enable it in Settings" : "GPS error: " + e.message; },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    return true;
  }
  function stopWatch() {
    if (BG && bgWatcher) { BG.removeWatcher({ id: bgWatcher }); bgWatcher = null; }
    if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  }
  function setButtons() {
    $("start").classList.toggle("hidden", state !== "idle");
    $("pause").classList.toggle("hidden", state === "idle");
    $("finish").classList.toggle("hidden", state === "idle");
    $("pause").textContent = state === "paused" ? "Resume" : "Pause";
    document.querySelectorAll("#typeSeg button").forEach((b) => (b.disabled = state !== "idle"));
  }
  $("start").onclick = () => {
    if (!startWatch()) return;
    s = newSession(); state = "running"; goalHit = false; segShown = -1; lock();
    const w = type === "run" && ivArmed() ? ivWorkout() : null;
    if (w) ivStart(w); else if (voiceKm()) say(type === "run" ? "Run started." : "Walk started.");
    renderIvArm();
    tick = setInterval(render, 1000); setButtons(); render();
  };
  $("pause").onclick = () => {
    if (state === "running") { s.movingMs += Date.now() - s.segStart; state = "paused"; s.last = null; }
    else { s.segStart = Date.now(); state = "running"; }
    setButtons();
  };
  $("finish").onclick = () => {
    if (!confirm("Finish and sync this " + type + "?")) return;
    if (state === "running") s.movingMs += Date.now() - s.segStart;
    state = "idle";
    stopWatch(); clearInterval(tick); wakeLock?.release?.(); wakeLock = null;
    localStorage.removeItem(LS.live);
    const km = s.distM / 1000;
    if (km < 0.1) { alert("Under 100 m recorded — not saved."); s = null; setButtons(); return; }
    // Close the last stretch: a full km when it rounds to one (5.996 km is logged as 6.00), and the final part-500 m.
    if (+km.toFixed(2) >= s.splits.length + 1) s.splits.push(+((s.movingMs - s.splitStartMs) / 60000).toFixed(2));
    if (s.segs) { const done = s.segs.length * SEG_KM, rest = km - done, min = (s.movingMs - s.segStartMs) / 60000;
      if (rest >= 0.05) s.segs.push({ toKm: +km.toFixed(2), km: +rest.toFixed(2), min: +min.toFixed(3), pace: +(min / rest).toFixed(2), gainM: Math.round(s.gainM - s.segGain) }); }
    const start = new Date(s.startedAt), mov = s.movingMs / 60000;
    const run = {
      id: "run-" + localStamp(start).replace(/[-:T]/g, "") + "-" + Math.random().toString(36).slice(2, 6),
      activity: s.type,                         // run | walk
      datetime: localStamp(start),              // local time, same format as data.js
      tzOffsetMin: -start.getTimezoneOffset(),
      distanceKm: +km.toFixed(2),
      durationMin: +mov.toFixed(2),             // moving time
      elapsedMin: +((Date.now() - s.startedAt) / 60000).toFixed(2),
      avgPaceMinKm: +(mov / km).toFixed(2),
      elevationGainM: Math.round(s.gainM),
      splitsMin: s.splits,
      ...(s.segs?.length ? { segments: s.segs } : {}),
      ...(s.iv?.res?.length ? { intervals: { workout: ivLabel(s.iv.w), reps: s.iv.res } } : {}), // pace for every 500 m; distances and times only, never positions
      source: isNative ? "omer-runner-native" : "omer-runner",
    };
    s = null; setButtons(); localStorage.removeItem("runner.ivArmed"); renderIv(); renderIvArm();
    const q = load(LS.q, []); q.push(run); save(LS.q, q);
    const h = load(LS.hist, []); h.unshift({ ...run, synced: false }); save(LS.hist, h.slice(0, 30));
    renderHist(); sync();
    setTimeout(refreshPlan, 120000); // ingest + replan run in CI, then pull the new goal
  };
  document.querySelectorAll("#typeSeg button").forEach((b) => b.onclick = () => {
    type = b.dataset.t; document.querySelectorAll("#typeSeg button").forEach((x) => x.classList.toggle("on", x === b)); renderIvArm();
  });

  /* ---------- sync to GitHub ---------- */
  const b64 = (str) => btoa(unescape(encodeURIComponent(str)));
  async function putRun(run, c) {
    const url = `https://api.github.com/repos/${c.repo}/contents/${c.runsPath}/${run.id}.json`;
    const r = await fetch(url, { method: "PUT",
      headers: { Authorization: "Bearer " + c.token, Accept: "application/vnd.github+json" },
      body: JSON.stringify({ message: `Runner: ${run.activity} ${run.distanceKm} km (${run.datetime})`,
                             content: b64(JSON.stringify(run, null, 2) + "\n"), branch: c.branch }) });
    if (r.ok || r.status === 422) return true;            // 422 = already uploaded
    throw new Error(r.status + " " + (await r.text()).slice(0, 120));
  }
  let syncing = false;
  async function sync() {
    const c = cfg(), q = load(LS.q, []);
    if (!q.length) { $("sync").textContent = ""; return; }
    if (!c.token) { $("sync").innerHTML = `<span class="pill q">${q.length} queued</span> add a GitHub token in Settings`; return; }
    if (!navigator.onLine) { $("sync").innerHTML = `<span class="pill q">${q.length} queued</span> offline — will sync when back online`; return; }
    if (syncing) return; syncing = true;
    $("sync").textContent = "Syncing…";
    try {
      while (q.length) {
        await putRun(q[0], c);
        const done = q.shift(); save(LS.q, q);
        const h = load(LS.hist, []); const e = h.find((x) => x.id === done.id); if (e) e.synced = true; save(LS.hist, h);
      }
      $("sync").innerHTML = `<span class="pill ok">Synced</span> logging to the workout dashboard…`;
    } catch (e) { $("sync").innerHTML = `<span class="pill q">${q.length} queued</span> sync failed (${e.message}) — will retry`; }
    syncing = false; renderHist();
  }
  window.addEventListener("online", sync);
  setInterval(sync, 60000);

  /* ---------- link to the main workout log: next-run goal + logged history ---------- */
  const goal = () => load("runner.plan", null)?.nextRun || null;
  // The raw file server can serve a copy up to 5 min old, so ask the GitHub API first and use raw as the fallback.
  let planBusy = false;
  async function refreshPlan() {
    if (planBusy) return;
    planBusy = true; planNote("Checking for a new goal…");
    const c = cfg(), get = async (url, headers) => {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000);
      try { const r = await fetch(url, { cache: "no-store", headers, signal: ac.signal }); if (!r.ok) throw new Error("HTTP " + r.status); const p = await r.json(); if (!p.nextRun) throw new Error("bad plan"); return p; }
      finally { clearTimeout(t); }
    };
    const api = `https://api.github.com/repos/${c.repo}/contents/runner/plan.json?ref=${encodeURIComponent(c.branch)}`, raw = { Accept: "application/vnd.github.raw+json" };
    const tries = [...(c.token ? [[api, { ...raw, Authorization: "Bearer " + c.token }]] : []), [api, raw], [`https://raw.githubusercontent.com/${c.repo}/${c.branch}/runner/plan.json?t=${Date.now()}`]];
    let ok = false, err = "";
    for (const [u, h] of tries) { try { save("runner.plan", await get(u, h)); ok = true; break; } catch (e) { err = e.message; } }
    planBusy = false; renderPlan();
    const p = load("runner.plan", null), when = p && new Date(p.generatedAt).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    planNote(ok ? `Goal from ${when} · tap to refresh` : `⚠ Couldn't refresh (${err})${when ? ` · showing the goal from ${when}` : ""} · tap to retry`);
  }
  if (window.RUNNER_BUILD) $("hdrSub").textContent = `10K plan · build ${window.RUNNER_BUILD}`;
  const planNote = (t) => { $("goalNote").textContent = t; };
  $("goalNote").onclick = refreshPlan;
  function renderPlan() {
    setTimeout(renderIvArm, 0);
    const p = load("runner.plan", null);
    if (!p) { $("goalMain").textContent = "Goal unavailable offline — connect once to load it."; return; }
    const g = p.nextRun, nb = g.notBefore ? `<br><span class="lbl">Legs recovered after ${new Date(g.notBefore).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>` : "";
    const up = (p.upcoming || []).filter((u) => u.kind !== g.kind).map((u) => `<li><b>${u.label}</b> (${u.day} day): ${u.text}</li>`).join("");
    $("goalMain").innerHTML = `<div class="gt">${g.type}</div>
      <div class="aim">${g.goalText || g.distanceKm + " km @ " + g.targetPace}</div>
      <div class="ready">Pace ${g.paceRangeText} · HR ≤ ${g.hrCap} · next lift ${g.liftingNext}${nb}</div>
      <details><summary>Why this run</summary>
        ${g.planText ? `<div class="why">${g.planText}</div>` : ""}
        <ul>${g.why.map((w) => `<li>${w}</li>`).join("")}</ul>
        ${up ? `<div class="why" style="margin-top:10px">Other runs this phase</div><ul>${up}</ul>` : ""}
      </details>`;
    const st = p.stats;
    $("logStats").textContent = `${st.km28} km in 28 days · ${st.runsThisWeek}/${st.weeklyTarget} this week`;
    const day = (d) => new Date(d + "T12:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
    $("logHist").innerHTML = p.recent.map((r) => `<li><div><div class="t">${r.name}</div>
      <div class="m">${day(r.date)} · ${fmtT(r.min * 60000)}${r.kcal ? ` · ${r.kcal} kcal` : ""}${r.hr ? ` · ${r.hr} bpm` : ""}</div></div>
      <div class="r"><b>${r.km} km</b><span class="m">${r.pace}</span></div></li>`).join("") || `<li class="empty">No runs logged yet.</li>`;
  }
  let goalHit = false;
  function renderGoal(km, paceNow, ms) {
    const g = goal(); if (!g || type !== "run") { $("goalLive").textContent = ""; $("goalBar").style.width = "0"; return; }
    const byTime = !!g.durationGoalMin, done = byTime ? ms / 60000 / g.durationGoalMin : km / g.distanceKm;
    $("goalBar").style.width = Math.min(100, done * 100) + "%";
    let msg = byTime ? `${Math.max(0, Math.ceil(g.durationGoalMin - ms / 60000))} min to goal` : `${Math.max(0, g.distanceKm - km).toFixed(2)} km to goal`;
    if (paceNow) msg += paceNow < g.paceRange[0] ? " · ease off ⬇" : paceNow > g.paceRange[1] ? " · pick it up ⬆" : " · on pace ✓";
    if (done >= 1) { msg = "🎯 Goal reached!"; if (!goalHit) { goalHit = true; navigator.vibrate?.([300, 150, 300]); } }
    $("goalLive").textContent = msg;
  }

  function renderHist() {
    $("history").innerHTML = load(LS.hist, []).map((r) =>
      `<li><div><div class="t">${r.activity === "walk" ? "Walk" : "Run"} · ${r.distanceKm} km</div>
       <div class="m">${new Date(r.datetime).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${fmtT(r.durationMin * 60000)} · ${fmtP(r.avgPaceMinKm)}/km</div>
       ${segsOf(r).length ? `<details><summary>Pace details</summary>${segTable(segsOf(r))}</details>` : ""}</div>
       <div class="r"><span class="pill ${r.synced ? "ok" : "q"}">${r.synced ? "Synced" : "Queued"}</span></div></li>`).join("") ||
      `<li class="empty">No sessions recorded on this phone yet.</li>`;
  }

  /* ---------- settings ---------- */
  $("btnSettings").onclick = () => { const c = cfg(); $("token").value = c.token || ""; $("repo").value = c.repo; $("branch").value = c.branch; $("weight").value = load(LS.cfg, {}).weightKg || "";
    $("viewMain").classList.add("hidden"); $("viewSettings").classList.remove("hidden"); };
  $("back").onclick = () => { $("viewSettings").classList.add("hidden"); $("viewMain").classList.remove("hidden"); };
  $("save").onclick = () => { save(LS.cfg, { token: $("token").value.trim(), repo: $("repo").value.trim(), branch: $("branch").value.trim(), weightKg: $("weight").value.trim() }); $("back").onclick(); sync(); };
  $("test").onclick = async () => {
    const c = { ...cfg(), token: $("token").value.trim(), repo: $("repo").value.trim() };
    try { const r = await fetch(`https://api.github.com/repos/${c.repo}`, { headers: { Authorization: "Bearer " + c.token } });
      const j = await r.json(); $("testOut").textContent = r.ok ? (j.permissions?.push ? "✅ write access OK" : "⚠️ token can't write") : "❌ " + r.status;
    } catch (e) { $("testOut").textContent = "❌ " + e.message; }
  };

  /* ---------- boot ---------- */
  refreshWeight(); renderPlan(); refreshPlan(); renderVoice();
  // Native app: check for a newer build and offer a one-tap update.
  async function checkUpdate() {
    if (!isNative || !window.RUNNER_BUILD) return;
    try {
      const r = await fetch(`https://api.github.com/repos/${cfg().repo}/releases/tags/runner-android-latest`, { cache: "no-store" });
      const n = +((/build (\d+)/.exec((await r.json()).name || "") || [])[1] || 0);
      if (n > window.RUNNER_BUILD) { $("update").textContent = `⬆ Update available (build ${n}, you have ${window.RUNNER_BUILD}) — tap to install`; $("update").classList.remove("hidden"); }
    } catch {}
  }
  checkUpdate();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && state === "idle") { checkUpdate(); refreshPlan(); } });
  if (!isNative && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
  const live = load(LS.live, null);
  if (live && confirm("An unfinished session was found (app was closed). Resume it?")) {
    s = live; type = live.type; s.segStart = Date.now(); s.last = null; state = "paused";
    startWatch(); tick = setInterval(render, 1000); setButtons(); render();
  } else localStorage.removeItem(LS.live);
  if (!isNative) navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "denied") $("gps").textContent = "Location permission denied — enable it in Settings"; });
  renderHist(); sync();
})();
