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
             last: null, lastAlt: null, recent: [], splits: [], splitStartMs: 0 };
  }
  const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  // Native plugins must be registered through @capacitor/core (www/capacitor.js); Capacitor.Plugins alone is empty.
  const reg = (n) => { try { return window.Capacitor.registerPlugin(n); } catch { return null; } };
  const BG = isNative ? reg("BackgroundGeolocation") : null;
  const LN = isNative ? reg("LocalNotifications") : null;
  let bgWatcher = null;

  function onPos(p) {
    const { latitude: lat, longitude: lon, accuracy, altitude, altitudeAccuracy } = p.coords;
    $("gps").textContent = `${BG ? "Background GPS" : "GPS"} ±${Math.round(accuracy)} m`;
    if (state !== "running" || accuracy > MAX_ACC_M) return;
    const pt = { lat, lon, t: p.timestamp };
    if (s.last) {
      const d = hav(s.last, pt), dt = (pt.t - s.last.t) / 1000;
      if (d < MIN_STEP_M) return;
      if (dt > 0 && d / dt > MAX_SPEED_MS) { s.last = pt; return; }
      s.distM += d;
      s.recent.push({ d, t: pt.t }); s.recent = s.recent.filter((r) => pt.t - r.t < 30000);
      // Elevation gain with a 3 m hysteresis so GPS altitude noise doesn't add phantom climbing.
      if (altitude != null && (altitudeAccuracy == null || altitudeAccuracy <= 20)) {
        if (s.lastAlt == null || altitude < s.lastAlt) s.lastAlt = altitude;
        else if (altitude - s.lastAlt >= 3) { s.gainM += altitude - s.lastAlt; s.lastAlt = altitude; }
      }
      // km splits
      const km = Math.floor(s.distM / 1000);
      if (km > s.splits.length) { const now = movingMs(); s.splits.push(+((now - s.splitStartMs) / 60000).toFixed(2)); s.splitStartMs = now; }
    }
    s.last = pt;
    save(LS.live, { ...s, type, state });
  }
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
    renderGoal(km, rd > 20 ? (30 / 60) / (rd / 1000) : null, ms);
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
    s = newSession(); state = "running"; goalHit = false; lock();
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
      source: isNative ? "omer-runner-native" : "omer-runner",
    };
    s = null; setButtons();
    const q = load(LS.q, []); q.push(run); save(LS.q, q);
    const h = load(LS.hist, []); h.unshift({ ...run, synced: false }); save(LS.hist, h.slice(0, 30));
    renderHist(); sync();
    setTimeout(refreshPlan, 120000); // ingest + replan run in CI, then pull the new goal
  };
  document.querySelectorAll("#typeSeg button").forEach((b) => b.onclick = () => {
    type = b.dataset.t; document.querySelectorAll("#typeSeg button").forEach((x) => x.classList.toggle("on", x === b));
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
  const planNote = (t) => { $("goalNote").textContent = t; };
  $("goalNote").onclick = refreshPlan;
  function renderPlan() {
    const p = load("runner.plan", null);
    if (!p) { $("goalMain").textContent = "Goal unavailable offline — connect once to load it."; return; }
    const g = p.nextRun, nb = g.notBefore ? `<br><span class="lbl">Legs recovered after ${new Date(g.notBefore).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>` : "";
    const up = (p.upcoming || []).filter((u) => u.kind !== g.kind).map((u) => `<li><b style="color:var(--fg)">${u.label}</b> (${u.day} day): ${u.text}</li>`).join("");
    $("goalMain").innerHTML = `<b>${g.type}</b> · ${g.goalText || g.distanceKm + " km @ " + g.targetPace}<br>
      <span class="lbl">pace ${g.paceRangeText} · HR ≤ ${g.hrCap} · next lift: ${g.liftingNext}</span>${nb}
      ${g.planText ? `<div style="margin-top:6px;font-size:14px">${g.planText}</div>` : ""}
      <ul>${g.why.map((w) => `<li>${w}</li>`).join("")}</ul>
      ${up ? `<div class="lbl" style="margin-top:8px">Other runs this phase</div><ul>${up}</ul>` : ""}`;
    const st = p.stats;
    $("logStats").textContent = `· ${st.km28} km / 28 d · ${st.runsThisWeek}/${st.weeklyTarget} this week`;
    $("logHist").innerHTML = p.recent.map((r) => `<li><div><b>${/Walk/.test(r.name) ? "🚶" : "🏃"} ${r.name}</b> ${r.km} km · ${r.pace}<br>
      <span class="lbl">${r.date} · ${fmtT(r.min * 60000)}${r.kcal ? ` · ${r.kcal} kcal` : ""}${r.hr ? ` · ${r.hr} bpm` : ""}</span></div></li>`).join("");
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
      `<li><div><b>${r.activity === "walk" ? "🚶 Walk" : "🏃 Run"}</b> ${r.distanceKm} km · ${fmtP(r.avgPaceMinKm)}/km<br>
       <span class="lbl">${r.datetime.replace("T", " ")} · ${fmtT(r.durationMin * 60000)}</span></div>
       <span class="pill ${r.synced ? "ok" : "q"}">${r.synced ? "synced" : "queued"}</span></li>`).join("") ||
      `<li class="lbl">No sessions yet.</li>`;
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
  refreshWeight(); renderPlan(); refreshPlan();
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
