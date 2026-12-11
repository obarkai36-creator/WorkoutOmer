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
  function onPos(p) {
    const { latitude: lat, longitude: lon, accuracy, altitude } = p.coords;
    $("gps").textContent = `GPS ±${Math.round(accuracy)} m`;
    if (state !== "running" || accuracy > MAX_ACC_M) return;
    const pt = { lat, lon, t: p.timestamp };
    if (s.last) {
      const d = hav(s.last, pt), dt = (pt.t - s.last.t) / 1000;
      if (d < MIN_STEP_M) return;
      if (dt > 0 && d / dt > MAX_SPEED_MS) { s.last = pt; return; }
      s.distM += d;
      s.recent.push({ d, t: pt.t }); s.recent = s.recent.filter((r) => pt.t - r.t < 30000);
      if (altitude != null && s.lastAlt != null && altitude - s.lastAlt > 1) s.gainM += altitude - s.lastAlt;
      // km splits
      const km = Math.floor(s.distM / 1000);
      if (km > s.splits.length) { const now = movingMs(); s.splits.push(+((now - s.splitStartMs) / 60000).toFixed(2)); s.splitStartMs = now; }
    }
    if (altitude != null) s.lastAlt = altitude;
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
  }
  async function lock() { try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {} }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && state === "running") lock(); });

  function startWatch() {
    if (!("geolocation" in navigator)) { alert("This browser has no GPS access."); return false; }
    watchId = navigator.geolocation.watchPosition(onPos,
      (e) => { $("gps").textContent = e.code === 1 ? "Location permission denied — enable it in Settings" : "GPS error: " + e.message; },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    return true;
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
    s = newSession(); state = "running"; lock();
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
    navigator.geolocation.clearWatch(watchId); clearInterval(tick); wakeLock?.release?.(); wakeLock = null;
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
      source: "omer-runner",
    };
    s = null; setButtons();
    const q = load(LS.q, []); q.push(run); save(LS.q, q);
    const h = load(LS.hist, []); h.unshift({ ...run, synced: false }); save(LS.hist, h.slice(0, 30));
    renderHist(); sync();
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

  function renderHist() {
    $("history").innerHTML = load(LS.hist, []).map((r) =>
      `<li><div><b>${r.activity === "walk" ? "🚶 Walk" : "🏃 Run"}</b> ${r.distanceKm} km · ${fmtP(r.avgPaceMinKm)}/km<br>
       <span class="lbl">${r.datetime.replace("T", " ")} · ${fmtT(r.durationMin * 60000)}</span></div>
       <span class="pill ${r.synced ? "ok" : "q"}">${r.synced ? "synced" : "queued"}</span></li>`).join("") ||
      `<li class="lbl">No sessions yet.</li>`;
  }

  /* ---------- settings ---------- */
  $("btnSettings").onclick = () => { const c = cfg(); $("token").value = c.token || ""; $("repo").value = c.repo; $("branch").value = c.branch;
    $("viewMain").classList.add("hidden"); $("viewSettings").classList.remove("hidden"); };
  $("back").onclick = () => { $("viewSettings").classList.add("hidden"); $("viewMain").classList.remove("hidden"); };
  $("save").onclick = () => { save(LS.cfg, { token: $("token").value.trim(), repo: $("repo").value.trim(), branch: $("branch").value.trim() }); $("back").onclick(); sync(); };
  $("test").onclick = async () => {
    const c = { ...cfg(), token: $("token").value.trim(), repo: $("repo").value.trim() };
    try { const r = await fetch(`https://api.github.com/repos/${c.repo}`, { headers: { Authorization: "Bearer " + c.token } });
      const j = await r.json(); $("testOut").textContent = r.ok ? (j.permissions?.push ? "✅ write access OK" : "⚠️ token can't write") : "❌ " + r.status;
    } catch (e) { $("testOut").textContent = "❌ " + e.message; }
  };

  /* ---------- boot ---------- */
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
  const live = load(LS.live, null);
  if (live && confirm("An unfinished session was found (app was closed). Resume it?")) {
    s = live; type = live.type; s.segStart = Date.now(); s.last = null; state = "paused";
    startWatch(); tick = setInterval(render, 1000); setButtons(); render();
  } else localStorage.removeItem(LS.live);
  navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "denied") $("gps").textContent = "Location permission denied — enable it in Settings"; });
  renderHist(); sync();
})();
