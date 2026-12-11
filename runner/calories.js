/* calories.js — energy expenditure for runs/walks from GPS distance, moving
 * time, elevation gain and body weight. Uses the ACSM metabolic equations,
 * which include an explicit grade (incline) term:
 *   walking:  VO2 = 0.1·v + 1.8·v·grade + 3.5      (ml/kg/min, v in m/min)
 *   running:  VO2 = 0.2·v + 0.9·v·grade + 3.5
 *   kcal      = VO2 · kg / 1000 · 5 · minutes       (≈5 kcal per litre O2)
 * Grade = elevation gain / distance (climbing costs energy; descents are
 * treated as flat, which is the conservative/standard choice).
 * Gait is picked by speed, not by the Run/Walk button: <8.0 km/h → walking
 * equation, otherwise running (ACSM's own guidance). Returns gross kcal and
 * net kcal (gross minus resting 3.5 ml/kg/min, i.e. what the activity added). */
(function (root) {
  function estimateCalories({ distanceKm, durationMin, elevationGainM = 0, weightKg }) {
    if (!(distanceKm > 0 && durationMin > 0 && weightKg > 0)) return null;
    const v = (distanceKm * 1000) / durationMin;                 // m/min
    const grade = Math.min(0.15, Math.max(0, (elevationGainM || 0) / (distanceKm * 1000)));
    const running = v >= 8000 / 60;
    const vo2 = running ? 0.2 * v + 0.9 * v * grade + 3.5 : 0.1 * v + 1.8 * v * grade + 3.5;
    const k = weightKg / 1000 * 5 * durationMin;
    return { kcal: Math.round(vo2 * k), netKcal: Math.round((vo2 - 3.5) * k),
             gait: running ? "running" : "walking", grade: +(grade * 100).toFixed(1), weightKg };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { estimateCalories };
  else root.estimateCalories = estimateCalories;
})(typeof window !== "undefined" ? window : globalThis);
