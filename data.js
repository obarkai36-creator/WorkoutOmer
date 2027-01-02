/* =============================================================================
 * data.js — YOUR WORKOUT DATA.
 * -----------------------------------------------------------------------------
 * Two parts:
 *   1) SNAPSHOT  — your current "latest" vs "best" for every tracked exercise,
 *                  grouped by muscle group. Powers the Workload Progress panel
 *                  and program-balance checks. (No dates needed.)
 *   2) WORKOUTS  — actual dated sessions (today + your cardio log). These drive
 *                  muscle fatigue, recovery, next-session timing, and cadence.
 *                  Add each new session here as it happens, newest first.
 *
 * Units: weights in KILOGRAMS (kg), distances in KILOMETERS (km).
 * Dumbbell loads marked "each" in your notes are stored as TOTAL kg moved
 * (e.g. 16kg each -> 32). Within an exercise this never affects latest-vs-best.
 * ========================================================================== */

const ATHLETE = {
  name: "Omer",
  bodyweightKg: 81.00, // most recent weigh-in (see BODYWEIGHT log)
  units: { weight: "kg", distance: "km" },
  weeklyTarget: { strengthSessions: 3, aerobicSessions: 3 }, // PPL + 3 runs (10K plan, 2026-11-27)
};

/* ---- Bodyweight log (newest first) ----------------------------------------
 * Used for relative-strength denominators, bodyweight-exercise load, and the
 * weight trend shown on the Relative Strength panel. */
const BODYWEIGHT = [
  { datetime: "2026-07-28T07:00", kg: 81.00 },
  { datetime: "2026-07-24T09:00", kg: 81.20 },
  { datetime: "2026-07-18T10:00", kg: 81.25 },
  { datetime: "2026-07-17T07:45", kg: 81.55 },
  { datetime: "2026-07-13T00:00", kg: 81.0 },
  { datetime: "2026-07-11T12:10", kg: 80.95 },
  { datetime: "2026-06-20T07:05", kg: 81.4 },
  { datetime: "2026-06-19T07:52", kg: 81.65 },
  { datetime: "2026-06-17T05:30", kg: 80.7 },
  { datetime: "2026-06-16T06:05", kg: 81.75 },
];

/* ---- Sleep log (newest first) ----------------------------------------------
 * Manual entry each morning (no wearable / automatic feed — Health Connect
 * integration is US-only, not accessible yet). Feeds the Sleep panel and the
 * recovery note on the Next Session recommendation. */
const SLEEP = [
  // 2-3 Aug — solid full night, squarely in the 7-9h target band
  { date: "2026-08-03", start: "23:30", end: "06:55", hours: 7.42, note: "squarely in the 7-9h target, no fragmentation" },
  // 1-2 Aug — short night, below the 7-9h target band, late bedtime
  { date: "2026-08-02", start: "01:10", end: "06:55", hours: 5.75, note: "below the 7-9h target, late bedtime, no fragmentation" },
  // 31 Jul-1 Aug — solid full night, squarely in the 7-9h target band
  { date: "2026-08-01", start: "23:30", end: "06:50", hours: 7.33, note: "squarely in the 7-9h target, no fragmentation" },
  // 30-31 Jul — long solid night, squarely in the 7-9h target band
  { date: "2026-07-31", start: "23:15", end: "08:00", hours: 8.75, note: "squarely in the 7-9h target, no fragmentation" },
  // 29-30 Jul — solid full night, squarely in the 7-9h target band
  { date: "2026-07-30", start: "22:50", end: "06:45", hours: 7.92, note: "squarely in the 7-9h target, no fragmentation" },
  // 28-29 Jul — moderate night, a bit short of the 7-9h target band
  { date: "2026-07-29", start: "23:15", end: "05:30", hours: 6.25, note: "a bit short of the 7-9h target, no fragmentation" },
  // 27-28 Jul — solid full night, squarely in the 7-9h target band
  { date: "2026-07-28", start: "23:45", end: "06:55", hours: 7.17, note: "squarely in the 7-9h target, no fragmentation" },
  // 26-27 Jul — solid full night, squarely in the 7-9h target band
  { date: "2026-07-27", start: "23:15", end: "06:30", hours: 7.25, note: "squarely in the 7-9h target, no fragmentation" },
  // 25-26 Jul — moderate night, a bit short of the 7-9h target band
  { date: "2026-07-26", start: "23:45", end: "06:15", hours: 6.5, note: "below the 7-9h target, no fragmentation" },
  // 24-25 Jul — long solid night, squarely in the 7-9h target band
  { date: "2026-07-25", start: "23:45", end: "08:30", hours: 8.75, note: "squarely in the 7-9h target, no fragmentation" },
  // 23-24 Jul — long solid night, just above the 7-9h target band
  { date: "2026-07-24", start: "23:00", end: "08:00", hours: 9, note: "just above the 7-9h target, no fragmentation" },
  // 22-23 Jul — solid full night, squarely in the 7-9h target band
  { date: "2026-07-23", start: "22:50", end: "06:25", hours: 7.58, note: "squarely in the 7-9h target, no fragmentation" },
  // 21-22 Jul — moderate night, a bit short of the 7-9h target band
  { date: "2026-07-22", start: "23:35", end: "05:40", hours: 6.08, note: "below the 7-9h target, no fragmentation" },
  // 20-21 Jul — solid full night, bounce-back after two short nights
  { date: "2026-07-21", start: "22:50", end: "06:30", hours: 7.67, note: "squarely in the 7-9h target, strong bounce-back" },
  // 19-20 Jul — short night, well below the 7-9h target band
  { date: "2026-07-20", start: "01:50", end: "06:30", hours: 4.67, note: "well below the 7-9h target, late bedtime, no fragmentation" },
  // 18-19 Jul — moderate night, a bit short of the 7-9h target band
  { date: "2026-07-19", start: "01:50", end: "08:20", hours: 6.5, note: "below the 7-9h target, late bedtime, no fragmentation" },
  // 17-18 Jul — very long night, just above the 7-9h target band
  { date: "2026-07-18", start: "23:15", end: "09:00", hours: 9.75, note: "just above the 7-9h target, strong recovery" },
  // 16-17 Jul — long solid night, bounce-back after three short nights
  { date: "2026-07-17", start: "22:30", end: "07:20", hours: 8.83, note: "squarely in the 7-9h target, strong bounce-back" },
  // 15-16 Jul — short night, third late bedtime in a row
  { date: "2026-07-16", start: "01:00", end: "06:25", hours: 5.42, note: "below the 7-9h target, late bedtime, no fragmentation" },
  // 14-15 Jul — short night, late bedtime after the buffet day
  { date: "2026-07-15", start: "01:10", end: "06:45", hours: 5.58, note: "below the 7-9h target, late bedtime, no fragmentation" },
  // 13-14 Jul — moderate night, one continuous stretch
  { date: "2026-07-14", start: "23:00", end: "05:20", hours: 6.33, note: "a bit under the 7-9h target, no fragmentation" },
  // 12-13 Jul — solid full night, good recovery after the fragmented night before
  { date: "2026-07-13", start: "22:35", end: "06:30", hours: 7.92, note: "solid full night" },
  // 11-12 Jul — fragmented, very short night (two segments)
  { date: "2026-07-12", start: "02:45", end: "05:03", hours: 1.47, note: "fragmented — two segments (1h15m + 13m)" },
  // 10-11 Jul — long catch-up sleep after the 10 Jul travel day (4:50hr flight, tz +2 shift)
  { date: "2026-07-11", start: "00:30", end: "11:45", hours: 11.25, note: "catch-up sleep post-travel" },
];

/* ---- Muscles -> body section, recovery window, and push/pull role --------- */
const MUSCLES = {
  chest:      { label: "Chest",      section: "Chest",     recoveryHours: 72, role: "push" },
  back:       { label: "Back",       section: "Back",      recoveryHours: 72, role: "pull" },
  shoulders:  { label: "Shoulders",  section: "Shoulders", recoveryHours: 48, role: null   },
  biceps:     { label: "Biceps",     section: "Arms",      recoveryHours: 48, role: "pull" },
  triceps:    { label: "Triceps",    section: "Arms",      recoveryHours: 48, role: "push" },
  forearms:   { label: "Forearms",   section: "Arms",      recoveryHours: 36, role: null   },
  quads:      { label: "Quads",      section: "Legs",      recoveryHours: 72, role: null   },
  hamstrings: { label: "Hamstrings", section: "Legs",      recoveryHours: 72, role: null   },
  glutes:     { label: "Glutes",     section: "Legs",      recoveryHours: 72, role: null   },
  adductors:  { label: "Adductors",  section: "Legs",      recoveryHours: 48, role: null   },
  calves:     { label: "Calves",     section: "Legs",      recoveryHours: 48, role: null   },
  lowerback:  { label: "Lower back", section: "Legs",      recoveryHours: 72, role: null   }, // fatigue only (see `strain`/`impact`): loaded by running, tennis, RDLs
  core:       { label: "Core",       section: "Core",      recoveryHours: 36, role: null   },
  cardio:     { label: "Cardio",     section: "Cardio",    recoveryHours: 36, role: null   },
};

/* Display order for sections across the dashboard. */
const SECTION_ORDER = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Cardio"];

/* ---- Exercise library: which muscles each exercise loads (share 1.0=primary) */
const EXERCISE_LIBRARY = {
  // Chest
  "Bench Press":            { kind: "strength", muscles: { chest: 1.0, triceps: 0.4, shoulders: 0.3 } },
  "Standing Cable Chest Press": { kind: "strength", muscles: { chest: 1.0, triceps: 0.4, shoulders: 0.3 } }, // dual adjustable pulley, handles at chest height
  "Dumbbell Bench Press":   { kind: "strength", muscles: { chest: 1.0, triceps: 0.4, shoulders: 0.3 } },
  "Incline Bench Press":    { kind: "strength", muscles: { chest: 1.0, shoulders: 0.4, triceps: 0.4 } },
  "Incline Smith Machine Press": { kind: "strength", muscles: { chest: 1.0, shoulders: 0.4, triceps: 0.4 } },
  "Incline Dumbbell Bench Press": { kind: "strength", muscles: { chest: 1.0, shoulders: 0.4, triceps: 0.4 } },
  "Decline Bench Press":    { kind: "strength", muscles: { chest: 1.0, triceps: 0.4 } },
  "Incline Pec Fly":        { kind: "strength", muscles: { chest: 1.0, shoulders: 0.2 } },
  "Narrow Push-Ups":        { kind: "strength", bodyweight: true, muscles: { chest: 0.7, triceps: 0.7 } },
  "Dumbbell Pec Fly":       { kind: "strength", muscles: { chest: 1.0 } },
  "Pec Fly Machine":        { kind: "strength", muscles: { chest: 1.0 } },
  "Chest Press Machine":    { kind: "strength", muscles: { chest: 1.0, triceps: 0.4, shoulders: 0.3 } },

  // Back
  "Diverging Seated Row":   { kind: "strength", muscles: { back: 1.0, biceps: 0.4 } },
  "Low Row":                { kind: "strength", muscles: { back: 1.0, biceps: 0.4 } },
  "Row Machine":            { kind: "strength", muscles: { back: 1.0, biceps: 0.4 } }, // hotel-gym substitute for Diverging Seated Row / Low Row (same credit shape)
  "Lat Pulldown (Triangle)":{ kind: "strength", muscles: { back: 1.0, biceps: 0.4 } },
  // Standard wide-grip lat pulldown (straight bar, wide overhand grip) — NOT
  // equivalent to the Triangle/close-neutral-grip attachment above: the wider
  // grip biases the movement toward the lats and reduces elbow-flexion
  // leverage, so it recruits less biceps than the close-grip Triangle variant.
  // Added to the rotation 2026-09-18 (not yet logged — SNAPSHOT row/history
  // will appear the first time it's actually performed).
  "Lat Pulldown (Wide Grip)": { kind: "strength", muscles: { back: 1.0, biceps: 0.2 } },
  "Reverse Incline DB Row": { kind: "strength", muscles: { back: 1.0, shoulders: 0.3, biceps: 0.3 } },
  "Dumbbell Pullover":      { kind: "strength", muscles: { back: 1.0, chest: 0.4 } },
  "Dead Hang":              { kind: "strength", iso: true, bodyweight: true, muscles: { forearms: 1.0, back: 0.3 } },

  // Shoulders
  "Converging Shoulder Press":{ kind: "strength", muscles: { shoulders: 1.0, triceps: 0.4 } },
  "Dumbbell Shoulder Press":{ kind: "strength", muscles: { shoulders: 1.0, triceps: 0.4 } },
  "Lateral Raises":         { kind: "strength", muscles: { shoulders: 1.0 } },
  "Seated Lateral Raises":  { kind: "strength", muscles: { shoulders: 1.0 } },
  "Low-to-High Cable Press": { kind: "strength", muscles: { chest: 1.0, shoulders: 0.4, triceps: 0.4 } }, // dual pulley, low anchors — upper chest
  "Mid Cable Fly":          { kind: "strength", muscles: { chest: 1.0, shoulders: 0.2 } }, // dual pulley at chest height
  "Cable Shoulder Press":   { kind: "strength", muscles: { shoulders: 1.0, triceps: 0.4 } },
  "Cable Lateral Raise":    { kind: "strength", muscles: { shoulders: 1.0 } }, // single-arm, low pulley
  "Overhead Cable Triceps Extension": { kind: "strength", muscles: { triceps: 1.0 } }, // rope, facing away
  "Cable Front Raise":      { kind: "strength", muscles: { shoulders: 1.0 } },
  "Machine Incline Press":  { kind: "strength", muscles: { chest: 1.0, shoulders: 0.4, triceps: 0.4 } }, // multi-press machine, incline setting
  "Machine Shoulder Press": { kind: "strength", muscles: { shoulders: 1.0, triceps: 0.4 } }, // multi-press machine, overhead setting
  "V-Bar Triceps Pushdown": { kind: "strength", muscles: { triceps: 1.0 } }, // V-shaped (triceps) bar on the high pulley, added 2026-12-23
  "Cable Bar Pushdown":     { kind: "strength", muscles: { triceps: 1.0 } }, // short straight ("mini") bar on cable
  "Front Raises":           { kind: "strength", muscles: { shoulders: 1.0 } },
  "Rear Delt Machine":      { kind: "strength", muscles: { shoulders: 1.0, back: 0.3 } },
  "Shoulder Shrugs":        { kind: "strength", muscles: { shoulders: 0.7, back: 0.4 } },
  "Farmer's Hold":          { kind: "strength", iso: true, muscles: { forearms: 1.0, shoulders: 0.4 } },
  "Cable Face Pull":        { kind: "strength", muscles: { shoulders: 1.0, back: 0.3 } }, // hotel-gym substitute for Rear Delt Machine (same credit shape)

  // Triceps (Arms)
  "Flat DB Triceps Extension":        { kind: "strength", muscles: { triceps: 1.0 } },
  "Seated Dips":                      { kind: "strength", muscles: { triceps: 1.0, chest: 0.4, shoulders: 0.3 } },
  "Triceps Extension Machine":        { kind: "strength", muscles: { triceps: 1.0 } },
  "Rope Cable Extension":             { kind: "strength", muscles: { triceps: 1.0 } },
  "Single-Hand DB Triceps Extension": { kind: "strength", muscles: { triceps: 1.0 } },
  "Overhead DB Triceps Extension":    { kind: "strength", muscles: { triceps: 1.0 } },

  // Biceps / Forearms (Arms)
  "Incline Hammer Curl":    { kind: "strength", muscles: { biceps: 1.0, forearms: 0.4 } },
  "Incline DB Curl":        { kind: "strength", muscles: { biceps: 1.0 } },
  "Hammer Curl":            { kind: "strength", muscles: { biceps: 1.0, forearms: 0.4 } },
  "Preacher Curl":          { kind: "strength", muscles: { biceps: 1.0 } },
  "EZ Bar Curl":            { kind: "strength", muscles: { biceps: 1.0 } },
  "Biceps Curl Machine":    { kind: "strength", muscles: { biceps: 1.0 } },
  "Half Curl":              { kind: "strength", muscles: { biceps: 1.0 } },
  "Cable Curl":             { kind: "strength", muscles: { biceps: 1.0 } }, // hotel-gym substitute for Biceps Curl Machine
  "Pull-Ups (Bodyweight)":  { kind: "strength", bodyweight: true, muscles: { back: 1.0, biceps: 0.4, forearms: 0.2 } }, // added 2026-12-04; vertical pull, lat-dominant
  "Low Pulley Bar Curl":    { kind: "strength", muscles: { biceps: 1.0, forearms: 0.1 } }, // added 2026-12-04; straight-bar attachment on the low pulley
  "Low Pulley Biceps Curl": { kind: "strength", muscles: { biceps: 1.0 } }, // distinct low-pulley cable curl station, not the Biceps Curl Machine
  "Forearm Twists":         { kind: "strength", muscles: { forearms: 1.0 } },

  // Calves (Legs)
  "Calf Raises Machine":            { kind: "strength", muscles: { calves: 1.0 } }, // seated, bent-knee machine (per user 2026-11-14) -> soleus bias
  "Standing Calf Raises (Frame)":   { kind: "strength", muscles: { calves: 1.0 } },
  "Dumbbell Calf Raise":            { kind: "strength", muscles: { calves: 1.0 } },

  // Legs
  "Leg Press":              { kind: "strength", muscles: { quads: 1.0, glutes: 0.5, hamstrings: 0.3 } },
  "Angled Leg Press":       { kind: "strength", muscles: { quads: 1.0, glutes: 0.5 } },
  "Hack Squat":             { kind: "strength", muscles: { quads: 1.0, glutes: 0.4 }, strain: { lowerback: 0.3 } },
  "Leg Extensions":         { kind: "strength", muscles: { quads: 1.0 } },
  "Heels-Elevated Goblet Squat": { kind: "strength", muscles: { quads: 1.0, glutes: 0.3, core: 0.2 }, strain: { lowerback: 0.3 } }, // added 2026-12-12: DB quad-biased sub for Leg Extensions (heels on plate/wedge, upright torso, knees forward)
  "Single-Leg Extensions":  { kind: "strength", muscles: { quads: 1.0 } },
  "Leg Curls":              { kind: "strength", muscles: { hamstrings: 1.0 } },
  "Outer Thigh":            { kind: "strength", muscles: { glutes: 0.8, quads: 0.2 } },
  "Inner Thigh":            { kind: "strength", muscles: { adductors: 1.0 } },
  "Glute Extension":        { kind: "strength", muscles: { glutes: 1.0, hamstrings: 0.4 } },
  "Dumbbell RDL":           { kind: "strength", muscles: { hamstrings: 1.0, glutes: 0.6, back: 0.3 }, strain: { lowerback: 0.7 } },
  "Dumbbell Sumo Squat":    { kind: "strength", muscles: { glutes: 1.0, quads: 0.7, adductors: 0.5 }, strain: { lowerback: 0.4 } },
  "Hip Thrust":             { kind: "strength", muscles: { glutes: 1.0, hamstrings: 0.4 }, strain: { lowerback: 0.2 } },
  "Glute Bridge":           { kind: "strength", bodyweight: true, muscles: { glutes: 1.0 } },

  // Core
  "Plank":                  { kind: "strength", iso: true, bodyweight: true, muscles: { core: 1.0 } },
  "VKR":                    { kind: "strength", bodyweight: true, muscles: { core: 1.0 } },
  "VKR to Sides":           { kind: "strength", bodyweight: true, muscles: { core: 1.0 } },
  "Stretching / Mobility (rehab)": { kind: "mobility", iso: true, muscles: {} },

  // Added 2026-11-12 to close PPL coverage gaps (catalog-ready, not yet logged)
  "Back Extension (45°)":   { kind: "strength", bodyweight: true, muscles: { back: 0.6, glutes: 0.6, hamstrings: 0.5 }, strain: { lowerback: 0.8 } }, // spinal erectors
  "Prone Y-Raise":          { kind: "strength", muscles: { back: 0.7, shoulders: 0.6 } }, // lower/mid traps
  "Cable External Rotation":{ kind: "strength", muscles: { shoulders: 1.0 } }, // rotator cuff (infraspinatus/teres minor)
  "Hanging Knee Raise":     { kind: "strength", bodyweight: true, muscles: { core: 1.0 } }, // lower abs / hip flexion
  "Cable Crunch":           { kind: "strength", muscles: { core: 1.0 } }, // loaded spinal flexion (rectus)
  "Pallof Press":           { kind: "strength", muscles: { core: 1.0 } }, // anti-rotation (obliques)
  "Side Plank":             { kind: "strength", iso: true, bodyweight: true, muscles: { core: 1.0 } }, // lateral (obliques/QL)
  "Dead Bug":               { kind: "strength", bodyweight: true, muscles: { core: 1.0 } }, // anti-extension / deep core
  "Bird Dog":               { kind: "strength", bodyweight: true, muscles: { core: 1.0, glutes: 0.3 } }, // back of the core
  "Slow Bicycle Crunch":    { kind: "strength", bodyweight: true, muscles: { core: 1.0 } }, // flexion + rotation
  "Standing Cross-Body Knee Drive": { kind: "strength", bodyweight: true, muscles: { core: 1.0 } }, // standing obliques

  // Cardio. `muscles` feeds training load (ACWR) only. Muscle fatigue uses `impact`: % of a
  // hard lifting session per HOUR at RPE 6, because minutes × RPE and kg × reps are different
  // units (an hour of tennis used to read as ~1% of a leg day). `family` marks high-impact
  // activities: the first one in 3 weeks hits harder and takes 1.5× as long to recover.
  "Outdoor Run":            { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.3, calves: 0.3 }, family: "run", impact: { calves: 85, quads: 65, hamstrings: 60, glutes: 50, lowerback: 30, adductors: 25 } },
  "Long Run":               { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.3, calves: 0.3 }, family: "run", impact: { calves: 85, quads: 65, hamstrings: 60, glutes: 50, lowerback: 30, adductors: 25 } },
  "Rehabilitation Run":     { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.2, calves: 0.2 }, family: "run", impact: { calves: 85, quads: 65, hamstrings: 60, glutes: 50, lowerback: 30, adductors: 25 } },
  "Incline Walk":           { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.2, calves: 0.2 }, impact: { calves: 35, glutes: 25, hamstrings: 20, quads: 15, lowerback: 8 } },
  "Treadmill Run":          { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.3, calves: 0.3 }, family: "run", impact: { calves: 85, quads: 65, hamstrings: 60, glutes: 50, lowerback: 30, adductors: 25 } },
  "Outdoor Walk":           { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.2, calves: 0.2 }, impact: { calves: 18, quads: 12, hamstrings: 10, glutes: 10, lowerback: 5 } },
  "Stationary Bike":        { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.4 }, impact: { quads: 45, glutes: 25, hamstrings: 15, calves: 10 } },
  "Tennis":                 { kind: "aerobic", muscles: { cardio: 1.0, quads: 0.4, calves: 0.4, forearms: 0.2, core: 0.2 }, family: "racket", impact: { calves: 80, hamstrings: 70, quads: 65, lowerback: 65, glutes: 60, adductors: 55, forearms: 30, shoulders: 25, core: 25 } }, // added 2026-12-30; no distance
};

/* ---- SORENESS — how the user says they feel (newest first) -----------------
 * { at, muscles: { key: % }, note }. Scale: mild 35, moderate 55, very sore 75, barely
 * able to train 90; 0 = "feels fine". The newest report for a muscle overrides the
 * model at that moment, then fades over the muscle's recovery window; later sessions add on top. */
const SORENESS = [
  { at: "2027-01-01T10:45", muscles: { calves: 75, hamstrings: 75, lowerback: 75 }, note: "still very sore two days after tennis" },
];

/* ---- PROGRAM — Push / Pull / Legs + Cardio (adopted 2026-11-12) -----------
 * 4 sessions/week (each day once), 60-75 min, 1-2 alternating core exercises
 * appended to every session; arms folded into Push (triceps) / Pull (biceps,
 * forearms). Each day is a list of SLOTS — one anatomical region per slot —
 * with the existing exercises that train it ("options"). The engine rotates
 * through a slot's options (least-recently-performed first) so every region
 * of every muscle gets hit over successive weeks. `optional` slots fill the
 * session up to its target exercise count when time allows.
 * Region rationale (EMG / hypertrophy literature summary):
 *  - Chest: incline press biases the clavicular (upper) head; flat press the
 *    sternal (mid); decline/dips the costal (lower) fibres; flys load the pec
 *    in the lengthened position.
 *  - Delts: overhead press = anterior (front raises redundant once pressing);
 *    lateral raises = lateral head (the only real side-delt driver); rear
 *    delt fly / face pull = posterior (pull day).
 *  - Triceps: overhead extensions stretch the long head (it crosses the
 *    shoulder); pushdowns/machine bias the lateral + medial heads.
 *  - Back: vertical pulls = lat width; horizontal rows = mid-back thickness
 *    (rhomboids/mid traps); pullover = lats in the stretched position; shrugs
 *    = upper traps.
 *  - Biceps: incline curls stretch the long head; preacher/EZ bias the short
 *    head; hammer curls hit brachialis/brachioradialis.
 *  - Legs: squat-pattern = quads; extensions = rectus femoris; RDL = hamstrings
 *    via hip extension; leg curl = hamstrings via knee flexion (both needed);
 *    hip thrust = glute max; abduction = glute med; adduction = adductors;
 *    straight-knee calf raise = gastrocnemius.
 * Gaps closed 2026-11-12 by adding Back Extension
 * (erectors), Prone Y-Raise (lower traps), Cable External Rotation (rotator
 * cuff) and five core movements covering flexion, anti-extension,
 * anti-rotation and lateral flexion. */
/* 10K goal (set 2026-11-27): 60-65 min (~6:00-6:30/km) by end of Feb 2027.
 * Runs ride on the 4-session week: easy run after Push, quality run after
 * Pull (legs fresh), long run on the Cardio day; Legs day has no run. Every
 * 4th week is lighter (recovery). */
const RUN_PLAN = {
  next: { kind: "long", since: "2026-12-28", note: "moved from Sat 2 Jan, legs and lower back sore after tennis; start only once they feel loose", day: "Cardio", date: "2027-01-04" }, // forces the next run (site day + runner app) until any run is logged after `since`; optional `date`
  skip: { day: "Pull", until: "2027-01-01" }, // per user 2026-12-31: no intervals on the 1 Jan Pull (long run next day)
  goal: "10K in 60-65 min (~6:00-6:30/km) by end of Feb 2027",
  start: "2026-11-28",
  // First session of each run type = baseline test (shown until one is logged).
  baseline: {
    easy: { text: "BASELINE: 30 min continuous at conversational pace (~7:00-7:30/km); walk only if needed — log distance + any walk breaks", plan: "?km*30min easy" },
    quality: { text: "BASELINE: 10 min easy warm-up, then 2 km at a hard-but-steady effort (time it), 5 min easy cool-down — sets your race-pace estimate", plan: "2km*?min (TT) +10min WU/5min CD" },
    long: { text: "BASELINE: as far as you can continuously up to 6 km at ~7:00/km (stop at 6 km) — log distance, time, and where you first needed to walk", plan: "?km*?min continuous" },
  },
  phases: [
    { name: "Base", until: "2026-12-21",
      easy: { text: "Easy run 25-30 min, conversational (~7:00-7:30/km); walk breaks OK", plan: "?km*25-30min easy" },
      quality: { text: "Run/walk 6-8 × (2 min run / 1 min walk)", plan: "?km*run/walk 6-8×(2/1)" },
      long: { text: "Long run outdoors, easy 6:40-7:00/km: 5.5 km next, +0.5 km/week (5 km continuous done 12-11). Walk breaks OK; stop if the right shin hurts (>3/10)", plan: "5.5km*6:40-7:00/km" } }, // updated 2026-12-11 after 5 km in 33:12
    { name: "Build", until: "2027-01-18",
      easy: { text: "Easy run 30-35 min continuous", plan: "?km*30-35min easy" },
      quality: { text: "Intervals: 5 × 3 min at ~6:00/km, 2 min easy jog between", plan: "?km*5×3min@6:00" },
      long: { text: "Long run 6.5 km at 6:45-7:00/km (6 km done 12-25; +0.5 km/week up to 7.5 km)", plan: "6.5km*6:45-7:00/km" } },
    { name: "Specific", until: "2027-02-15",
      easy: { text: "Easy run 35-40 min", plan: "?km*35-40min easy" },
      quality: { text: "Alternate weeks: tempo 20-25 min at ~6:15/km, or 6 × 800 m at ~5:40/km", plan: "?km*tempo 20-25min@6:15" },
      long: { text: "Long run 8 → 10 km at 6:45-7:00/km", plan: "8-10km*6:45-7:00/km" } },
    { name: "Taper", until: "2027-02-28",
      easy: { text: "Easy run 25-30 min", plan: "?km*25-30min easy" },
      quality: { text: "5 km at goal pace (~6:15/km)", plan: "5km*@6:15" },
      long: { text: "Race: 10 km, target 60-65 min (start ~6:20/km, finish strong)", plan: "10km*60-65min" } },
  ],
};

const PROGRAM = {
  name: "Push / Pull / Legs + Cardio",
  adopted: "2026-11-12",
  sessionsPerWeek: 4,
  queue: { since: "2026-12-31", order: ["Pull", "Cardio", "Legs"] }, // per user 2026-12-31: Pull (likely Fri 1 Jan), Cardio on Mon 4 Jan (moved from Sat, sore after tennis), then Legs
  targetExercises: 6, // trimmed 8 -> 6 on 2026-11-27 (per user) to make room for the 10K plan runs; 1 core + the run on Push/Pull
  coreRotation: [["Plank"], ["Hanging Knee Raise"], ["Pallof Press"], ["VKR"], ["Cable Crunch"], ["Side Plank"], ["VKR to Sides"], ["Dead Bug"], ["Bird Dog"], ["Slow Bicycle Crunch"], ["Standing Cross-Body Knee Drive"]], // 1 per session since 2026-11-27 (10K plan)
  days: {
    Push: { run: "easy", slots: [
      { region: "Chest — upper (clavicular head)", options: ["Incline Bench Press", "Incline Smith Machine Press", "Incline Dumbbell Bench Press", "Low-to-High Cable Press", "Machine Incline Press"] },
      { region: "Chest — mid (sternal head)", options: ["Bench Press", "Dumbbell Bench Press", "Chest Press Machine", "Standing Cable Chest Press"] },
      { region: "Chest — stretch / adduction", options: ["Incline Pec Fly", "Pec Fly Machine", "Dumbbell Pec Fly", "Mid Cable Fly"], optional: true },
      { region: "Front delts (overhead press)", options: ["Dumbbell Shoulder Press", "Converging Shoulder Press", "Cable Shoulder Press", "Machine Shoulder Press"] },
      { region: "Side delts", options: ["Lateral Raises", "Seated Lateral Raises", "Cable Lateral Raise"] },
      { region: "Triceps — long head (overhead)", options: ["Overhead DB Triceps Extension", "Single-Hand DB Triceps Extension", "Flat DB Triceps Extension", "Overhead Cable Triceps Extension"] },
      { region: "Triceps — lateral/medial heads", options: ["Rope Cable Extension", "Triceps Extension Machine", "Cable Bar Pushdown", "V-Bar Triceps Pushdown"] },
      { region: "Chest — lower (costal fibres)", options: ["Decline Bench Press", "Seated Dips", "Narrow Push-Ups"], optional: true },
      { region: "Front delts (isolation)", options: ["Front Raises", "Cable Front Raise"], optional: true },
    ] },
    Pull: { run: "quality", slots: [
      { region: "Lats — width (vertical pull)", options: ["Lat Pulldown (Wide Grip)", "Lat Pulldown (Triangle)", "Pull-Ups (Bodyweight)"] },
      { region: "Mid back — thickness (horizontal row)", options: ["Diverging Seated Row", "Low Row", "Row Machine"] },
      { region: "Upper back — chest-supported row", options: ["Reverse Incline DB Row"], optional: true },
      { region: "Rear delts", options: ["Rear Delt Machine", "Cable Face Pull"] },
      { region: "Biceps — long head (stretched)", options: ["Incline DB Curl", "Incline Hammer Curl"] },
      { region: "Biceps — short head", options: ["Preacher Curl", "EZ Bar Curl", "Biceps Curl Machine", "Cable Curl", "Low Pulley Biceps Curl", "Low Pulley Bar Curl", "Half Curl"] },
      { region: "Brachialis / forearms", options: ["Hammer Curl", "Forearm Twists"], optional: true },
      { region: "Lower / mid traps", options: ["Prone Y-Raise"] },
      { region: "Lats — stretch (pullover)", options: ["Dumbbell Pullover"], optional: true },
      { region: "Rotator cuff (external rotation)", options: ["Cable External Rotation"], optional: true },
      { region: "Upper traps", options: ["Shoulder Shrugs"], optional: true },
      { region: "Grip", options: ["Dead Hang", "Farmer's Hold"], optional: true },
    ] },
    Legs: { slots: [
      { region: "Quads — compound", options: ["Hack Squat", "Leg Press", "Angled Leg Press"] },
      { region: "Hamstrings — hip hinge", options: ["Dumbbell RDL"] },
      { region: "Quads — rectus femoris (extension)", options: ["Leg Extensions", "Heels-Elevated Goblet Squat"] }, // Single-Leg Extensions dropped 2026-11-21 (uncomfortable, per user),
      { region: "Hamstrings — knee flexion", options: ["Leg Curls"] },
      { region: "Glutes — max", options: ["Hip Thrust", "Glute Extension", "Glute Bridge"] },
      { region: "Calves — gastrocnemius", options: ["Dumbbell Calf Raise", "Standing Calf Raises (Frame)"] },
      { region: "Calves — soleus (bent knee)", options: ["Calf Raises Machine"], optional: true },
      { region: "Adductors / glute med (alternate)", options: ["Inner Thigh", "Outer Thigh", "Dumbbell Sumo Squat"], optional: true },
      { region: "Lower back — spinal erectors", options: ["Back Extension (45°)"], optional: true },
    ] },
    Cardio: { cardio: true, run: "long", options: ["Outdoor Run", "Treadmill Run"], note: "Long run (10K plan)." },
  },
};

/* ---- SNAPSHOT — latest vs best for every tracked lift ----------------------
 * Each rec is { sets, reps, weight } (uniform), or { scheme: [...] } for mixed
 * set/rep schemes, or { sets, seconds, weight } for timed holds (iso: true).
 * `text` keeps your original notation for display.
 */
const SNAPSHOT = [
  // ---- Chest ----
  { name: "Bench Press",         section: "Chest", bar: 20, latest: { sets: 3, reps: 11, weight: 75, text: "27.5kg each side + 20kg bar × 3×11 (new PR)" }, best: { sets: 3, reps: 11, weight: 75, text: "27.5kg each side + 20kg bar × 3×11" } },
  { name: "Dumbbell Bench Press", section: "Chest", latest: { sets: 3, reps: 8, weight: 52, text: "26kg each × 3×8 (+2kg step-up, heaviest yet; not a PR by est. 1RM)" }, best: { sets: 4, reps: 12, weight: 48, text: "24kg each × 4×12" } },
  { name: "Incline Bench Press", section: "Chest", bar: 20, latest: { sets: 3, reps: 6, weight: 70, text: "25kg each side + 20kg bar × 3×6 (below best)" }, best: { sets: 4, reps: 7, weight: 72.5, text: "26.25kg each side + 20kg bar × 4×7" } },
  { name: "Incline Smith Machine Press", section: "Chest", latest: { sets: 4, reps: 8, weight: 40, text: "20kg each side × 4×8 (plates only — Smith bar weight not counted; first logged)" }, best: { sets: 4, reps: 8, weight: 40, text: "20kg each side × 4×8 (plates only)" } },
  { name: "Incline Dumbbell Bench Press", section: "Chest", latest: { sets: 1, reps: 10, weight: 48, text: "24kg each × 1×10 (abbreviated, 1 set only)" }, best: { sets: 4, reps: 11, weight: 48, text: "24kg each × 4×11" } },
  { name: "Decline Bench Press", section: "Chest", bar: 20, latest: { sets: 4, reps: 7, weight: 72.5, text: "26.25kg each side + 20kg bar × 4×7 (new PR)" }, best: { sets: 4, reps: 7, weight: 72.5, text: "26.25kg each side + 20kg bar × 4×7" } },
  { name: "Incline Pec Fly",     section: "Chest", latest: { sets: 4, reps: 8, weight: 40, text: "20kg each × 4×8 (new PR, as suggested)" }, best: { sets: 4, reps: 8, weight: 40, text: "20kg each × 4×8" } },
  { name: "Narrow Push-Ups",     section: "Chest", latest: { sets: 4, reps: 10, weight: 81.00, text: "BW × 4×10" }, best: { sets: 4, reps: 10, weight: 81.00, text: "BW × 4×10" } },
  { name: "Dumbbell Pec Fly",    section: "Chest", latest: { sets: 4, reps: 7, weight: 36, text: "18kg each × 4×7" }, best: { sets: 4, reps: 8, weight: 32, text: "16kg each × 4×8" } },
  { name: "Pec Fly Machine",     section: "Chest", latest: { sets: 3, reps: 6, weight: 73, text: "73kg × 3×6 (deload)" }, best: { sets: 3, reps: 8, weight: 84, text: "84kg × 3×8" } },
  { name: "Chest Press Machine", section: "Chest", latest: { sets: 4, reps: 8, weight: 77, text: "77kg × 4×8 (new PR)" }, best: { sets: 4, reps: 8, weight: 77, text: "77kg × 4×8" } },

  // ---- Back ----
  { name: "Diverging Seated Row",    section: "Back", latest: { sets: 4, reps: 8, weight: 100, text: "100kg × 4×8 (repeat; not a PR by est. 1RM)" }, best: { sets: 4, reps: 12, weight: 97, text: "97kg × 4×12" } },
  { name: "Pull-Ups (Bodyweight)", section: "Back", latest: { sets: 3, reps: 6, weight: 81.1, text: "BW × 3×6 (new PR)" }, best: { sets: 3, reps: 6, weight: 81.1, text: "BW × 3×6" } },
  { name: "Low Row", section: "Back", latest: { sets: 3, reps: 12, weight: 79, text: "79kg × 3×12 (3 sets vs 4 at best)" }, best: { sets: 4, reps: 12, weight: 79, text: "79kg × 4×12" } },
  { name: "Row Machine",             section: "Back", latest: { sets: 4, reps: 8, weight: 85.5, text: "85.5kg × 4×8 (hotel gym, first logged)" }, best: { sets: 4, reps: 8, weight: 85.5, text: "85.5kg × 4×8" } },
  { name: "Lat Pulldown (Triangle)", section: "Back", latest: { sets: 3, reps: 10, weight: 77, text: "77kg × 3×10 (new PR)" }, best: { sets: 3, reps: 10, weight: 77, text: "77kg × 3×10" } },
  { name: "Lat Pulldown (Wide Grip)", section: "Back", latest: { sets: 3, reps: 6, weight: 79, text: "79kg × 3×6" }, best: { sets: 3, reps: 10, weight: 75, text: "75kg × 3×10" } },
  { name: "Reverse Incline DB Row", section: "Back", latest: { sets: 4, reps: 8, weight: 56, text: "28kg each × 4×8 (heaviest; not a PR by est. 1RM)" }, best: { sets: 4, reps: 12, weight: 52, text: "26kg each × 4×12" } },
  { name: "Dumbbell Pullover",       section: "Back", latest: { sets: 4, reps: 11, weight: 22.5, text: "22.5kg × 4×11 (ties best)" }, best: { sets: 4, reps: 11, weight: 22.5, text: "22.5kg × 4×11" } },
  { name: "Dead Hang",               section: "Back", iso: true, latest: { sets: 1, seconds: 45, weight: 81.7, text: "BW × 1×45s (new PR)" }, best: { sets: 1, seconds: 45, weight: 81.7, text: "BW × 1×45s" } }, // single hang permanently since 2026-12-22 (per user); old 3-set best was 35s + 30s + 25s

  // ---- Shoulders ----
  { name: "Converging Shoulder Press", section: "Shoulders", latest: { sets: 3, reps: 9, weight: 79, text: "79kg × 3×9 (new PR)" }, best: { sets: 3, reps: 9, weight: 79, text: "79kg × 3×9" } },
  { name: "Dumbbell Shoulder Press",   section: "Shoulders", latest: { sets: 3, reps: 12, weight: 40, text: "20kg each × 3×12 (new PR, as suggested)" }, best: { sets: 3, reps: 12, weight: 40, text: "20kg each × 3×12" } },
  { name: "Lateral Raises",            section: "Shoulders", latest: { sets: 4, reps: 10, weight: 32, text: "16kg each × 4×10 (new PR, as suggested)" }, best: { sets: 4, reps: 10, weight: 32, text: "16kg each × 4×10" } },
  { name: "Seated Lateral Raises",     section: "Shoulders", latest: { sets: 4, reps: 10, weight: 24, text: "12kg each × 4×10" }, best: { sets: 4, reps: 7, weight: 28, text: "14kg each × 4×7" } },
  { name: "Front Raises",              section: "Shoulders", latest: { sets: 4, reps: 11, weight: 18, text: "18kg DB × 4×11 (new PR, as suggested)" }, best: { sets: 4, reps: 11, weight: 18, text: "18kg DB × 4×11" } },
  { name: "Rear Delt Machine",         section: "Shoulders", latest: { sets: 3, reps: 10, weight: 73, text: "73kg × 3×10 (ties best)" }, best: { sets: 3, reps: 10, weight: 73, text: "73kg × 3×10" } },
  { name: "Shoulder Shrugs",           section: "Shoulders", latest: { sets: 3, reps: 11, weight: 52, text: "26kg each × 3×11 (new PR, as suggested)" }, best: { sets: 3, reps: 11, weight: 52, text: "26kg each × 3×11" } },
  { name: "Farmer's Hold",             section: "Shoulders", iso: true, latest: { sets: 4, seconds: 40, weight: 48, text: "24kg each × 4×40s (ties best)" }, best: { sets: 4, seconds: 40, weight: 48, text: "24kg each × 4×40s" } },
  { name: "Low Pulley Bar Curl", section: "Arms", latest: { sets: 4, reps: 8, weight: 46, text: "46kg × 4×8 (first logged)" }, best: { sets: 4, reps: 8, weight: 46, text: "46kg × 4×8" } },
  { name: "Cable External Rotation", section: "Shoulders", latest: { sets: 4, reps: 9, weight: 9, text: "9kg × 4×9 each side (new PR)" }, best: { sets: 4, reps: 9, weight: 9, text: "9kg × 4×9 each side" } },
  { name: "Cable Face Pull", section: "Shoulders", latest: { sets: 4, reps: 10, weight: 50, text: "50kg × 4×10 (new PR)" }, best: { sets: 4, reps: 10, weight: 50, text: "50kg × 4×10" } },

  // ---- Arms: Triceps ----
  { name: "Flat DB Triceps Extension",        section: "Arms", latest: { sets: 4, reps: 6, weight: 35, text: "17.5kg each × 4×6" }, best: { sets: 4, reps: 6, weight: 35, text: "17.5kg each × 4×6" } },
  { name: "Overhead DB Triceps Extension", section: "Arms", latest: { sets: 4, reps: 8, weight: 22, text: "22kg × 4×8 (heavier, fewer reps)" }, best: { sets: 4, reps: 12, weight: 20, text: "20kg × 4×12" } },
  { name: "Seated Dips", section: "Arms", latest: { sets: 3, reps: 8, weight: 104, text: "104kg × 3×8 (new PR)" }, best: { sets: 3, reps: 8, weight: 104, text: "104kg × 3×8" } },
  { name: "Triceps Extension Machine",        section: "Arms", latest: { sets: 2, reps: 7, weight: 41, text: "41kg × 2×7 (to failure, end of session)" }, best: { sets: 3, reps: 8, weight: 41, text: "41kg × 3×8" } },
  { name: "Rope Cable Extension", section: "Arms", latest: { sets: 3, reps: 6, weight: 77, text: "77kg × 3×6 (heavier, fewer reps)" }, best: { sets: 4, reps: 8, weight: 75, text: "75kg × 4×8" } },
  { name: "Single-Hand DB Triceps Extension", section: "Arms", latest: { sets: 4, reps: 5, weight: 21, text: "21kg each × 4×5 (new PR, heavier)" }, best: { sets: 4, reps: 5, weight: 21, text: "21kg each × 4×5" } },

  // ---- Arms: Biceps / Forearms ----
  { name: "Incline Hammer Curl", section: "Arms", stayAtWeight: "rebuilding form (per user 2026-12-22)", latest: { sets: 4, reps: 8, weight: 16, text: "16kg each × 4×8 (form rebuild)" }, best: { sets: 3, reps: 10, weight: 16, text: "16kg each × 3×10" } },
  { name: "Incline DB Curl",      section: "Arms", stayAtWeight: "rebuilding form (per user 2026-12-22)", latest: { sets: 3, reps: 8, weight: 16, text: "16kg each × 3×8 (form rebuild)" }, best: { sets: 3, reps: 6, weight: 20, text: "20kg each × 3×6" } },
  { name: "Hammer Curl",          section: "Arms", latest: { sets: 4, reps: 10, weight: 20, text: "20kg × 4×10" }, best: { sets: 4, reps: 10, weight: 20, text: "20kg × 4×10" } },
  { name: "Preacher Curl",        section: "Arms", latest: { sets: 3, reps: 7, weight: 35, text: "12.5kg each + bar × 3×7" }, best: { sets: 3, reps: 7, weight: 35, text: "12.5kg each + bar × 3×7" } },
  { name: "EZ Bar Curl", section: "Arms", bar: 10, latest: { sets: 4, reps: 8, weight: 30, text: "10kg each side + 10kg bar × 4×8 (below best)" }, best: { sets: 3, reps: 12, weight: 30, text: "10kg each side + 10kg bar × 3×12" } },
  { name: "Low Pulley Biceps Curl", section: "Arms", latest: { sets: 4, reps: 10, weight: 36, text: "36kg × 4×10 (new PR)" }, best: { sets: 4, reps: 10, weight: 36, text: "36kg × 4×10" } },
  { name: "Biceps Curl Machine",  section: "Arms", latest: { sets: 2, reps: 6, weight: 45, text: "45kg × 2×6" }, best: { sets: 3, reps: 6, weight: 45, text: "45kg × 3×6" } },
  { name: "Half Curl",            section: "Arms", latest: { sets: 4, reps: 5, weight: 36, text: "18kg each × 4×5" }, best: { sets: 4, reps: 5, weight: 36, text: "18kg each × 4×5" } },
  { name: "Cable Curl",           section: "Arms", latest: { sets: 3, reps: 10, weight: 25, text: "25kg × 3×10 (hotel gym, first logged)" }, best: { sets: 3, reps: 10, weight: 25, text: "25kg × 3×10" } },
  { name: "Forearm Twists", section: "Arms", latest: { sets: 4, reps: 10, weight: 36, text: "18kg each × 4×10 (new PR)" }, best: { sets: 4, reps: 10, weight: 36, text: "18kg each × 4×10" } },

  // ---- Legs (incl. calves) ----
  { name: "Calf Raises Machine", section: "Legs", latest: { sets: 4, reps: 8, weight: 86, text: "86kg × 4×8 (inc. frame; heavier, fewer reps)" }, best: { sets: 4, reps: 11, weight: 81, text: "81kg × 4×11 (inc. frame)" } },
  { name: "Standing Calf Raises (Frame)", section: "Legs", latest: { sets: 4, reps: 11, weight: 73.5, text: "73.5kg × 4×11" }, best: { sets: 4, reps: 11, weight: 73.5, text: "73.5kg × 4×11" } },
  { name: "Dumbbell Calf Raise", section: "Legs", latest: { sets: 4, reps: 8, weight: 52, text: "26kg each × 4×8 (heavier, fewer reps)" }, best: { sets: 4, reps: 12, weight: 48, text: "24kg each × 4×12" } },
  { name: "Heels-Elevated Goblet Squat", section: "Legs", latest: { sets: 3, reps: 8, weight: 20, text: "20kg × 3×8 (first logged)" }, best: { sets: 3, reps: 8, weight: 20, text: "20kg × 3×8" } },
  { name: "Dead Bug", section: "Core", latest: { sets: 4, reps: 7, weight: 82.1, text: "BW × 4×7 each side (new PR)" }, best: { sets: 4, reps: 7, weight: 82.1, text: "BW × 4×7 each side (new PR)" } },
  // 2026-12-26 home circuit: Plank / Side Plank / Dead Bug rows above keep their gym-set numbers (the circuit was lighter on purpose).
  { name: "Bird Dog", section: "Core", latest: { sets: 2, reps: 9, weight: 81.1, text: "BW × 2×9 each side (new PR)" }, best: { sets: 2, reps: 9, weight: 81.1, text: "BW × 2×9 each side" } },
  { name: "Slow Bicycle Crunch", section: "Core", latest: { sets: 2, reps: 10, weight: 81.7, text: "BW × 2×10 each side (first logged)" }, best: { sets: 2, reps: 10, weight: 81.7, text: "BW × 2×10 each side" } },
  { name: "Standing Cross-Body Knee Drive", section: "Core", latest: { sets: 2, reps: 12, weight: 81.7, text: "BW × 2×12 each side (first logged)" }, best: { sets: 2, reps: 12, weight: 81.7, text: "BW × 2×12 each side" } },
  { name: "Leg Press", section: "Legs", latest: { sets: 4, reps: 12, weight: 132, text: "132kg × 4×12 (ties best, rebuilt)" }, best: { sets: 4, reps: 12, weight: 132, text: "132kg × 4×12" } },
  // NOTE: 11 Jul (202kg) is the first entry counting the full setup total
  // (plates each side x2 + sled/frame weight). Earlier entries (e.g. 131kg)
  // likely under-counted this (confirmed by user) — treat pre-11-Jul figures
  // as not directly comparable; use the each-side+frame total from now on.
  { name: "Angled Leg Press",             section: "Legs", latest: { sets: 4, reps: 8, weight: 202, text: "202kg setup × 4×8 (new PR)" }, best: { sets: 4, reps: 8, weight: 202, text: "202kg setup (70kg each side + 62kg frame) × 4×8" } },
  { name: "Leg Extensions",               section: "Legs", latest: { sets: 4, reps: 12, weight: 111, text: "111kg × 4×12 (ties best)" }, best: { sets: 4, reps: 12, weight: 111, text: "111kg × 4×12" } },
  { name: "Single-Leg Extensions",        section: "Legs", latest: { sets: 3, reps: 4, weight: 57, text: "57kg each × 3×4 each leg (uncomfortable — dropped from rotation per user)" }, best: { sets: 4, reps: 7, weight: 57, text: "57kg each × 4×7" } },
  { name: "Leg Curls",                    section: "Legs", latest: { sets: 4, reps: 8, weight: 116, text: "116kg × 4×8 (+5kg, as suggested — heaviest yet, below the 111kg×4×12 best by est. 1RM)" }, best: { sets: 4, reps: 12, weight: 111, text: "111kg × 4×12" } },
  { name: "Outer Thigh",                  section: "Legs", latest: { sets: 4, reps: 12, weight: 79, text: "79kg × 4×12" }, best: { sets: 4, reps: 12, weight: 79, text: "79kg × 4×12" } },
  { name: "Inner Thigh",                  section: "Legs", latest: { sets: 3, reps: 9, weight: 79, text: "79kg × 3×9" }, best: { sets: 3, reps: 9, weight: 79, text: "79kg × 3×9" } },
  { name: "Glute Extension",              section: "Legs", latest: { sets: 2, reps: 6, weight: 59, text: "59kg × 2×6 each (new PR)" }, best: { sets: 2, reps: 6, weight: 59, text: "59kg × 2×6 each" } },
  { name: "Dumbbell RDL",                 section: "Legs", latest: { sets: 4, reps: 8, weight: 44, text: "22kg each × 4×8 (new PR, as suggested reps)" }, best: { sets: 4, reps: 8, weight: 44, text: "22kg each × 4×8 (44kg total)" } },
  { name: "Dumbbell Sumo Squat", section: "Legs", latest: { sets: 4, reps: 10, weight: 26, text: "26kg × 4×10 (new PR)" }, best: { sets: 4, reps: 10, weight: 26, text: "26kg × 4×10" } },
  { name: "Hip Thrust", section: "Legs", latest: { sets: 4, reps: 6, weight: 80, text: "40kg each side × 4×6 (new PR)" }, best: { sets: 4, reps: 6, weight: 80, text: "40kg each side × 4×6 (80kg total)" } },
  { name: "Glute Bridge",                 section: "Legs", latest: { sets: 2, reps: 12, weight: 78, text: "BW × 2×12" }, best: { sets: 2, reps: 12, weight: 78, text: "BW × 2×12" } },
  { name: "Hack Squat",                   section: "Legs", latest: { sets: 4, reps: 8, weight: 163.5, text: "Bodyweight + 42.6kg frame + 40kg plates (20kg each side) × 4×8 (new PR)" }, best: { sets: 4, reps: 8, weight: 163.5, text: "Bodyweight + 42.6kg frame + 40kg plates (20kg each side) × 4×8" } },

  // ---- Core ----
  { name: "Plank", section: "Core", iso: true, latest: { sets: 3, seconds: 50, weight: 80.25, text: "BW × 3×50s (new PR)" }, best: { sets: 3, seconds: 50, weight: 80.25, text: "BW × 3×50s" } },
  { name: "VKR", section: "Core", latest: { sets: 4, reps: 8, weight: 80.25, text: "BW × 4×8" }, best: { sets: 4, reps: 12, weight: 80.25, text: "BW × 4×12" } },
  { name: "Pallof Press", section: "Core", latest: { sets: 4, reps: 9, weight: 18, text: "18kg × 4×9 each side (new PR)" }, best: { sets: 4, reps: 9, weight: 18, text: "18kg × 4×9" } },
  { name: "Back Extension (45°)", section: "Legs", latest: { sets: 4, reps: 8, weight: 80.45, text: "BW × 4×8 (first logged)" }, best: { sets: 4, reps: 8, weight: 80.45, text: "BW × 4×8" } },
  { name: "Side Plank", section: "Core", iso: true, latest: { sets: 2, seconds: 30, weight: 81.7, text: "BW × 2×30s each side (ties best)" }, best: { sets: 2, seconds: 30, weight: 80.25, text: "BW × 2×30s each side" } },
  { name: "Hanging Knee Raise", section: "Core", latest: { sets: 4, reps: 9, weight: 80.25, text: "BW × 4×9 (new PR)" }, best: { sets: 4, reps: 9, weight: 80.25, text: "BW × 4×9" } },
  { name: "Standing Cable Chest Press", section: "Chest", latest: { sets: 4, reps: 10, weight: 36, text: "18kg each side × 4×10 (new PR)" }, best: { sets: 4, reps: 10, weight: 36, text: "18kg each side × 4×10" } },
  { name: "Low-to-High Cable Press", section: "Chest", latest: { sets: 4, reps: 10, weight: 28, text: "14kg each side × 4×10 (new PR)" }, best: { sets: 4, reps: 10, weight: 28, text: "14kg each side × 4×10" } },
  { name: "Mid Cable Fly", section: "Chest", latest: { sets: 4, reps: 11, weight: 36, text: "18kg each side × 4×11 (new PR)" }, best: { sets: 4, reps: 11, weight: 36, text: "18kg each side × 4×11" } },
  { name: "Cable Shoulder Press", section: "Shoulders", latest: { sets: 3, reps: 11, weight: 36, text: "18kg each side × 3×11 (new PR)" }, best: { sets: 3, reps: 11, weight: 36, text: "18kg each side × 3×11" } },
  { name: "Cable Lateral Raise", section: "Shoulders", latest: { sets: 4, reps: 7, weight: 14, text: "14kg each arm × 4×7 (new PR)" }, best: { sets: 4, reps: 7, weight: 14, text: "14kg each arm × 4×7" } },
  { name: "Overhead Cable Triceps Extension", section: "Arms", latest: { sets: 3, reps: 11, weight: 18, text: "18kg × 3×11 (new PR)" }, best: { sets: 3, reps: 11, weight: 18, text: "18kg × 3×11" } },
  { name: "Cable Front Raise", section: "Shoulders", latest: { sets: 4, reps: 8, weight: 18, text: "18kg × 4×8 (ties best)" }, best: { sets: 4, reps: 8, weight: 18, text: "18kg × 4×8 (ties best)" } },
  { name: "Machine Incline Press", section: "Chest", latest: { sets: 4, reps: 10, weight: 55, text: "55kg × 4×10 (first logged, hotel)" }, best: { sets: 4, reps: 10, weight: 55, text: "55kg × 4×10" } },
  { name: "Machine Shoulder Press", section: "Shoulders", latest: { sets: 3, reps: 6, weight: 56, text: "56kg × 3×6 (first logged, hotel)" }, best: { sets: 3, reps: 6, weight: 56, text: "56kg × 3×6" } },
  { name: "V-Bar Triceps Pushdown", section: "Arms", latest: { sets: 4, reps: 8, weight: 58.5, text: "58.5kg × 4×8 (first logged, V-bar)" }, best: { sets: 4, reps: 8, weight: 58.5, text: "58.5kg × 4×8 (first logged, V-bar)" } },
  { name: "Cable Bar Pushdown", section: "Arms", latest: { sets: 4, reps: 11, weight: 38.3, text: "38.3kg × 4×11 (new PR)" }, best: { sets: 4, reps: 11, weight: 38.3, text: "38.3kg × 4×11" } },
  { name: "VKR to Sides", section: "Core", latest: { sets: 4, reps: 9, weight: 81.3, text: "BW × 4×9 (new PR)" }, best: { sets: 4, reps: 9, weight: 81.3, text: "BW × 4×9" } },
];

/* ---- WORKOUTS — dated sessions (newest first) ------------------------------
 * These drive muscle fatigue, recovery, the next-session call, and timing.
 * Per your choice, the undated SNAPSHOT tables above are NOT treated as recent
 * sessions — only what's logged here counts toward fatigue.
 *
 * NOTE: cardio clock-times below are placeholders (your log recorded duration,
 * not time of day), so the "typical time of day" stat is approximate until you
 * log real timestamps. Today's session time is set to this morning.
 */
const WORKOUTS = [
  // 2027-01-02 — Outdoor Walk auto-logged by Omer Runner
  {
    datetime: "2027-01-02T09:39", runId: "run-202701020939-5t7x", note: "Walk — 5.8 km @ 10:30/km (Omer Runner, auto-logged) · ~352 kcal (net 265; ACSM walking, 0.7% grade, 81.1 kg) · splits 10:29, 10:40, 11:01, 10:08, 10:15 · per 500 m 10:24, 10:34, 11:04, 10:17, 10:43, 11:18, 10:03, 10:13, 10:00, 10:29, 10:18, 10:47 (last 0.3 km)",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 5.8, durationMin: 60.88, elevationGainM: 41, kcal: 352 },
    ],
  },

  // 1 Jan — Pull (morning)
  {
    datetime: "2027-01-01T09:30", note: "Pull (09:30), no run as planned (long run next day). PRs: Pull-Ups, Cable Face Pull, Low Pulley Biceps Curl, Cable External Rotation, Bird Dog. Incline Hammer Curl kept at 16kg each for form.",
    exercises: [
      { name: "Pull-Ups (Bodyweight)", sets: [ { reps: 6 }, { reps: 6 }, { reps: 6 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 10, weight: 50 }, { reps: 10, weight: 50 }, { reps: 10, weight: 50 }, { reps: 10, weight: 50 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "Low Pulley Biceps Curl", sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Cable External Rotation", sets: [ { reps: 9, weight: 9 }, { reps: 9, weight: 9 }, { reps: 9, weight: 9 }, { reps: 9, weight: 9 } ] },
      { name: "Bird Dog", sets: [ { reps: 9 }, { reps: 9 } ] },
    ],
  },

  // 30 Dec — Tennis
  {
    datetime: "2026-12-30T18:00", note: "Tennis, 1 hour (18:00-19:00). Effort not given; ~590 kcal gross (net ~510; 7.3 MET general tennis, 81.3 kg), rough estimate.",
    exercises: [
      { name: "Tennis", durationMin: 60 },
    ],
  },

  // 29 Dec — Push (cables)
  {
    datetime: "2026-12-29T14:30", note: "Push day (14:30), cable session, no run (tight calves). New PRs on all 8 exercises. Cable Bar Pushdown 38.3kg is far above the 27kg best, which was on the home stack; stacks may not be comparable.",
    exercises: [
      { name: "Low-to-High Cable Press", sets: [ { reps: 10, weight: 28 }, { reps: 10, weight: 28 }, { reps: 10, weight: 28 }, { reps: 10, weight: 28 } ] },
      { name: "Standing Cable Chest Press", sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Mid Cable Fly", sets: [ { reps: 11, weight: 36 }, { reps: 11, weight: 36 }, { reps: 11, weight: 36 }, { reps: 11, weight: 36 } ] },
      { name: "Cable Shoulder Press", sets: [ { reps: 11, weight: 36 }, { reps: 11, weight: 36 }, { reps: 11, weight: 36 } ] },
      { name: "Cable Lateral Raise", sets: [ { reps: 7, weight: 14 }, { reps: 7, weight: 14 }, { reps: 7, weight: 14 }, { reps: 7, weight: 14 } ] },
      { name: "Overhead Cable Triceps Extension", sets: [ { reps: 11, weight: 18 }, { reps: 11, weight: 18 }, { reps: 11, weight: 18 } ] },
      { name: "Cable Bar Pushdown", sets: [ { reps: 11, weight: 38.3 }, { reps: 11, weight: 38.3 }, { reps: 11, weight: 38.3 }, { reps: 11, weight: 38.3 } ] },
      { name: "VKR to Sides", sets: [ { reps: 9 }, { reps: 9 }, { reps: 9 }, { reps: 9 } ] },
    ],
  },

  // 27 Dec — Pull (evening)
  {
    datetime: "2026-12-27T21:00", note: "Pull. PRs: Cable Face Pull, Low Pulley Biceps Curl, Forearm Twists, Cable External Rotation, Dead Hang (single 45s). Quality run moved to Tue 29 Dec.",
    exercises: [
      { name: "Reverse Incline DB Row", sets: [ { reps: 8, weight: 56 }, { reps: 8, weight: 56 }, { reps: 8, weight: 56 }, { reps: 8, weight: 56 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 9, weight: 50 }, { reps: 9, weight: 50 }, { reps: 9, weight: 50 }, { reps: 9, weight: 50 } ] },
      { name: "Incline DB Curl", sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "Low Pulley Biceps Curl", sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
      { name: "Forearm Twists", sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Dumbbell Pullover", sets: [ { reps: 11, weight: 22.5 }, { reps: 11, weight: 22.5 }, { reps: 11, weight: 22.5 }, { reps: 11, weight: 22.5 } ] },
      { name: "Cable External Rotation", sets: [ { reps: 8, weight: 9 }, { reps: 8, weight: 9 }, { reps: 8, weight: 9 }, { reps: 8, weight: 9 } ] },
      { name: "Dead Hang", sets: [ { seconds: 45 } ] },
      { name: "Side Plank", sets: [ { seconds: 30 }, { seconds: 30 } ] },
    ],
  },

  // 26 Dec — Home core circuit (after the walk, clock time not given)
  {
    datetime: "2026-12-26T15:05", timeUnknown: true, note: "Home core circuit after the walk (mat only, clock time not given, placeholder 15:05): 2 of the 3 planned rounds, per user 'plenty'. Per round, planned amounts assumed: Standing Cross-Body Knee Drive 12 each side, Dead Bug 8 each side, Side Plank 30s each side, Bird Dog 8 each side, Slow Bicycle Crunch 10 each side, Plank 45s.",
    exercises: [
      { name: "Standing Cross-Body Knee Drive", sets: [ { reps: 12 }, { reps: 12 } ] },
      { name: "Dead Bug", sets: [ { reps: 8 }, { reps: 8 } ] },
      { name: "Side Plank", sets: [ { seconds: 30 }, { seconds: 30 } ] },
      { name: "Bird Dog", sets: [ { reps: 8 }, { reps: 8 } ] },
      { name: "Slow Bicycle Crunch", sets: [ { reps: 10 }, { reps: 10 } ] },
      { name: "Plank", sets: [ { seconds: 45 }, { seconds: 45 } ] },
    ],
  },

  // 2026-12-26 — Outdoor Walk auto-logged by Omer Runner
  {
    datetime: "2026-12-26T14:35", runId: "run-202612261435-hyqj", note: "Walk — 2.59 km @ 9:41/km (Omer Runner, auto-logged) · ~169 kcal (net 133; ACSM walking, 1.4% grade, 81.7 kg) · splits 9:44, 9:41 · per 500 m 9:49, 9:40, 9:39, 9:43, 9:34, 9:55 (last 0.09 km)",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 2.59, durationMin: 25.05, elevationGainM: 37, kcal: 169 },
    ],
  },

  // 2026-12-25 — Outdoor Run auto-logged by Omer Runner
  {
    datetime: "2026-12-25T08:25", runId: "run-202612250825-2bky", note: "Run — 6 km @ 6:30/km (Omer Runner, auto-logged) · ~547 kcal (net 491; ACSM running, 0.1% grade, 81.7 kg) · splits 6:36, 6:34, 6:45, 6:38, 6:24, last km ~6:02 (derived from the total) · plank skipped · felt great: conversational, manageable pace; right shin fine, no pain; muscles a little sore after",
    exercises: [
      { name: "Outdoor Run", distanceKm: 6, durationMin: 38.98, elevationGainM: 3, kcal: 547 },
    ],
  },

  // 23 Dec — Push (06:20)
  {
    datetime: "2026-12-23T06:20", note: "Push day (06:20), cable session, no run logged. Low-to-High Cable Press 14kg each side×4×9 (new PR). Standing Cable Chest Press 18kg each side×4×9 (new PR). Mid Cable Fly 18kg each side×4×10 (new PR). Cable Shoulder Press 14kg each side×2×8 then 18kg each side×2×10 (new PR). Cable Lateral Raise 14kg each arm×4×6 (new PR). Overhead Cable Triceps Extension 14kg×1×10 then 18kg×3×10 (new PR). V-Bar Triceps Pushdown 58.5kg×4×8 (new exercise, first logged). Cable Front Raise 18kg×4×8 (ties best). Core: Dead Bug BW×4×7 each side (new PR).",
    exercises: [
      { name: "Low-to-High Cable Press", sets: [ { reps: 9, weight: 28 }, { reps: 9, weight: 28 }, { reps: 9, weight: 28 }, { reps: 9, weight: 28 } ] },
      { name: "Standing Cable Chest Press", sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
      { name: "Mid Cable Fly", sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Cable Shoulder Press", sets: [ { reps: 8, weight: 28 }, { reps: 8, weight: 28 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Cable Lateral Raise", sets: [ { reps: 6, weight: 14 }, { reps: 6, weight: 14 }, { reps: 6, weight: 14 }, { reps: 6, weight: 14 } ] },
      { name: "Overhead Cable Triceps Extension", sets: [ { reps: 10, weight: 14 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 } ] },
      { name: "V-Bar Triceps Pushdown", sets: [ { reps: 8, weight: 58.5 }, { reps: 8, weight: 58.5 }, { reps: 8, weight: 58.5 }, { reps: 8, weight: 58.5 } ] },
      { name: "Cable Front Raise", sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Dead Bug", sets: [ { reps: 7 }, { reps: 7 }, { reps: 7 }, { reps: 7 } ] },
    ],
  },

  // 22 Dec — Pull (morning, clock time not given)
  {
    datetime: "2026-12-22T07:00", timeUnknown: true, note: "Pull day (morning, clock time not given, placeholder 07:00). Pull-Ups BW×3×5 (ties best). Reverse Incline DB Row 26kg each×4×12 (ties best). Cable Face Pull 50kg×4×8 (new PR). Incline DB Curl 16kg each×3×8 and Incline Hammer Curl 16kg each×4×8 (staying at this weight to rebuild form, per user). EZ Bar Curl 10kg each side + 10kg bar×4×8. Dumbbell Pullover 24kg×4×8 (heaviest yet). Cable External Rotation 9kg×4×6 each side (new PR). Dead Hang 1×40s (single hang from now on). Core: Side Plank 1×35s each side. Quality run was done the evening before (3.4 km, 21 Dec).",
    exercises: [
      { name: "Pull-Ups (Bodyweight)", sets: [ { reps: 5 }, { reps: 5 }, { reps: 5 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 8, weight: 50 }, { reps: 8, weight: 50 }, { reps: 8, weight: 50 }, { reps: 8, weight: 50 } ] },
      { name: "Incline DB Curl", sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "EZ Bar Curl", sets: [ { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "Dumbbell Pullover", sets: [ { reps: 8, weight: 24 }, { reps: 8, weight: 24 }, { reps: 8, weight: 24 }, { reps: 8, weight: 24 } ] },
      { name: "Cable External Rotation", sets: [ { reps: 6, weight: 9 }, { reps: 6, weight: 9 }, { reps: 6, weight: 9 }, { reps: 6, weight: 9 } ] },
      { name: "Dead Hang", sets: [ { seconds: 40 } ] },
      { name: "Side Plank", sets: [ { seconds: 35 } ] },
    ],
  },

  // 2026-12-21 — Outdoor Run auto-logged by Omer Runner
  {
    datetime: "2026-12-21T21:08", runId: "run-202612212108-s9us", note: "Run — 3.4 km @ 6:20/km (Omer Runner, auto-logged) · ~324 kcal (net 294; ACSM running, 1.1% grade, 82.1 kg) · splits 6:19, 6:06, 6:20 · run/walk intervals at 2 min run : 1 min walk across the 21.5 min (~7 rounds), counted as the quality run for the 22 Dec Pull session (per user)",
    exercises: [
      { name: "Outdoor Run", distanceKm: 3.4, durationMin: 21.53, elevationGainM: 39, kcal: 324 },
    ],
  },

  // 2026-12-19 — Outdoor Walk auto-logged by Omer Runner
  {
    datetime: "2026-12-19T12:27", runId: "run-202612191227-3mxr", note: "Walk — 6.5 km @ 10:20/km (Omer Runner, auto-logged) · ~484 kcal (net 388; ACSM walking, 2.5% grade, 82.1 kg) · splits 9:59, 10:30, 9:28, 10:15, 10:58, 10:52",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 6.5, durationMin: 67.14, elevationGainM: 164, kcal: 484 },
    ],
  },

  // 2026-12-18 — Outdoor Run auto-logged by Omer Runner
  {
    datetime: "2026-12-18T12:27", runId: "run-202612181227-dxrd", note: "Run — 5.51 km @ 6:40/km (Omer Runner, auto-logged) · ~552 kcal (net 499; ACSM running, 2.3% grade, 82.1 kg) · splits 6:52, 6:38, 6:34, 6:39, 6:45",
    exercises: [
      { name: "Outdoor Run", distanceKm: 5.51, durationMin: 36.72, elevationGainM: 127, kcal: 552 },
    ],
  },

  // 17 Dec — Push (20:00), no run
  {
    datetime: "2026-12-17T20:00", note: "Push day (20:00), no run (long run next day). Low-to-High Cable Press 14kg each side×4×8 (new PR). Mid Cable Fly 18kg each side×4×9 (new PR). Standing Cable Chest Press 18kg each side×4×8 (first logged). Cable Lateral Raise 11kg each arm×4×8 (new PR). Cable Bar Pushdown 27kg×4×10 (home stack, first kg log). Seated Dips 104kg×3×8 (new PR). Cable Front Raise 18kg×4×8 (new PR). Single-Hand Triceps Extension 21kg each×4×5 (new PR). Core: Pallof Press 18kg×4×9 each side (new PR). 7 new PRs + 1 new exercise.",
    exercises: [
      { name: "Low-to-High Cable Press", sets: [ { reps: 8, weight: 28 }, { reps: 8, weight: 28 }, { reps: 8, weight: 28 }, { reps: 8, weight: 28 } ] },
      { name: "Mid Cable Fly", sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
      { name: "Standing Cable Chest Press", sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
      { name: "Cable Lateral Raise", sets: [ { reps: 8, weight: 11 }, { reps: 8, weight: 11 }, { reps: 8, weight: 11 }, { reps: 8, weight: 11 } ] },
      { name: "Cable Bar Pushdown", sets: [ { reps: 10, weight: 27 }, { reps: 10, weight: 27 }, { reps: 10, weight: 27 }, { reps: 10, weight: 27 } ] },
      { name: "Seated Dips", sets: [ { reps: 8, weight: 104 }, { reps: 8, weight: 104 }, { reps: 8, weight: 104 } ] },
      { name: "Cable Front Raise", sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Single-Hand DB Triceps Extension", sets: [ { reps: 5, weight: 21 }, { reps: 5, weight: 21 }, { reps: 5, weight: 21 }, { reps: 5, weight: 21 } ] },
      { name: "Pallof Press", sets: [ { reps: 9, weight: 18 }, { reps: 9, weight: 18 }, { reps: 9, weight: 18 }, { reps: 9, weight: 18 } ] },
    ],
  },
  // 14 Dec — Pull (14:00)
  {
    datetime: "2026-12-14T14:00", note: "Pull day (14:00), no run logged. Pull-Ups BW×3×5 (new PR). Low Row 79kg×3×12. Cable Face Pull 46kg×4×8 (new PR). Incline Hammer Curl 16kg each×3×10 (new PR). Low Pulley Bar Curl 46kg×4×8 (first logged). Cable External Rotation 9kg×4×4 each side (first logged). Cable Lateral Raise 9kg each arm×4×8 (new PR). Core: Hanging Knee Raise BW×4×9 (new PR). 5 new PRs + 2 new exercises.",
    exercises: [
      { name: "Pull-Ups (Bodyweight)", sets: [ { reps: 5 }, { reps: 5 }, { reps: 5 } ] },
      { name: "Low Row", sets: [ { reps: 12, weight: 79 }, { reps: 12, weight: 79 }, { reps: 12, weight: 79 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 8, weight: 46 }, { reps: 8, weight: 46 }, { reps: 8, weight: 46 }, { reps: 8, weight: 46 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 10, weight: 16 }, { reps: 10, weight: 16 }, { reps: 10, weight: 16 } ] },
      { name: "Low Pulley Bar Curl", sets: [ { reps: 8, weight: 46 }, { reps: 8, weight: 46 }, { reps: 8, weight: 46 }, { reps: 8, weight: 46 } ] },
      { name: "Cable External Rotation", sets: [ { reps: 4, weight: 9 }, { reps: 4, weight: 9 }, { reps: 4, weight: 9 }, { reps: 4, weight: 9 } ] },
      { name: "Cable Lateral Raise", sets: [ { reps: 8, weight: 9 }, { reps: 8, weight: 9 }, { reps: 8, weight: 9 }, { reps: 8, weight: 9 } ] },
      { name: "Hanging Knee Raise", sets: [ { reps: 9 }, { reps: 9 }, { reps: 9 }, { reps: 9 } ] },
    ],
  },
  // 13 Dec — Easy stationary bike (20:30)
  {
    datetime: "2026-12-13T20:30", note: "Easy stationary bike (20:30) — 45 min, ~10 km, ~150 kcal per user ('lazy bike'). Recovery spin, not the planned Pull + quality run. Core: Plank BW×3×50s (new PR, logged retro 12-14).",
    exercises: [
      { name: "Stationary Bike", distanceKm: 10, durationMin: 45 },
      { name: "Plank", sets: [ { seconds: 50 }, { seconds: 50 }, { seconds: 50 } ] },
    ],
  },
  // 12 Dec — Legs (09:00)
  {
    datetime: "2026-12-12T09:00", note: "Legs day (09:00), day after the 5 km run. Leg Press 132kg×4×12 (ties best, rebuilt). Heels-Elevated Goblet Squat 20kg×3×8 (first logged — DB sub for Leg Extensions). Hip Thrust 40kg each side×4×6 (new PR). Dumbbell Calf Raise 26kg each×4×8. Calf Raises Machine 86kg×4×8. Dumbbell Sumo Squat 26kg×4×10 (new PR). Core: Dead Bug BW×4×6 each side (first logged). Skipped: Dumbbell RDL, Leg Curls, Back Extension. 2 new PRs + 2 new exercises.",
    exercises: [
      { name: "Leg Press", sets: [ { reps: 12, weight: 132 }, { reps: 12, weight: 132 }, { reps: 12, weight: 132 }, { reps: 12, weight: 132 } ] },
      { name: "Heels-Elevated Goblet Squat", sets: [ { reps: 8, weight: 20 }, { reps: 8, weight: 20 }, { reps: 8, weight: 20 } ] },
      { name: "Hip Thrust", sets: [ { reps: 6, weight: 80 }, { reps: 6, weight: 80 }, { reps: 6, weight: 80 }, { reps: 6, weight: 80 } ] },
      { name: "Dumbbell Calf Raise", sets: [ { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 } ] },
      { name: "Calf Raises Machine", sets: [ { reps: 8, weight: 86 }, { reps: 8, weight: 86 }, { reps: 8, weight: 86 }, { reps: 8, weight: 86 } ] },
      { name: "Dumbbell Sumo Squat", sets: [ { reps: 10, weight: 26 }, { reps: 10, weight: 26 }, { reps: 10, weight: 26 }, { reps: 10, weight: 26 } ] },
      { name: "Dead Bug", sets: [ { reps: 6 }, { reps: 6 }, { reps: 6 }, { reps: 6 } ] },
    ],
  },
  // 11 Dec — Long run outdoors (11:15)
  {
    datetime: "2026-12-11T11:15", note: "Long run outdoors (11:15), off-plan: 5.00 km in 33:12 (6:38/km avg, best 5:39/km), essentially continuous (3 brief pace dips ~1.9/2.9/4.4 km — likely crossings). Rolling route 33-48 m (34 m gain). Warm-up walk 0.38 km in 4:02, cool-down walk 0.37 km in 4:21. Longest continuous run of the 10K plan so far (vs 3 km treadmill 12-05).",
    exercises: [
      { name: "Outdoor Run", distanceKm: 5.0, durationMin: 33.2, elevationGainM: 34 },
      { name: "Outdoor Walk", distanceKm: 0.75, durationMin: 8.38 },
    ],
  },
  // 10 Dec — Push (20:45), run skipped (long run tomorrow)
  {
    datetime: "2026-12-10T20:45", note: "Push day (20:45), run skipped — long run tomorrow. Low-to-High Cable Press 11kg each side×4×9. Chest Press Machine 77kg×4×8 (new PR). Mid Cable Fly 18kg each side×4×8 (new PR). Converging Shoulder Press 79kg×3×9 (new PR). Cable Lateral Raise 7kg each arm×4×10 (new PR). Overhead DB Triceps Extension 22kg×4×8. Rope Cable Extension 77kg×3×6. Seated Dips 104kg×3×7 (new PR). Cable Front Raise 16kg×4×8 (new PR). Core: Side Plank BW×2×30s each side (new PR). 7 new PRs.",
    exercises: [
      { name: "Low-to-High Cable Press", sets: [ { reps: 9, weight: 22 }, { reps: 9, weight: 22 }, { reps: 9, weight: 22 }, { reps: 9, weight: 22 } ] },
      { name: "Chest Press Machine", sets: [ { reps: 8, weight: 77 }, { reps: 8, weight: 77 }, { reps: 8, weight: 77 }, { reps: 8, weight: 77 } ] },
      { name: "Mid Cable Fly", sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
      { name: "Converging Shoulder Press", sets: [ { reps: 9, weight: 79 }, { reps: 9, weight: 79 }, { reps: 9, weight: 79 } ] },
      { name: "Cable Lateral Raise", sets: [ { reps: 10, weight: 7 }, { reps: 10, weight: 7 }, { reps: 10, weight: 7 }, { reps: 10, weight: 7 } ] },
      { name: "Overhead DB Triceps Extension", sets: [ { reps: 8, weight: 22 }, { reps: 8, weight: 22 }, { reps: 8, weight: 22 }, { reps: 8, weight: 22 } ] },
      { name: "Rope Cable Extension", sets: [ { reps: 6, weight: 77 }, { reps: 6, weight: 77 }, { reps: 6, weight: 77 } ] },
      { name: "Seated Dips", sets: [ { reps: 7, weight: 104 }, { reps: 7, weight: 104 }, { reps: 7, weight: 104 } ] },
      { name: "Cable Front Raise", sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "Side Plank", sets: [ { seconds: 30 }, { seconds: 30 } ] },
    ],
  },
  // 5 Dec — Long-run baseline (treadmill, night)
  {
    datetime: "2026-12-05T21:30", note: "10K-plan LONG-RUN BASELINE (night treadmill, weather). 3.0 km in 21:00 (7:00/km) continuous, then stopped — right shin pain (and dislikes the treadmill). Target was up to 6 km at ~7:00/km.",
    exercises: [
      { name: "Treadmill Run", distanceKm: 3.0, durationMin: 21 },
    ],
  },
  // 4 Dec — Pull (08:00), quads still fatigued after flights -> Pull instead of Cardio
  {
    datetime: "2026-12-04T08:00", note: "Pull day (08:00) — swapped in for Cardio (quads fatigued after flights). Pull-Ups (Bodyweight) BW×3×4 (first logged). Low Row 85.5kg×4×5 (heavier, fewer reps). Reverse Incline DB Row 28kg each×4×8 (as suggested). Cable Face Pull 41kg×4×9 (new PR). Incline Hammer Curl 16kg each×3×9 (new PR). EZ Bar Curl 11.25kg each side + bar×3×8 (as suggested). Forearm Twists 18kg each×4×9 (new PR). Core: VKR BW×4×8, Pallof Press 18kg×4×8 each side. Walk 10 min / 0.66 km instead of the quality run. 3 new PRs + 1 new exercise.",
    exercises: [
      { name: "Pull-Ups (Bodyweight)", sets: [ { reps: 4 }, { reps: 4 }, { reps: 4 } ] },
      { name: "Low Row", sets: [ { reps: 5, weight: 85.5 }, { reps: 5, weight: 85.5 }, { reps: 5, weight: 85.5 }, { reps: 5, weight: 85.5 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 8, weight: 56 }, { reps: 8, weight: 56 }, { reps: 8, weight: 56 }, { reps: 8, weight: 56 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 9, weight: 41 }, { reps: 9, weight: 41 }, { reps: 9, weight: 41 }, { reps: 9, weight: 41 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 9, weight: 16 }, { reps: 9, weight: 16 }, { reps: 9, weight: 16 } ] },
      { name: "EZ Bar Curl", sets: [ { reps: 8, weight: 32.5 }, { reps: 8, weight: 32.5 }, { reps: 8, weight: 32.5 } ] },
      { name: "Forearm Twists", sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
      { name: "VKR", sets: [ { reps: 8 }, { reps: 8 }, { reps: 8 }, { reps: 8 } ] },
      { name: "Pallof Press", sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Outdoor Walk", distanceKm: 0.66, durationMin: 10 },
    ],
  },
  // 2 Dec — Push (hotel, 06:10)
  {
    datetime: "2026-12-02T06:10", note: "Push day — hotel (06:10), no run. Chest Press Machine 77kg×4×7 (new PR). Machine Incline Press 55kg×4×10 (first logged). Machine Shoulder Press 56kg×3×6 (first logged). Cable Lateral Raise level 3/16×5×6 each arm (levels, not kg). Cable Bar Pushdown (mini bar) level 7/16×4×12 (first logged). Core: Hanging Knee Raise BW×4×8 (new PR). 2 new PRs + 3 new exercises.",
    exercises: [
      { name: "Chest Press Machine", sets: [ { reps: 7, weight: 77 }, { reps: 7, weight: 77 }, { reps: 7, weight: 77 }, { reps: 7, weight: 77 } ] },
      { name: "Machine Incline Press", sets: [ { reps: 10, weight: 55 }, { reps: 10, weight: 55 }, { reps: 10, weight: 55 }, { reps: 10, weight: 55 } ] },
      { name: "Machine Shoulder Press", sets: [ { reps: 6, weight: 56 }, { reps: 6, weight: 56 }, { reps: 6, weight: 56 } ] },
      { name: "Cable Lateral Raise", sets: [ { reps: 12 }, { reps: 12 }, { reps: 12 }, { reps: 12 }, { reps: 12 } ] },
      { name: "Cable Bar Pushdown", sets: [ { reps: 12 }, { reps: 12 }, { reps: 12 }, { reps: 12 } ] },
      { name: "Hanging Knee Raise", sets: [ { reps: 8 }, { reps: 8 }, { reps: 8 }, { reps: 8 } ] },
    ],
  },
  // 30 Nov — Legs (06:30)
  {
    datetime: "2026-11-30T06:30", note: "Legs day (06:30) — Angled Leg Press 202kg setup×4×8 (new PR). Hack Squat bodyweight + 42.6kg frame + 20kg plates each side (40kg)×4×8 (new PR, +20kg plates). Dumbbell Sumo Squat 26kg×4×9 (new PR). Hip Thrust 30kg each side×4×7 (new PR). Dumbbell Calf Raise 26kg each×4×8 (repeat). Calf Raises Machine 81kg×4×11 (new PR). Core: Hanging Knee Raise BW×3×7 (new PR). 6 new PRs.",
    exercises: [
      { name: "Angled Leg Press", sets: [ { reps: 8, weight: 202 }, { reps: 8, weight: 202 }, { reps: 8, weight: 202 }, { reps: 8, weight: 202 } ] },
      { name: "Hack Squat", sets: [ { reps: 8, weight: 163.5 }, { reps: 8, weight: 163.5 }, { reps: 8, weight: 163.5 }, { reps: 8, weight: 163.5 } ] },
      { name: "Dumbbell Sumo Squat", sets: [ { reps: 9, weight: 26 }, { reps: 9, weight: 26 }, { reps: 9, weight: 26 }, { reps: 9, weight: 26 } ] },
      { name: "Hip Thrust", sets: [ { reps: 7, weight: 60 }, { reps: 7, weight: 60 }, { reps: 7, weight: 60 }, { reps: 7, weight: 60 } ] },
      { name: "Dumbbell Calf Raise", sets: [ { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 } ] },
      { name: "Calf Raises Machine", sets: [ { reps: 11, weight: 81 }, { reps: 11, weight: 81 }, { reps: 11, weight: 81 }, { reps: 11, weight: 81 } ] },
      { name: "Hanging Knee Raise", sets: [ { reps: 7 }, { reps: 7 }, { reps: 7 } ] },
    ],
  },
  // 28 Nov — Pull + quality-run baseline (08:00)
  {
    datetime: "2026-11-28T08:00", note: "Pull day + 10K-plan quality-run BASELINE (08:00). Lat Pulldown (Triangle) 77kg×3×10 (new PR). Diverging Seated Row 100kg×4×8 (repeat). Cable Face Pull 41kg×4×8 (new PR). Incline Hammer Curl 16kg each×3×8 — weight dropped for form; best reset per user. EZ Bar Curl 10kg each side + bar×3×12 (new PR). Plank BW×3×45s (new PR). Treadmill run: 0.8 km warm-up in 10 min; 2.0 km quality in 11:35 (5:47/km avg), progressive 9→12 km/h; 5 min cool-down at 4 km/h (~0.33 km). Riegel 10K estimate from the 2 km: ~64 min. 4 new PRs.",
    exercises: [
      { name: "Lat Pulldown (Triangle)", sets: [ { reps: 10, weight: 77 }, { reps: 10, weight: 77 }, { reps: 10, weight: 77 } ] },
      { name: "Diverging Seated Row", sets: [ { reps: 8, weight: 100 }, { reps: 8, weight: 100 }, { reps: 8, weight: 100 }, { reps: 8, weight: 100 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 8, weight: 41 }, { reps: 8, weight: 41 }, { reps: 8, weight: 41 }, { reps: 8, weight: 41 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "EZ Bar Curl", sets: [ { reps: 12, weight: 30 }, { reps: 12, weight: 30 }, { reps: 12, weight: 30 } ] },
      { name: "Plank", sets: [ { seconds: 45 }, { seconds: 45 }, { seconds: 45 } ] },
      { name: "Treadmill Run", distanceKm: 3.13, durationMin: 26.58 },
    ],
  },
  // 26 Nov — Incline Walk (hotel, 05:30)
  {
    datetime: "2026-11-26T05:30", note: "Incline Walk (Technogym treadmill, hotel, ~05:30-06:20) — 4.00 km in 49:49, avg pace 12:27 min/km, 279 m elevation gain, 360 kcal per machine. Speed ~3.3-3.5 km/h, incline ramped 0→~7.3% and back down. No HR.",
    exercises: [
      { name: "Incline Walk", distanceKm: 4.0, durationMin: 49.82, elevationGainM: 279 },
    ],
  },
  // 25 Nov — Push (hotel, cables; 16:15)
  {
    datetime: "2026-11-25T16:15", note: "Push day — hotel gym, cable version (16:15). Low-to-High Cable Press 12.5kg each side×4×8 (first logged). Chest Press Machine 73kg×4×6 (hotel machine; ties best). Mid Cable Fly 7.5kg each side×4×12 (first logged). Cable Shoulder Press 12.5kg each side×4×8 (first logged). Cable Lateral Raise 5kg each arm×4×8 (first logged). Overhead Cable Triceps Extension 10kg×4×12 (first logged). Rope Cable Extension 25kg×4×8 (hotel stack, not comparable). Cable Front Raise 12.5kg×4×8 (first logged). Core: Pallof Press 10kg×3×6 each side, Side Plank BW×2×25s each side (new PR). 6 new cable exercises added to rotation; 1 new PR.",
    exercises: [
      { name: "Low-to-High Cable Press", sets: [ { reps: 8, weight: 25 }, { reps: 8, weight: 25 }, { reps: 8, weight: 25 }, { reps: 8, weight: 25 } ] },
      { name: "Chest Press Machine", sets: [ { reps: 6, weight: 73 }, { reps: 6, weight: 73 }, { reps: 6, weight: 73 }, { reps: 6, weight: 73 } ] },
      { name: "Mid Cable Fly", sets: [ { reps: 12, weight: 15 }, { reps: 12, weight: 15 }, { reps: 12, weight: 15 }, { reps: 12, weight: 15 } ] },
      { name: "Cable Shoulder Press", sets: [ { reps: 8, weight: 25 }, { reps: 8, weight: 25 }, { reps: 8, weight: 25 }, { reps: 8, weight: 25 } ] },
      { name: "Cable Lateral Raise", sets: [ { reps: 8, weight: 5 }, { reps: 8, weight: 5 }, { reps: 8, weight: 5 }, { reps: 8, weight: 5 } ] },
      { name: "Overhead Cable Triceps Extension", sets: [ { reps: 12, weight: 10 }, { reps: 12, weight: 10 }, { reps: 12, weight: 10 }, { reps: 12, weight: 10 } ] },
      { name: "Rope Cable Extension", sets: [ { reps: 8, weight: 25 }, { reps: 8, weight: 25 }, { reps: 8, weight: 25 }, { reps: 8, weight: 25 } ] },
      { name: "Cable Front Raise", sets: [ { reps: 8, weight: 12.5 }, { reps: 8, weight: 12.5 }, { reps: 8, weight: 12.5 }, { reps: 8, weight: 12.5 } ] },
      { name: "Pallof Press", sets: [ { reps: 12, weight: 10 }, { reps: 12, weight: 10 }, { reps: 12, weight: 10 } ] },
      { name: "Side Plank", sets: [ { seconds: 25 }, { seconds: 25 }, { seconds: 25 }, { seconds: 25 } ] },
    ],
  },
  // 21 Nov — Legs (09:30)
  {
    datetime: "2026-11-21T09:30", note: "Legs day (09:30) — Leg Press 137kg×4×8 (heavier; not a PR by est. 1RM vs 132kg×4×12). Dumbbell RDL 22kg each×4×8 (new PR). Single-Leg Extensions 57kg each×3×4 — uncomfortable; dropped from the rotation per user (Leg Extensions now fills the slot). Hip Thrust 30kg each side (60kg)×4×6 (new PR, heaviest yet). Dumbbell Calf Raise 26kg each×4×8. Calf Raises Machine 81kg×4×10 (ties best). Dumbbell Sumo Squat 26kg×4×8 (new PR). Core: Pallof Press 18kg×4×4 each side, VKR BW×4×12 (new PR). 4 new PRs.",
    exercises: [
      { name: "Leg Press", sets: [ { reps: 8, weight: 137 }, { reps: 8, weight: 137 }, { reps: 8, weight: 137 }, { reps: 8, weight: 137 } ] },
      { name: "Dumbbell RDL", sets: [ { reps: 8, weight: 44 }, { reps: 8, weight: 44 }, { reps: 8, weight: 44 }, { reps: 8, weight: 44 } ] },
      { name: "Single-Leg Extensions", sets: [ { reps: 4, weight: 57 }, { reps: 4, weight: 57 }, { reps: 4, weight: 57 } ] },
      { name: "Hip Thrust", sets: [ { reps: 6, weight: 60 }, { reps: 6, weight: 60 }, { reps: 6, weight: 60 }, { reps: 6, weight: 60 } ] },
      { name: "Dumbbell Calf Raise", sets: [ { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 } ] },
      { name: "Calf Raises Machine", sets: [ { reps: 10, weight: 81 }, { reps: 10, weight: 81 }, { reps: 10, weight: 81 }, { reps: 10, weight: 81 } ] },
      { name: "Dumbbell Sumo Squat", sets: [ { reps: 8, weight: 26 }, { reps: 8, weight: 26 }, { reps: 8, weight: 26 }, { reps: 8, weight: 26 } ] },
      { name: "Pallof Press", sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "VKR", sets: [ { reps: 12 }, { reps: 12 }, { reps: 12 }, { reps: 12 } ] },
    ],
  },
  // 20 Nov — Pull (10:30)
  {
    datetime: "2026-11-20T10:30", note: "Pull day (10:30) — Lat Pulldown (Triangle) 77kg×3×9, as suggested (new PR). Diverging Seated Row 100kg×4×8 (heavier than the 97kg×4×12 best; not a PR by est. 1RM). Reverse Incline DB Row 26kg each×4×12, as suggested (ties best). Cable Face Pull 36kg×3×11 (new PR). Incline Hammer Curl 20kg each×3×6 (below 3×8 best). EZ Bar Curl 10kg each + bar×3×11 (new PR). Forearm Twists 18kg each×4×8 (new PR). Core: Plank BW×3×40s (new PR), Hanging Knee Raise BW×3×6 (first logged). 5 new PRs.",
    exercises: [
      { name: "Lat Pulldown (Triangle)", sets: [ { reps: 9, weight: 77 }, { reps: 9, weight: 77 }, { reps: 9, weight: 77 } ] },
      { name: "Diverging Seated Row", sets: [ { reps: 8, weight: 100 }, { reps: 8, weight: 100 }, { reps: 8, weight: 100 }, { reps: 8, weight: 100 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 11, weight: 36 }, { reps: 11, weight: 36 }, { reps: 11, weight: 36 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 6, weight: 20 }, { reps: 6, weight: 20 }, { reps: 6, weight: 20 } ] },
      { name: "EZ Bar Curl", sets: [ { reps: 11, weight: 30 }, { reps: 11, weight: 30 }, { reps: 11, weight: 30 } ] },
      { name: "Forearm Twists", sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
      { name: "Plank", sets: [ { seconds: 40 }, { seconds: 40 }, { seconds: 40 } ] },
      { name: "Hanging Knee Raise", sets: [ { reps: 6 }, { reps: 6 }, { reps: 6 } ] },
    ],
  },
  // 19 Nov — Outdoor Walk (time not given)
  {
    datetime: "2026-11-19T21:00", timeUnknown: true, note: "Outdoor Walk (clock time not given, placeholder 21:00) — 40 min, low pace. ~4000 steps (10k day total minus 6k beforehand) → ~2.8 km estimated (~0.7 m/step), flagged as approximate.",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 2.8, durationMin: 40 },
    ],
  },
  // 16 Nov — Push (19:00)
  {
    datetime: "2026-11-16T19:00", note: "Push day (19:00) — Incline Bench Press 70kg×3×6 (below 72.5kg×4×7 best). Dumbbell Bench Press 26kg each×3×8 (step-up from 24kg; not a PR by est. 1RM). Incline Pec Fly 20kg each×4×8, as suggested (new PR). Converging Shoulder Press 79kg×4×8, as suggested (ties best). Lateral Raises 16kg each×4×10, as suggested (new PR). Overhead DB Triceps Extension 20kg×4×12, as suggested (new PR). Seated Dips 94kg×3×9, as suggested (new PR). Triceps Extension Machine 41kg×2×7 to failure. Core: VKR BW×4×10, Side Plank 2×20s each side (first logged). 4 new PRs.",
    exercises: [
      { name: "Incline Bench Press", sets: [ { reps: 6, weight: 70 }, { reps: 6, weight: 70 }, { reps: 6, weight: 70 } ] },
      { name: "Dumbbell Bench Press", sets: [ { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 } ] },
      { name: "Incline Pec Fly", sets: [ { reps: 8, weight: 40 }, { reps: 8, weight: 40 }, { reps: 8, weight: 40 }, { reps: 8, weight: 40 } ] },
      { name: "Converging Shoulder Press", sets: [ { reps: 8, weight: 79 }, { reps: 8, weight: 79 }, { reps: 8, weight: 79 }, { reps: 8, weight: 79 } ] },
      { name: "Lateral Raises", sets: [ { reps: 10, weight: 32 }, { reps: 10, weight: 32 }, { reps: 10, weight: 32 }, { reps: 10, weight: 32 } ] },
      { name: "Overhead DB Triceps Extension", sets: [ { reps: 12, weight: 20 }, { reps: 12, weight: 20 }, { reps: 12, weight: 20 }, { reps: 12, weight: 20 } ] },
      { name: "Seated Dips", sets: [ { reps: 9, weight: 94 }, { reps: 9, weight: 94 }, { reps: 9, weight: 94 } ] },
      { name: "Triceps Extension Machine", sets: [ { reps: 7, weight: 41 }, { reps: 7, weight: 41 } ] },
      { name: "VKR", sets: [ { reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 10 } ] },
      { name: "Side Plank", sets: [ { seconds: 20 }, { seconds: 20 }, { seconds: 20 }, { seconds: 20 } ] },
    ],
  },
  // 14 Nov — Legs (~08:00)
  {
    datetime: "2026-11-14T08:00", note: "Legs day (~08:00-09:16) — Angled Leg Press 202kg setup×4×7, as suggested (ties best). Dumbbell RDL 22.5kg each×4×7, as suggested (new PR). Leg Extensions 111kg×4×12 (ties best). Leg Curls 116kg×4×8, as suggested (+5kg, heaviest yet; not a PR by est. 1RM). Hip Thrust 20kg each side (40kg)×4×8 (lighter than 48kg best). Dumbbell Calf Raise 26kg each×4×8. Calf Raises Machine (= the seated calf raise, per user) 81kg inc. frame×4×8. Back Extension (45°) BW×4×8 (first logged). Core: Pallof Press 18kg×4×8 (first logged), VKR BW×4×11 as suggested (new PR). 2 new PRs.",
    exercises: [
      { name: "Angled Leg Press", sets: [ { reps: 7, weight: 202 }, { reps: 7, weight: 202 }, { reps: 7, weight: 202 }, { reps: 7, weight: 202 } ] },
      { name: "Dumbbell RDL", sets: [ { reps: 7, weight: 45 }, { reps: 7, weight: 45 }, { reps: 7, weight: 45 }, { reps: 7, weight: 45 } ] },
      { name: "Leg Extensions", sets: [ { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 } ] },
      { name: "Leg Curls", sets: [ { reps: 8, weight: 116 }, { reps: 8, weight: 116 }, { reps: 8, weight: 116 }, { reps: 8, weight: 116 } ] },
      { name: "Hip Thrust", sets: [ { reps: 8, weight: 40 }, { reps: 8, weight: 40 }, { reps: 8, weight: 40 }, { reps: 8, weight: 40 } ] },
      { name: "Dumbbell Calf Raise", sets: [ { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 } ] },
      { name: "Calf Raises Machine", sets: [ { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 } ] },
      { name: "Back Extension (45°)", sets: [ { reps: 8 }, { reps: 8 }, { reps: 8 }, { reps: 8 } ] },
      { name: "Pallof Press", sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "VKR", sets: [ { reps: 11 }, { reps: 11 }, { reps: 11 }, { reps: 11 } ] },
    ],
  },
  // 13 Nov — Interval Run, outdoor (time not given)
  {
    datetime: "2026-11-13T09:30", timeUnknown: true, note: "Interval Run — outdoor, Tel Aviv boardwalk (flat), clock time not given. Nike Run Club: 3.44 km in 24:01 (avg 6:58/km), 257 kcal, cadence 148, elevation gain 2 m. Pace graph shows 6 run intervals peaking ~5:30-6:00/km (fastest 5:01/km) with walk recoveries down to ~10:29/km — one more round and faster runs than the reduced 5×2 plan, despite neck/upper-back soreness. No HR data.",
    exercises: [
      { name: "Outdoor Run", distanceKm: 3.44, durationMin: 24.02, cadence: 148, elevationGainM: 2 },
    ],
  },
  // 10 Nov — Shoulders (14:00)
  {
    datetime: "2026-11-10T14:00", note: "Shoulders day (14:00) — Dumbbell Shoulder Press 20kg each×3×12, as suggested (new PR). Front Raises 18kg DB×4×11, as suggested (new PR). Farmer's Hold 24kg each×4×40s (ties best). Cable Face Pull 36kg×3×10 (new PR — +7kg over the 29kg×3×10 best; est. 1RM 48 vs 38.7). Shoulder Shrugs 26kg each×3×11, as suggested (new PR). 4 new PRs.",
    exercises: [
      { name: "Dumbbell Shoulder Press", sets: [ { reps: 12, weight: 40 }, { reps: 12, weight: 40 }, { reps: 12, weight: 40 } ] },
      { name: "Front Raises", sets: [ { reps: 11, weight: 18 }, { reps: 11, weight: 18 }, { reps: 11, weight: 18 }, { reps: 11, weight: 18 } ] },
      { name: "Farmer's Hold", sets: [ { seconds: 40, weight: 48 }, { seconds: 40, weight: 48 }, { seconds: 40, weight: 48 }, { seconds: 40, weight: 48 } ] },
      { name: "Cable Face Pull", sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Shoulder Shrugs", sets: [ { reps: 11, weight: 52 }, { reps: 11, weight: 52 }, { reps: 11, weight: 52 } ] },
    ],
  },
  // 9 Nov — Incline Walk (time not given)
  {
    datetime: "2026-11-09T19:30", timeUnknown: true, note: "Incline Walk (treadmill, clock time not given) — 4.93 km in 63:55, avg pace 12:56 min/km (~4.6 km/h), 546 kcal per machine. Incline not shown: back-calculated with the ACSM walking equation from calories/speed at 80.9 kg bodyweight → ~7% average grade, ~350 m elevation gain (estimate, flagged). Longest incline walk logged.",
    exercises: [
      { name: "Incline Walk", distanceKm: 4.93, durationMin: 63.92, elevationGainM: 350 },
    ],
  },
  // 3 Nov — Stationary Bike, recumbent (05:38-06:18)
  {
    datetime: "2026-11-03T05:38", note: "Stationary Bike, \"lazy bike\" recumbent (hotel gym, ended 06:18) — 40:04 min, 7.90 mi (12.71 km), level 1, avg 11.8 mph / 70 rpm, 239 kcal per machine. Longest bike session logged.",
    exercises: [
      { name: "Stationary Bike", distanceKm: 12.71, durationMin: 40.07 },
    ],
  },
  // 2 Nov — Chest + Arms (11:45)
  {
    datetime: "2026-11-02T11:45", note: "Chest + Arms day (11:45, traveling) — Bench Press 27.5kg each side + 20kg bar (75kg)×3×11 (new PR, +1 rep). Incline Pec Fly 18kg each×4×12 (new PR). Incline Smith Machine Press 20kg each side×4×8 — new exercise, added to catalog; logged as 40kg plates only (Smith bar weight unknown, not counted). EZ Bar Curl 10kg each + bar×4×10 (ties best). Incline Hammer Curl 12.5kg each×4×10 (lighter, below best). Overhead DB Triceps Extension 20kg×4×11 (new PR). 3 new PRs.",
    exercises: [
      { name: "Bench Press", sets: [ { reps: 11, weight: 75 }, { reps: 11, weight: 75 }, { reps: 11, weight: 75 } ] },
      { name: "Incline Pec Fly", sets: [ { reps: 12, weight: 36 }, { reps: 12, weight: 36 }, { reps: 12, weight: 36 }, { reps: 12, weight: 36 } ] },
      { name: "Incline Smith Machine Press", sets: [ { reps: 8, weight: 40 }, { reps: 8, weight: 40 }, { reps: 8, weight: 40 }, { reps: 8, weight: 40 } ] },
      { name: "EZ Bar Curl", sets: [ { reps: 10, weight: 30 }, { reps: 10, weight: 30 }, { reps: 10, weight: 30 }, { reps: 10, weight: 30 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 10, weight: 12.5 }, { reps: 10, weight: 12.5 }, { reps: 10, weight: 12.5 }, { reps: 10, weight: 12.5 } ] },
      { name: "Overhead DB Triceps Extension", sets: [ { reps: 11, weight: 20 }, { reps: 11, weight: 20 }, { reps: 11, weight: 20 }, { reps: 11, weight: 20 } ] },
    ],
  },
  // 31 Oct — Legs (started 08:30)
  {
    datetime: "2026-10-31T08:30", note: "Legs day (started 08:30) — Calf Raises Machine 81kg×4×10, as suggested (new PR). Leg Press 132kg×4×12 (rebuild to best — ties). Leg Extensions 111kg×4×12 (ties best). Hack Squat 10kg plate each side + 42.6kg frame + bodyweight (80.9kg) = 143.5kg×4×8 (new PR — first loaded session, vs bodyweight+frame ×4×7). 2 new PRs.",
    exercises: [
      { name: "Calf Raises Machine", sets: [ { reps: 10, weight: 81 }, { reps: 10, weight: 81 }, { reps: 10, weight: 81 }, { reps: 10, weight: 81 } ] },
      { name: "Leg Press", sets: [ { reps: 12, weight: 132 }, { reps: 12, weight: 132 }, { reps: 12, weight: 132 }, { reps: 12, weight: 132 } ] },
      { name: "Leg Extensions", sets: [ { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 } ] },
      { name: "Hack Squat", sets: [ { reps: 8, weight: 143.5 }, { reps: 8, weight: 143.5 }, { reps: 8, weight: 143.5 }, { reps: 8, weight: 143.5 } ] },
    ],
  },
  // 30 Oct — Back (started 08:50)
  {
    datetime: "2026-10-30T08:50", note: "Back day (started 08:50) — Low Row 79kg×4×12, as suggested (new PR — est. 1RM 110.6 vs 108.0). Lat Pulldown (Wide Grip) 79kg×3×6 — heavier, fewer reps; est. 1RM 94.8 vs 100.0 best (75kg×3×10, 10-03), not a PR. Diverging Seated Row 97kg×4×12, as suggested (ties the 10-03 best). Dumbbell Pullover 22.5kg×4×11, as suggested (new PR — est. 1RM 30.75 vs 30.0). 2 new PRs. SNAPSHOT bests for DSR/Wide Grip corrected to the 10-03 values (had lagged).",
    exercises: [
      { name: "Low Row", sets: [ { reps: 12, weight: 79 }, { reps: 12, weight: 79 }, { reps: 12, weight: 79 }, { reps: 12, weight: 79 } ] },
      { name: "Lat Pulldown (Wide Grip)", sets: [ { reps: 6, weight: 79 }, { reps: 6, weight: 79 }, { reps: 6, weight: 79 } ] },
      { name: "Diverging Seated Row", sets: [ { reps: 12, weight: 97 }, { reps: 12, weight: 97 }, { reps: 12, weight: 97 }, { reps: 12, weight: 97 } ] },
      { name: "Dumbbell Pullover", sets: [ { reps: 11, weight: 22.5 }, { reps: 11, weight: 22.5 }, { reps: 11, weight: 22.5 }, { reps: 11, weight: 22.5 } ] },
    ],
  },
  // 27 Oct — Shoulders (clock time not given, placeholder 07:30)
  {
    datetime: "2026-10-27T07:30", timeUnknown: true, note: "Shoulders day (clock time not given, placeholder 07:30) — Cable Face Pull 27kg×1×10 opener then 29kg×3×10 (new PR — est. 1RM 38.7 vs 34.2 prior best at 27kg×4×8). Dumbbell Shoulder Press 20kg each (40kg)×3×11, as suggested (new PR — est. 1RM 54.7 vs 53.3). Front Raises 18kg DB×4×10, ties best. Farmer's Hold 20kg each (40kg, 'each' assumed)×4×45s — +5s duration but lighter than the 24kg-each best, not a PR by load-time. Rear Delt Machine 73kg×3×10, as best (ties). 2 new PRs.",
    exercises: [
      { name: "Cable Face Pull",          sets: [ { reps: 10, weight: 27 }, { reps: 10, weight: 29 }, { reps: 10, weight: 29 }, { reps: 10, weight: 29 } ] },
      { name: "Dumbbell Shoulder Press",  sets: [ { reps: 11, weight: 40 }, { reps: 11, weight: 40 }, { reps: 11, weight: 40 } ] },
      { name: "Front Raises",             sets: [ { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 } ] },
      { name: "Farmer's Hold",            sets: [ { seconds: 45, weight: 40 }, { seconds: 45, weight: 40 }, { seconds: 45, weight: 40 }, { seconds: 45, weight: 40 } ] },
      { name: "Rear Delt Machine",        sets: [ { reps: 10, weight: 73 }, { reps: 10, weight: 73 }, { reps: 10, weight: 73 } ] },
    ],
  },
  // 24 Oct — Outdoor Walk (07:53-08:53)
  {
    datetime: "2026-10-24T07:53", note: "Outdoor Walk (07:53-08:53) — 1 hour, ~8000 steps, solid walking pace, exact distance not given. Estimated ~5.6km from step count (~0.7m/step), flagged as approximate.",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 5.6, durationMin: 60 },
    ],
  },
  // 23 Oct — Chest + Arms (10:08)
  {
    datetime: "2026-10-23T10:08", note: "Chest + Arms day (10:08) — Bench Press 27.5kg each side + 20kg bar (75kg)×3×10, logged directly (new PR — est. 1RM 100.0 vs 94.25 prior best at 72.5kg×4×9). Incline Pec Fly 18kg each (36kg)×4×11, as suggested (+1 rep on best, new PR — est. 1RM 49.2 vs 48.0 prior best at 36kg×4×10). Seated Dips 49.5kg each side (99kg added, dip belt)×4×8, logged directly — different execution from the 94kg machine best, not comparable. EZ Bar Curl 10kg each + bar (30kg)×4×8, logged directly (lighter session, below the 4×10 best, not a PR). Incline Hammer Curl 14kg each×4×10, logged directly (lighter session, below the 20kg each×3×8 best, not a PR). 2 new PRs.",
    exercises: [
      { name: "Bench Press",          sets: [ { reps: 10, weight: 75 }, { reps: 10, weight: 75 }, { reps: 10, weight: 75 } ] },
      { name: "Incline Pec Fly",      sets: [ { reps: 11, weight: 36 }, { reps: 11, weight: 36 }, { reps: 11, weight: 36 }, { reps: 11, weight: 36 } ] },
      { name: "Seated Dips",          sets: [ { reps: 8, weight: 99 }, { reps: 8, weight: 99 }, { reps: 8, weight: 99 }, { reps: 8, weight: 99 } ] },
      { name: "EZ Bar Curl",          sets: [ { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 } ] },
      { name: "Incline Hammer Curl",  sets: [ { reps: 10, weight: 14 }, { reps: 10, weight: 14 }, { reps: 10, weight: 14 }, { reps: 10, weight: 14 } ] },
    ],
  },
  // 20 Oct — Legs (05:50)
  {
    datetime: "2026-10-20T05:50", note: "Legs day (05:50) — Leg Press 136kg×4×8, logged directly (heavier weight but fewer reps than the 132kg×4×12 best — est. 1RM 172.3 vs 184.8, not a PR). Calf Raises Machine 81kg×4×9 (inc. frame), as suggested (new PR — est. 1RM 105.3 vs 103.9 prior best at 76kg×4×11). Glute Extension 59kg×2×6, ties best exactly. Leg Extensions 111kg×4×12, ties best exactly. 1 new PR. Logged as part of a multi-day catch-up batch after a usage-credit gap (2026-10-16 evening to 2026-10-20 16:00) — macros/supplements not retracked for this window per explicit user instruction, only workouts/lifestyle/sleep.",
    exercises: [
      { name: "Leg Press",            sets: [ { reps: 8, weight: 136 }, { reps: 8, weight: 136 }, { reps: 8, weight: 136 }, { reps: 8, weight: 136 } ] },
      { name: "Calf Raises Machine",  sets: [ { reps: 9, weight: 81 }, { reps: 9, weight: 81 }, { reps: 9, weight: 81 }, { reps: 9, weight: 81 } ] },
      { name: "Glute Extension",      sets: [ { reps: 6, weight: 59 }, { reps: 6, weight: 59 } ] },
      { name: "Leg Extensions",       sets: [ { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 } ] },
    ],
  },
  // 18 Oct — Outdoor Run (14:45 placeholder — clock time not given)
  {
    datetime: "2026-10-18T14:45", timeUnknown: true, note: "Outdoor Run — clock time not given, placeholder 14:45 — 2.25km in 14:45 (6:33/km avg pace). No kcal/cadence/elevation given, no heart-rate monitor worn. Logged as part of a multi-day catch-up batch after a usage-credit gap.",
    exercises: [
      { name: "Outdoor Run", distanceKm: 2.25, durationMin: 14.75 },
    ],
  },
  // 17 Oct — Chest + Arms (clock time not given)
  {
    datetime: "2026-10-17T10:00", timeUnknown: true, note: "Chest + Arms day — clock time not given, placeholder 10:00. Incline Bench Press 22.5kg each side + 20kg bar (65kg)×3×10, logged directly (higher reps than the 72.5kg×4×7 best but still below it by est. 1RM — 86.7 vs 89.4, not a PR). Seated Dips 36kg each side (72kg added, dip belt)×4×10, logged directly — different execution from the 94kg machine best, not comparable, no PR read (large jump from the prior 25kg-added dip-belt session — confirmed accurate by the user). EZ Bar Curl 10kg each + bar (30kg)×4×10, logged directly (new PR — est. 1RM 40.0 vs 33.3 prior best at 25kg×4×10). Incline Pec Fly 18kg each (36kg)×4×10, +1 rep on best (new PR — est. 1RM 48.0 vs 46.8 prior best at 36kg×4×9). Low Pulley Biceps Curl 36kg×4×8 — new exercise, added to the catalog and logged for the first time (not a PR, first-ever entry; distinct cable low-pulley curl station from the Biceps Curl Machine). Single-Hand DB Triceps Extension 12kg each×4×9 — this exact result was already logged as a PR on 2026-10-08, but the SNAPSHOT best/latest had stayed stuck at 12kg each×4×8 since then (a stale-data bug, not a fresh PR this session) — corrected to 12kg each×4×9 here. Incline DB Curl 12kg each×4×10, logged directly (lighter session, below the 20kg each×3×6 best, not a PR). 2 new PRs + 1 new exercise added to rotation + 1 stale-SNAPSHOT correction. Logged as part of a multi-day catch-up batch after a usage-credit gap.",
    exercises: [
      { name: "Incline Bench Press",                sets: [ { reps: 10, weight: 65 }, { reps: 10, weight: 65 }, { reps: 10, weight: 65 } ] },
      { name: "Seated Dips",                         sets: [ { reps: 10, weight: 72 }, { reps: 10, weight: 72 }, { reps: 10, weight: 72 }, { reps: 10, weight: 72 } ] },
      { name: "EZ Bar Curl",                         sets: [ { reps: 10, weight: 30 }, { reps: 10, weight: 30 }, { reps: 10, weight: 30 }, { reps: 10, weight: 30 } ] },
      { name: "Incline Pec Fly",                     sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Low Pulley Biceps Curl",              sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
      { name: "Single-Hand DB Triceps Extension",    sets: [ { reps: 9, weight: 12 }, { reps: 9, weight: 12 }, { reps: 9, weight: 12 }, { reps: 9, weight: 12 } ] },
      { name: "Incline DB Curl",                     sets: [ { reps: 10, weight: 12 }, { reps: 10, weight: 12 }, { reps: 10, weight: 12 }, { reps: 10, weight: 12 } ] },
    ],
  },
  // 15 Oct — Back, hotel gym while traveling (07:00)
  {
    datetime: "2026-10-15T07:00", note: "Back day (07:00, hotel gym) — Row Machine 85.5kg×4×8, logged directly — new exercise, hotel-gym substitute for Diverging Seated Row/Low Row, added to the catalog and given its first SNAPSHOT entry (not a PR, first-ever logged). Dumbbell Pullover 22.5kg×4×10, as suggested (new PR — est. 1RM 30.0 vs 29.25 prior best at 22.5kg×4×9). Dead Hang 30s+30s+30s — ties the prior best's 90s total hold time (35s+30s+25s) with a more even distribution, not a strict PR. 1 new PR + 1 new exercise added to rotation.",
    exercises: [
      { name: "Row Machine",             sets: [ { reps: 8, weight: 85.5 }, { reps: 8, weight: 85.5 }, { reps: 8, weight: 85.5 }, { reps: 8, weight: 85.5 } ] },
      { name: "Dumbbell Pullover",       sets: [ { reps: 10, weight: 22.5 }, { reps: 10, weight: 22.5 }, { reps: 10, weight: 22.5 }, { reps: 10, weight: 22.5 } ] },
      { name: "Dead Hang",               sets: [ { seconds: 30 }, { seconds: 30 }, { seconds: 30 } ] },
    ],
  },
  // 13 Oct — Shoulders (07:50)
  {
    datetime: "2026-10-13T07:50", note: "Shoulders day (07:50) — Cable Face Pull 27kg×4×8, logged directly (new PR — est. 1RM 34.2 vs 24.5 prior best at 17.5kg×4×12). Dumbbell Shoulder Press 20kg each (40kg total)×3×10, as suggested (new PR — est. 1RM 53.3 vs 52.0 prior best at 20kg each×1×9). Farmer's Hold 24kg each (48kg total)×4×40s, as suggested (new PR — +5s on the prior best of 4×35s). Front Raises 18kg×4×10, logged with a dumbbell instead of the usual kettlebell, same weight (new PR — est. 1RM 24.0 vs 23.4 prior best at 18kg×4×9). Shoulder Shrugs 26kg each (52kg total)×3×10, as suggested (rebuild to best — ties exactly). 4 new PRs.",
    exercises: [
      { name: "Cable Face Pull",           sets: [ { reps: 8, weight: 27 }, { reps: 8, weight: 27 }, { reps: 8, weight: 27 }, { reps: 8, weight: 27 } ] },
      { name: "Dumbbell Shoulder Press",   sets: [ { reps: 10, weight: 40 }, { reps: 10, weight: 40 }, { reps: 10, weight: 40 } ] },
      { name: "Farmer's Hold",             sets: [ { seconds: 40, weight: 48 }, { seconds: 40, weight: 48 }, { seconds: 40, weight: 48 }, { seconds: 40, weight: 48 } ] },
      { name: "Front Raises",              sets: [ { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 } ] },
      { name: "Shoulder Shrugs",           sets: [ { reps: 10, weight: 52 }, { reps: 10, weight: 52 }, { reps: 10, weight: 52 } ] },
    ],
  },
  // 11 Oct — Legs (20:30)
  {
    datetime: "2026-10-11T20:30", note: "Legs day (20:30) — Leg Press 132kg×4×12, as suggested (new PR — est. 1RM 184.8 vs 180.4 prior best at 132kg×4×11). Dumbbell Calf Raise 26.5kg each (53kg total)×4×8, as suggested (+2.5kg, reset to 4×8 from 24kg each×4×12 — est. 1RM essentially flat at 67.1 vs 67.2, a weight-up/rep-reset rather than a strict PR). Glute Extension 59kg×2×6, as suggested (new PR — est. 1RM 70.8 vs 68.8 prior best at 59kg×2×5). Hack Squat Bodyweight+42.6kg frame×4×7, as suggested +1 extra set (new PR — est. 1RM 152.6 vs 148.4 prior best at 3×6, plus an added 4th set). Finished with Incline Walk (treadmill), 15 min, 0.95km, 110m elevation, 125 kcal. 3 new PRs.",
    exercises: [
      { name: "Leg Press",            sets: [ { reps: 12, weight: 132 }, { reps: 12, weight: 132 }, { reps: 12, weight: 132 }, { reps: 12, weight: 132 } ] },
      { name: "Dumbbell Calf Raise",  sets: [ { reps: 8, weight: 53 }, { reps: 8, weight: 53 }, { reps: 8, weight: 53 }, { reps: 8, weight: 53 } ] },
      { name: "Glute Extension",      sets: [ { reps: 6, weight: 59 }, { reps: 6, weight: 59 } ] },
      { name: "Hack Squat",           sets: [ { reps: 7, weight: 123.7 }, { reps: 7, weight: 123.7 }, { reps: 7, weight: 123.7 }, { reps: 7, weight: 123.7 } ] },
      { name: "Incline Walk",         distanceKm: 0.95, durationMin: 15, elevationGainM: 110 },
    ],
  },
  // 10 Oct — Outdoor Walk, Jerusalem (Gan Sacher, 08:15)
  {
    datetime: "2026-10-10T08:15", note: "Outdoor Walk — Jerusalem (Gan Sacher), 08:15 — 4km in 50 min, hilly/inclined route (no exact elevation gain reported). No heart-rate monitor worn.",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 4, durationMin: 50 },
    ],
  },
  // 8 Oct — Chest (15:00)
  {
    datetime: "2026-10-08T15:00", note: "Chest day (15:00) — Bench Press 72.5kg×4×9, as best (ties exactly, no PR). Incline Pec Fly 18kg each (36kg total)×4×10, as suggested (new PR — est. 1RM 48.0 vs 46.8 prior best at 36kg×4×9). Narrow Push-Ups BW×4×11, as suggested (new PR — est. 1RM 110.7 vs 108.0 prior best at BW×4×10). EZ Bar Curl 7.5kg each + bar (25kg total)×4×10 — new exercise, added to the catalog and logged for the first time (not a PR, first-ever entry). Single-Hand DB Triceps Extension 12kg each×4×9, +1 rep on best (new PR — est. 1RM 15.6 vs 15.2 prior best at 12kg each×4×8). 3 new PRs + 1 new exercise added to rotation.",
    exercises: [
      { name: "Bench Press",                       sets: [ { reps: 9, weight: 72.5 }, { reps: 9, weight: 72.5 }, { reps: 9, weight: 72.5 }, { reps: 9, weight: 72.5 } ] },
      { name: "Incline Pec Fly",                    sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Narrow Push-Ups",                    sets: [ { reps: 11 }, { reps: 11 }, { reps: 11 }, { reps: 11 } ] },
      { name: "EZ Bar Curl",                        sets: [ { reps: 10, weight: 25 }, { reps: 10, weight: 25 }, { reps: 10, weight: 25 }, { reps: 10, weight: 25 } ] },
      { name: "Single-Hand DB Triceps Extension",   sets: [ { reps: 9, weight: 12 }, { reps: 9, weight: 12 }, { reps: 9, weight: 12 }, { reps: 9, weight: 12 } ] },
    ],
  },
  // 6 Oct — Outdoor Run, Or Akiva (15:10-15:24, + extra walking after)
  {
    datetime: "2026-10-06T15:10", note: "Outdoor Run — Or Akiva, Haifa District (15:10-15:24, Nike Run Club) — 2.01km in 13:57 (6:56/km avg pace), 149 kcal, 7m elevation gain, cadence 154. No heart-rate monitor worn. Additional walking afterward, not tracked/quantified separately.",
    exercises: [
      { name: "Outdoor Run", distanceKm: 2.01, durationMin: 13.95, cadence: 154, elevationGainM: 7 },
    ],
  },
  // 3 Oct — Back (ended ~10:00)
  {
    datetime: "2026-10-03T10:00", note: "Back day (ended ~10:00, start time not given) — all exercises performed as suggested. Diverging Seated Row 97kg×4×12, as suggested (new PR — est. 1RM 135.8 vs 132.6 prior best at 97kg×4×11). Lat Pulldown (Wide Grip) 75kg×3×10, as suggested (new PR — est. 1RM 100.0 vs 97.5 prior best at 75kg×3×9). Dead Hang 35s+30s+25s, as suggested (rebuild to best — ties exactly). Reverse Incline DB Row 26kg each (52kg total)×4×12, as suggested (rebuild to best — ties exactly). Dumbbell Pullover 22.5kg×4×10, as suggested (new PR — est. 1RM 30.0 vs 29.25 prior best at 22.5kg×4×9). Low Row (also suggested) was not performed this session. 3 new PRs.",
    exercises: [
      { name: "Diverging Seated Row",    sets: [ { reps: 12, weight: 97 }, { reps: 12, weight: 97 }, { reps: 12, weight: 97 }, { reps: 12, weight: 97 } ] },
      { name: "Lat Pulldown (Wide Grip)", sets: [ { reps: 10, weight: 75 }, { reps: 10, weight: 75 }, { reps: 10, weight: 75 } ] },
      { name: "Dead Hang",               sets: [ { seconds: 35 }, { seconds: 30 }, { seconds: 25 } ] },
      { name: "Reverse Incline DB Row",  sets: [ { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 } ] },
      { name: "Dumbbell Pullover",       sets: [ { reps: 10, weight: 22.5 }, { reps: 10, weight: 22.5 }, { reps: 10, weight: 22.5 }, { reps: 10, weight: 22.5 } ] },
    ],
  },
  // 2 Oct — Outdoor Run, Or Akiva (14:52-15:27)
  {
    datetime: "2026-10-02T14:52", note: "Outdoor Run — Or Akiva, Haifa District (14:52-15:27, Nike Run Club) — 2.91km in 35:06 (12:02/km avg pace), 161 kcal, 18m elevation gain, cadence 120. No heart-rate monitor worn.",
    exercises: [
      { name: "Outdoor Run", distanceKm: 2.91, durationMin: 35.1, cadence: 120, elevationGainM: 18 },
    ],
  },
  // 29 Sep — Shoulders (15:00)
  {
    datetime: "2026-09-29T15:00", note: "Shoulders day (15:00) — Farmer's Hold 24kg each×4×35s (ties best exactly). Front Raises 18kg×4×9, as suggested (new PR — est. 1RM 23.4 vs 22.8 prior best at 18kg×4×8). Lateral Raises 16kg each×4×9 (ties best exactly). Rear Delt Machine 73kg×3×10, as suggested (new PR — est. 1RM 97.3 vs 94.9 prior best at 73kg×3×9). Dumbbell Shoulder Press 20kg each×3×9 — matches the 20kg×9 best set exactly, but with all 3 sets landing 9 reps (more consistent than the prior best's 2×9, 1×8 dropoff), not a strict est.1RM PR. 2 new PRs.",
    exercises: [
      { name: "Farmer's Hold",             sets: [ { seconds: 35, weight: 48 }, { seconds: 35, weight: 48 }, { seconds: 35, weight: 48 }, { seconds: 35, weight: 48 } ] },
      { name: "Front Raises",              sets: [ { reps: 9, weight: 18 }, { reps: 9, weight: 18 }, { reps: 9, weight: 18 }, { reps: 9, weight: 18 } ] },
      { name: "Lateral Raises",            sets: [ { reps: 9, weight: 32 }, { reps: 9, weight: 32 }, { reps: 9, weight: 32 }, { reps: 9, weight: 32 } ] },
      { name: "Rear Delt Machine",         sets: [ { reps: 10, weight: 73 }, { reps: 10, weight: 73 }, { reps: 10, weight: 73 } ] },
      { name: "Dumbbell Shoulder Press",   sets: [ { reps: 9, weight: 40 }, { reps: 9, weight: 40 }, { reps: 9, weight: 40 } ] },
    ],
  },
  // 28 Sep — Outdoor Walk, Or Akiva (18:34-19:11)
  {
    datetime: "2026-09-28T18:34", note: "Outdoor Walk — Or Akiva (Nike Run Club) — 3.69km in 36:54 (10:00/km pace), 223 kcal, 13m elevation gain, cadence 125. No heart-rate monitor worn.",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 3.69, durationMin: 36.9, cadence: 125, elevationGainM: 13 },
    ],
  },
  // 26 Sep — Legs (10:09-10:41), + incline treadmill cooldown (later)
  {
    datetime: "2026-09-26T10:09", note: "Legs day (10:09-10:41) — Leg Press 132kg×4×11, as suggested (new PR — est. 1RM 180.4 vs 176.0 prior best). Leg Extensions 111kg×4×12 (ties best exactly). Leg Curls 111kg×4×12 (ties best exactly). Calf Raises Machine 81kg×4×8 — still under the 76kg×4×11 rebuild target (est. 1RM 102.6 vs 103.87), not a PR. Outer Thigh 79kg×4×12 — new PR by est. 1RM (110.6 vs 105.33 prior best at 79kg×5×10) despite 1 fewer set. 2 new PRs. Capped off with an incline treadmill cooldown — 0.7km in 15:15 (~2.75 km/h), 90 kcal, ~7.9% incline / 55m elevation gain (estimated via ACSM walking VO2 equation from speed+kcal+bodyweight, since incline % wasn't read off the display directly — rough estimate, flagged low-confidence).",
    exercises: [
      { name: "Leg Press",           sets: [ { reps: 11, weight: 132 }, { reps: 11, weight: 132 }, { reps: 11, weight: 132 }, { reps: 11, weight: 132 } ] },
      { name: "Leg Extensions",      sets: [ { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 } ] },
      { name: "Leg Curls",           sets: [ { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 } ] },
      { name: "Calf Raises Machine", sets: [ { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 } ] },
      { name: "Outer Thigh",         sets: [ { reps: 12, weight: 79 }, { reps: 12, weight: 79 }, { reps: 12, weight: 79 }, { reps: 12, weight: 79 } ] },
      { name: "Incline Walk",        distanceKm: 0.7, durationMin: 15.25, elevationGainM: 55 },
    ],
  },
  // 25 Sep — Chest (clock time not given)
  {
    datetime: "2026-09-25T16:00", note: "Chest day (clock time not given, placeholder 16:00) — Bench Press 72.5kg×4×9, as suggested (new PR — est. 1RM 94.25 vs 91.83 prior best). Decline Bench Press 72.5kg×4×7, as suggested (new PR — est. 1RM 89.42 vs 87.0 prior best). Incline Dumbbell Bench Press 24kg each×1×10, same weight but abbreviated to 1 set only (not a PR — est. 1RM 64.0 vs 65.6 prior best). Incline Bench Press (barbell) 22.5kg each side + 20kg bar = 65kg×3×7 — a lighter session, well under the 72.5kg×4×7 best (est. 1RM 80.17 vs 89.42), not a PR. Seated Dips 12.5kg each side (25kg added weight via dip belt)×4×10 — different execution from the 94kg machine best (not comparable, no PR read). Incline Pec Fly 18kg each×3×9 — ties the 18kg×4×9 best exactly by weight/reps (one fewer set). 2 new PRs. Capped off with an easy Precor stationary bike cooldown — 5.15km in 22:06, avg 64 RPM, 52 kcal, no heart-rate monitor worn (\"lazy bike\").",
    exercises: [
      { name: "Bench Press",                  sets: [ { reps: 9, weight: 72.5 }, { reps: 9, weight: 72.5 }, { reps: 9, weight: 72.5 }, { reps: 9, weight: 72.5 } ] },
      { name: "Decline Bench Press",          sets: [ { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 } ] },
      { name: "Incline Dumbbell Bench Press", sets: [ { reps: 10, weight: 48 } ] },
      { name: "Incline Bench Press",          sets: [ { reps: 7, weight: 65 }, { reps: 7, weight: 65 }, { reps: 7, weight: 65 } ] },
      { name: "Seated Dips",                  sets: [ { reps: 10, weight: 25 }, { reps: 10, weight: 25 }, { reps: 10, weight: 25 }, { reps: 10, weight: 25 } ] },
      { name: "Incline Pec Fly",              sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
      { name: "Stationary Bike",              distanceKm: 5.15, durationMin: 22.1 },
    ],
  },
  // 24 Sep — Outdoor Run, Or Akiva (clock time not given, "morning run")
  {
    datetime: "2026-09-24T06:00", note: "Outdoor Run — Or Akiva, morning (Nike Run Club, clock time not given, placeholder 06:00) — 3.00km in 24:16 (8:05/km avg pace), 206 kcal, 16m elevation gain, cadence 143. No heart-rate monitor worn.",
    exercises: [
      { name: "Outdoor Run", distanceKm: 3.00, durationMin: 24.27, cadence: 143, elevationGainM: 16 },
    ],
  },
  // 19 Sep — Back, regular gym (11:20)
  {
    datetime: "2026-09-19T11:20",
    note: "Back day, regular gym — mostly following the app's suggested progression. Diverging Seated Row 97kg×4×11 (+1 rep over the suggested rebuild target of 97kg×4×10 — new PR, est. 1RM 132.6 vs 129.3 prior best). Low Row 79kg×4×11, as suggested (rebuild to best — ties the 79kg×4×11 best exactly). Lat Pulldown (Wide Grip) 75kg×3×9 (new PR — est. 1RM 97.5 vs 95.0 for the 75kg×3×8 best). Dumbbell Pullover 22.5kg×4×9, as suggested (new PR — est. 1RM 29.25 vs 28.5 for the 22.5kg×4×8 best; this gym's dumbbells go in 0.5kg increments, noted per the user in case a set landed at 22.5kg rather than a round number). Dead Hang 1×30s only (abbreviated — well short of the 35s+30s+25s best, not a PR read). 3 new PRs.",
    exercises: [
      { name: "Diverging Seated Row",     sets: [ { reps: 11, weight: 97 }, { reps: 11, weight: 97 }, { reps: 11, weight: 97 }, { reps: 11, weight: 97 } ] },
      { name: "Low Row",                  sets: [ { reps: 11, weight: 79 }, { reps: 11, weight: 79 }, { reps: 11, weight: 79 }, { reps: 11, weight: 79 } ] },
      { name: "Lat Pulldown (Wide Grip)", sets: [ { reps: 9, weight: 75 }, { reps: 9, weight: 75 }, { reps: 9, weight: 75 } ] },
      { name: "Dumbbell Pullover",        sets: [ { reps: 9, weight: 22.5 }, { reps: 9, weight: 22.5 }, { reps: 9, weight: 22.5 }, { reps: 9, weight: 22.5 } ] },
      { name: "Dead Hang",                sets: [ { seconds: 30 } ] },
    ],
  },
  // 18 Sep — Incline Walk, gym treadmill, second segment (15:40)
  {
    datetime: "2026-09-18T15:40",
    note: "Gym treadmill incline walk (Precor console), additional segment after the first — 0.85km in 13.5min, 115 kcal, ~100m elevation gain.",
    exercises: [
      { name: "Incline Walk", distanceKm: 0.85, durationMin: 13.5 },
    ],
  },
  // 18 Sep — Incline Walk, gym treadmill (14:55)
  {
    datetime: "2026-09-18T14:55",
    note: "Gym treadmill incline walk (Precor console) — 2.77km in 33:39 (12:08/km avg pace), 332 kcal, ~300m elevation gain over the segment (steep incline, accounting for the high calorie output relative to distance/time). No heart-rate monitor worn (console showed avg HR 0).",
    exercises: [
      { name: "Incline Walk", distanceKm: 2.77, durationMin: 33.65 },
    ],
  },
  // 16 Sep — Lower Body + Back, hotel gym while traveling (10:45)
  {
    datetime: "2026-09-16T10:45", note: "Hotel-gym session — Lower Body + Back (dumbbells to 20/22.5kg, kettlebells 8/12/16kg, one adjustable dual-pulley cable station, plus a seated leg extension machine and a lat pulldown machine). Departed from the pre-set plan (which was hamstring/glute-biased with cable-station substitutes) in favor of whatever equipment was actually available. Leg Extensions 50kg×4×10 (hotel machine's marker reading — user flagged the number as implausible/felt much harder than 50kg, likely a differently-calibrated stack; not comparable to home's 111kg machine, logged for session-load tracking only, not a PR read); Lat Pulldown (Wide Grip) 75kg×3×8 (correction 2026-09-18 — originally mislogged under Lat Pulldown (Triangle), but this hotel machine was actually a wide-grip attachment, not the close-neutral Triangle grip; first logged instance of this exercise, so both latest and best); Dumbbell Pullover 22.5kg×4×8 (new PR — est. 1RM 28.5 vs 28.0 for the 20kg×4×12 best); Dead Hang 35s+30s+25s (ties best exactly); Dumbbell RDL 22.5kg each (45kg total)×4×6 (new PR by load, but a different execution — two dumbbells, one per hand, vs the previous single-DB-both-hands style, so not a strictly equivalent progression); Incline Pec Fly 15kg each (30kg)×4×8 (below the 36kg/18kg-each best, not a PR — hotel dumbbell selection). Also did Rope Cable Extension on an offset-weighted cable machine, described only as 'Heavy' with no numeric marker available — not logged as a quantified set to avoid corrupting the real calibrated home PR (75kg×4×8) with an unverifiable number. 1 new PR + 1 first-time log (execution-caveated).",
    exercises: [
      { name: "Leg Extensions",           sets: [ { reps: 10, weight: 50 }, { reps: 10, weight: 50 }, { reps: 10, weight: 50 }, { reps: 10, weight: 50 } ] },
      { name: "Lat Pulldown (Wide Grip)", sets: [ { reps: 8, weight: 75 }, { reps: 8, weight: 75 }, { reps: 8, weight: 75 } ] },
      { name: "Dumbbell Pullover",       sets: [ { reps: 8, weight: 22.5 }, { reps: 8, weight: 22.5 }, { reps: 8, weight: 22.5 }, { reps: 8, weight: 22.5 } ] },
      { name: "Dead Hang",               sets: [ { seconds: 35 }, { seconds: 30 }, { seconds: 25 } ] },
      { name: "Dumbbell RDL",            sets: [ { reps: 6, weight: 45 }, { reps: 6, weight: 45 }, { reps: 6, weight: 45 }, { reps: 6, weight: 45 } ] },
      { name: "Incline Pec Fly",         sets: [ { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 } ] },
    ],
  },
  // 15 Sep — Shoulders/Arms, hotel gym while traveling (14:30)
  {
    datetime: "2026-09-15T14:30", note: "Hotel-gym session — Shoulders/Arms (dumbbells to 20kg, kettlebells 8/12/16kg, one adjustable dual-pulley cable station; no rear delt machine or biceps curl machine, substituted with cable work). Cable Face Pull 17.5kg×4×12 (new exercise, no home equivalent — replaces Rear Delt Machine); Shoulder Shrugs 20kg each (40kg)×4×12 (below the 52kg/26kg-each best — hotel dumbbells cap at 20kg vs home's 26kg, not a PR); Lateral Raises 15kg each (30kg)×4×8 (below the 32kg/16kg-each best, not a PR); Dumbbell Shoulder Press 17.5kg each (35kg)×3×10 (below the 40kg/20kg-each best, not a PR — kept deliberately light per the push-side correction plan); Farmer's Hold 20kg each (40kg)×4×35s (below the 48kg/24kg-each best at the same 35s duration, not a PR); Incline Hammer Curl 20kg each×3×8 (ties best exactly, not a new PR); Overhead DB Triceps Extension 20kg×4×10 (new PR — est. 1RM 26.7 vs 25.2 for the 18kg×4×12 best); Cable Curl 25kg×3×10 (new exercise, no home equivalent — replaces Biceps Curl Machine). 1 new PR.",
    exercises: [
      { name: "Cable Face Pull",                 sets: [ { reps: 12, weight: 17.5 }, { reps: 12, weight: 17.5 }, { reps: 12, weight: 17.5 }, { reps: 12, weight: 17.5 } ] },
      { name: "Shoulder Shrugs",                 sets: [ { reps: 12, weight: 40 }, { reps: 12, weight: 40 }, { reps: 12, weight: 40 }, { reps: 12, weight: 40 } ] },
      { name: "Lateral Raises",                  sets: [ { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 }, { reps: 8, weight: 30 } ] },
      { name: "Dumbbell Shoulder Press",         sets: [ { reps: 10, weight: 35 }, { reps: 10, weight: 35 }, { reps: 10, weight: 35 } ] },
      { name: "Farmer's Hold",                   sets: [ { seconds: 35, weight: 40 }, { seconds: 35, weight: 40 }, { seconds: 35, weight: 40 }, { seconds: 35, weight: 40 } ] },
      { name: "Incline Hammer Curl",              sets: [ { reps: 8, weight: 20 }, { reps: 8, weight: 20 }, { reps: 8, weight: 20 } ] },
      { name: "Overhead DB Triceps Extension",   sets: [ { reps: 10, weight: 20 }, { reps: 10, weight: 20 }, { reps: 10, weight: 20 }, { reps: 10, weight: 20 } ] },
      { name: "Cable Curl",                      sets: [ { reps: 10, weight: 25 }, { reps: 10, weight: 25 }, { reps: 10, weight: 25 } ] },
    ],
  },
  // 12 Sep — Legs day (09:00)
  {
    datetime: "2026-09-12T09:00", note: "Legs day",
    exercises: [
      { name: "Leg Press",             sets: [ { reps: 10, weight: 132 }, { reps: 10, weight: 132 }, { reps: 10, weight: 132 }, { reps: 10, weight: 132 } ] },
      { name: "Glute Extension",       sets: [ { reps: 5, weight: 59 }, { reps: 5, weight: 59 } ] },
      { name: "Calf Raises Machine",   sets: [ { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 } ] },
      { name: "Leg Curls",             sets: [ { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 } ] },
      { name: "Single-Leg Extensions", sets: [ { reps: 7, weight: 57 }, { reps: 7, weight: 57 }, { reps: 7, weight: 57 }, { reps: 7, weight: 57 } ] },
      { name: "Hip Thrust",            sets: [ { reps: 8, weight: 48 }, { reps: 8, weight: 48 }, { reps: 8, weight: 48 }, { reps: 8, weight: 48 } ] },
    ],
  },
  // 11 Sep — Outdoor Run, Or Akiva (15:00, Nike Run Club)
  {
    datetime: "2026-09-11T15:00", note: "Outdoor Run — Or Akiva, 31°C sun, ~240 kcal (Nike Run Club)",
    exercises: [
      { name: "Outdoor Run", distanceKm: 3.51, durationMin: 28.4, cadence: 138, elevationGainM: 23 },
    ],
  },
  // 10 Sep — Back day, return after layoff (adjusted weights)
  {
    datetime: "2026-09-10T18:00", note: "Back day, return after a ~10-day layoff + back/leg stress from moving — adjusted plan (time approximated, not given)",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 10, weight: 85 }, { reps: 10, weight: 85 }, { reps: 10, weight: 85 }, { reps: 10, weight: 85 } ] },
      { name: "Low Row",                sets: [ { reps: 8, weight: 72 }, { reps: 8, weight: 72 }, { reps: 8, weight: 72 }, { reps: 8, weight: 72 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 25 }, { seconds: 25 }, { seconds: 25 } ] },
    ],
  },
  // 4 Sep — Outdoor Walk (09:00, concluded 10:00)
  {
    datetime: "2026-09-04T09:00", note: "Outdoor Walk — arms/legs sun exposure with 35 SPF sunscreen, concluded 10:00",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 4.2, durationMin: 60 },
    ],
  },
  // 2 Sep — Outdoor Walk, Or Akiva (17:15, concluded 17:45)
  {
    datetime: "2026-09-02T17:15", note: "Outdoor Walk — Or Akiva, sun exposure with 30 SPF applied to exposed skin, concluded 17:45",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 2.2, durationMin: 30 },
    ],
  },
  // 1 Sep — Outdoor Walk, suburban (20:50, concluded 21:20)
  {
    datetime: "2026-09-01T20:50", note: "Outdoor Walk — suburban, concluded 21:20",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 2.2, durationMin: 30 },
    ],
  },
  // 31 Aug — Stationary Bike, "lazy bike" tight recumbent angle (21:45)
  {
    datetime: "2026-08-31T21:45", note: "Stationary Bike, \"lazy bike\" at a tight recumbent angle (light ab engagement) — 60 kcal per machine",
    exercises: [
      { name: "Stationary Bike", distanceKm: 4.83 },
    ],
  },
  // 31 Aug — Back day, as suggested (20:30)
  {
    datetime: "2026-08-31T20:30", note: "Back day, as suggested (Lat Pulldown skipped)",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 10, weight: 97 }, { reps: 10, weight: 97 }, { reps: 10, weight: 97 }, { reps: 10, weight: 97 } ] },
      { name: "Low Row",                sets: [ { reps: 11, weight: 79 }, { reps: 11, weight: 79 }, { reps: 11, weight: 79 }, { reps: 11, weight: 79 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 8, weight: 56 }, { reps: 8, weight: 56 }, { reps: 8, weight: 56 }, { reps: 8, weight: 56 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 8, weight: 22 }, { reps: 8, weight: 22 }, { reps: 8, weight: 22 }, { reps: 8, weight: 22 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 35 }, { seconds: 30 }, { seconds: 25 } ] },
    ],
  },
  // 29 Aug — Outdoor Walk (08:40, concluded 10:00)
  {
    datetime: "2026-08-29T08:40", note: "Outdoor Walk — arms/legs sun exposure with 34 SPF sunscreen",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 6, durationMin: 80 },
    ],
  },
  // 28 Aug — Shoulders/Arms (אימון B, second one-off scheme with wife, Back skipped for fatigue) (07:45)
  {
    datetime: "2026-08-28T07:45", note: "Shoulders/Arms (אימון B, one-off scheme with wife, Back skipped for fatigue)",
    exercises: [
      { name: "Single-Hand DB Triceps Extension", sets: [ { reps: 8, weight: 12 }, { reps: 8, weight: 12 }, { reps: 8, weight: 12 } ] },
      { name: "Dumbbell Shoulder Press",          sets: [ { reps: 9, weight: 40 }, { reps: 9, weight: 40 }, { reps: 8, weight: 40 } ] },
      { name: "Shoulder Shrugs",                  sets: [ { reps: 10, weight: 52 }, { reps: 10, weight: 52 }, { reps: 10, weight: 52 } ] },
      { name: "Seated Dips",                      sets: [ { reps: 8, weight: 94 }, { reps: 8, weight: 94 }, { reps: 8, weight: 94 } ] },
      { name: "Front Raises",                     sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Rear Delt Machine",                sets: [ { reps: 9, weight: 73 }, { reps: 9, weight: 73 }, { reps: 9, weight: 73 } ] },
      { name: "Incline Hammer Curl",              sets: [ { reps: 8, weight: 20 }, { reps: 8, weight: 20 }, { reps: 8, weight: 20 } ] },
      { name: "Incline DB Curl",                  sets: [ { reps: 6, weight: 20 }, { reps: 6, weight: 20 }, { reps: 6, weight: 20 } ] },
    ],
  },
  // 26 Aug — Back day, as suggested (07:00)
  {
    datetime: "2026-08-26T07:00", note: "Back day, +1 rep across the board except Dead Hang",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 9, weight: 97 }, { reps: 9, weight: 97 }, { reps: 9, weight: 97 }, { reps: 9, weight: 97 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 }, { reps: 12, weight: 52 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 12, weight: 20 }, { reps: 12, weight: 20 }, { reps: 12, weight: 20 }, { reps: 12, weight: 20 } ] },
      { name: "Low Row",                sets: [ { reps: 11, weight: 79 }, { reps: 11, weight: 79 }, { reps: 11, weight: 79 }, { reps: 11, weight: 79 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 35 } ] },
    ],
  },
  // 24 Aug — Legs & Glutes, one-off scheme with wife (21:05)
  {
    datetime: "2026-08-24T21:05", note: "Legs & Glutes (אימון A, one-off 3-sets-each scheme with wife)",
    exercises: [
      { name: "Leg Extensions",   sets: [ { reps: 8, weight: 111 }, { reps: 8, weight: 111 }, { reps: 8, weight: 111 } ] },
      { name: "Leg Curls",        sets: [ { reps: 8, weight: 111 }, { reps: 8, weight: 111 }, { reps: 8, weight: 111 } ] },
      { name: "Inner Thigh",      sets: [ { reps: 9, weight: 79 }, { reps: 9, weight: 79 }, { reps: 9, weight: 79 } ] },
      { name: "Outer Thigh",      sets: [ { reps: 9, weight: 79 }, { reps: 9, weight: 79 }, { reps: 9, weight: 79 } ] },
      { name: "Glute Extension",  sets: [ { reps: 6, weight: 32 }, { reps: 6, weight: 32 }, { reps: 6, weight: 32 } ] },
      { name: "Leg Press",        sets: [ { reps: 10, weight: 132 }, { reps: 10, weight: 132 }, { reps: 10, weight: 132 } ] },
      { name: "Calf Raises Machine", sets: [ { reps: 6, weight: 83.5 }, { reps: 6, weight: 83.5 }, { reps: 6, weight: 83.5 } ] },
      { name: "Angled Leg Press", sets: [ { reps: 8, weight: 152 }, { reps: 8, weight: 152 }, { reps: 8, weight: 152 } ] },
      { name: "Hip Thrust",       sets: [ { reps: 8, weight: 81.1 }, { reps: 8, weight: 81.1 }, { reps: 8, weight: 81.1 } ] },
      { name: "Hack Squat",       sets: [ { reps: 6, weight: 123.7 }, { reps: 6, weight: 123.7 }, { reps: 6, weight: 123.7 } ] },
    ],
  },

  // 22 Aug — Arms, hotel gym, 17.5kg dumbbells (15:45)
  {
    datetime: "2026-08-22T15:45", note: "Arms (hotel gym, 17.5kg dumbbells)",
    exercises: [
      { name: "Incline Hammer Curl",           sets: [ { reps: 9, weight: 17.5 }, { reps: 9, weight: 17.5 }, { reps: 9, weight: 17.5 }, { reps: 9, weight: 17.5 } ] },
      { name: "Incline DB Curl",               sets: [ { reps: 7, weight: 17.5 }, { reps: 7, weight: 17.5 }, { reps: 7, weight: 17.5 }, { reps: 7, weight: 17.5 } ] },
      { name: "Flat DB Triceps Extension",     sets: [ { reps: 6, weight: 35 }, { reps: 6, weight: 35 }, { reps: 6, weight: 35 }, { reps: 6, weight: 35 } ] },
      { name: "Overhead DB Triceps Extension", sets: [ { reps: 13, weight: 17.5 }, { reps: 13, weight: 17.5 }, { reps: 13, weight: 17.5 }, { reps: 13, weight: 17.5 } ] },
      { name: "Forearm Twists",                sets: [ { reps: 8, weight: 35 }, { reps: 8, weight: 35 }, { reps: 8, weight: 35 }, { reps: 8, weight: 35 } ] },
    ],
  },

  // 21 Aug — Outdoor Run, Tel Aviv-Yafo beach promenade (clock time not given)
  {
    datetime: "2026-08-21T07:00", timeUnknown: true, note: "Outdoor Run — Tel Aviv-Yafo beach promenade (incl. untracked ~6min/0.5km warm-up)",
    exercises: [
      { name: "Outdoor Run", distanceKm: 4.68, durationMin: 44.2, cadence: 129, elevationGainM: 1 },
    ],
  },

  // 18 Aug — Shoulders (20:00)
  {
    datetime: "2026-08-18T20:00", note: "Shoulders",
    exercises: [
      { name: "Dumbbell Shoulder Press", sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Seated Lateral Raises",   sets: [ { reps: 10, weight: 24 }, { reps: 10, weight: 24 }, { reps: 10, weight: 24 }, { reps: 10, weight: 24 } ] },
      { name: "Shoulder Shrugs",         sets: [ { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 } ] },
      { name: "Farmer's Hold",           sets: [ { seconds: 30, weight: 52 }, { seconds: 30, weight: 52 }, { seconds: 30, weight: 52 }, { seconds: 30, weight: 52 } ] },
    ],
  },

  // 15 Aug — Back + Stationary Bike (rehab) (11:00)
  {
    datetime: "2026-08-15T11:00", note: "Back + Stationary Bike (rehab, low intensity, after weights)",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 8, weight: 97 }, { reps: 8, weight: 97 }, { reps: 8, weight: 97 }, { reps: 8, weight: 97 } ] },
      { name: "Low Row",                sets: [ { reps: 10, weight: 79 }, { reps: 10, weight: 79 }, { reps: 10, weight: 79 }, { reps: 10, weight: 79 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 11, weight: 52 }, { reps: 11, weight: 52 }, { reps: 11, weight: 52 }, { reps: 11, weight: 52 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 11, weight: 20 }, { reps: 11, weight: 20 }, { reps: 11, weight: 20 }, { reps: 11, weight: 20 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 35 }, { seconds: 30 }, { seconds: 25 } ] },
      { name: "Stationary Bike",        durationMin: 16, rpe: 3 },
    ],
  },

  // 14 Aug — Legs (16:45)
  {
    datetime: "2026-08-14T16:45", note: "Legs",
    exercises: [
      { name: "Calf Raises Machine",   sets: [ { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 }, { reps: 8, weight: 81 } ] },
      { name: "Angled Leg Press",      sets: [ { reps: 7, weight: 202 }, { reps: 7, weight: 202 }, { reps: 7, weight: 202 }, { reps: 7, weight: 202 } ] },
      { name: "Single-Leg Extensions", sets: [ { reps: 6, weight: 57 }, { reps: 6, weight: 57 }, { reps: 6, weight: 57 }, { reps: 6, weight: 57 } ] },
      { name: "Inner Thigh",           sets: [ { reps: 9, weight: 79 }, { reps: 9, weight: 79 }, { reps: 9, weight: 79 } ] },
      { name: "Outer Thigh",           sets: [ { reps: 10, weight: 79 }, { reps: 10, weight: 79 }, { reps: 10, weight: 79 }, { reps: 10, weight: 79 } ] },
    ],
  },

  // 12 Aug — Back (07:15)
  {
    datetime: "2026-08-12T07:15", note: "Back",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 6, weight: 100 }, { reps: 6, weight: 100 }, { reps: 6, weight: 100 }, { reps: 6, weight: 100 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 10, weight: 20 }, { reps: 10, weight: 20 }, { reps: 10, weight: 20 }, { reps: 10, weight: 20 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 10, weight: 52 }, { reps: 10, weight: 52 }, { reps: 10, weight: 52 }, { reps: 10, weight: 52 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 35 }, { seconds: 30 }, { seconds: 25 } ] },
    ],
  },

  // 10 Aug — Stationary bike, "lazy bike" level 3 (07:00)
  {
    datetime: "2026-08-10T07:00", note: "Stationary bike (\"lazy bike\", level 3) — 115 kcal per machine, avg speed 16.7km/h",
    exercises: [
      { name: "Stationary Bike", distanceKm: 6.8, durationMin: 25 },
    ],
  },

  // 9 Aug — Alternating run/walk, Or Akiva (18:15)
  {
    datetime: "2026-08-09T18:15", note: "Alternating run/walk — Or Akiva (sun exposure ~half the run)",
    exercises: [
      { name: "Outdoor Run", distanceKm: 5.01, durationMin: 46.03, cadence: 127, elevationGainM: 35 },
    ],
  },

  // 8 Aug — Chest (15:55)
  {
    datetime: "2026-08-08T15:55", note: "Chest",
    exercises: [
      { name: "Dumbbell Bench Press",         sets: [ { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 } ] },
      { name: "Incline Pec Fly",              sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
      { name: "Incline Dumbbell Bench Press", sets: [ { reps: 11, weight: 48 }, { reps: 11, weight: 48 }, { reps: 11, weight: 48 }, { reps: 11, weight: 48 } ] },
      { name: "Narrow Push-Ups",              sets: [ { reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 10 } ] },
    ],
  },

  // 7 Aug — Shoulders (10:30)
  {
    datetime: "2026-08-07T10:30", note: "Shoulders",
    exercises: [
      { name: "Dumbbell Shoulder Press", sets: [ { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 }, { reps: 10, weight: 36 } ] },
      { name: "Shoulder Shrugs",         sets: [ { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 } ] },
      { name: "Farmer's Hold",           sets: [ { seconds: 35, weight: 48 }, { seconds: 35, weight: 48 }, { seconds: 35, weight: 48 }, { seconds: 35, weight: 48 } ] },
      { name: "Lateral Raises",          sets: [ { reps: 9, weight: 32 }, { reps: 9, weight: 32 }, { reps: 9, weight: 32 }, { reps: 9, weight: 32 } ] },
    ],
  },

  // 4 Aug — Back (14:30)
  {
    datetime: "2026-08-04T14:30", note: "Back",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 8, weight: 97 }, { reps: 8, weight: 97 }, { reps: 8, weight: 97 }, { reps: 8, weight: 97 } ] },
      { name: "Low Row",                sets: [ { reps: 9, weight: 79 }, { reps: 9, weight: 79 }, { reps: 9, weight: 79 }, { reps: 9, weight: 79 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 9, weight: 52 }, { reps: 9, weight: 52 }, { reps: 9, weight: 52 }, { reps: 9, weight: 52 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 11, weight: 18 }, { reps: 11, weight: 18 }, { reps: 11, weight: 18 }, { reps: 11, weight: 18 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 35 }, { seconds: 35 } ] },
    ],
  },

  // 3 Aug — Chest (21:05)
  {
    datetime: "2026-08-03T21:05", note: "Chest",
    exercises: [
      { name: "Plank",               sets: [ { seconds: 35 }, { seconds: 35 }, { seconds: 35 } ] },
      { name: "Bench Press",         sets: [ { reps: 8, weight: 72.5 }, { reps: 8, weight: 72.5 }, { reps: 8, weight: 72.5 }, { reps: 8, weight: 72.5 } ] },
      { name: "Incline Bench Press", sets: [ { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 } ] },
      { name: "Incline Pec Fly",     sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
    ],
  },

  // 1 Aug — Back + Arms (09:00)
  {
    datetime: "2026-08-01T09:00", note: "Back + Arms",
    exercises: [
      { name: "Dumbbell Pullover",      sets: [ { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 8, weight: 52 } ] },
      { name: "Incline DB Curl",        sets: [ { reps: 6, weight: 18 }, { reps: 6, weight: 18 }, { reps: 6, weight: 18 }, { reps: 6, weight: 18 } ] },
      { name: "Incline Hammer Curl",    sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Half Curl",              sets: [ { reps: 5, weight: 36 }, { reps: 5, weight: 36 }, { reps: 5, weight: 36 }, { reps: 5, weight: 36 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 25 }, { seconds: 25 }, { seconds: 25 } ] },
    ],
  },

  // 29 Jul — Full Body (Deload) (06:10, one lift per section at ~87% of best, following the deload recommendation)
  {
    datetime: "2026-07-29T06:10", note: "Full Body (Deload)",
    exercises: [
      { name: "Pec Fly Machine",           sets: [ { reps: 6, weight: 73 }, { reps: 6, weight: 73 }, { reps: 6, weight: 73 } ] },
      { name: "Diverging Seated Row",      sets: [ { reps: 6, weight: 84 }, { reps: 6, weight: 84 }, { reps: 6, weight: 84 }, { reps: 6, weight: 84 } ] },
      { name: "Converging Shoulder Press", sets: [ { reps: 6, weight: 68 }, { reps: 6, weight: 68 }, { reps: 6, weight: 68 }, { reps: 6, weight: 68 } ] },
      { name: "Angled Leg Press",          sets: [ { reps: 5, weight: 172 }, { reps: 5, weight: 172 }, { reps: 5, weight: 172 }, { reps: 5, weight: 172 } ] },
      { name: "Rope Cable Extension",      sets: [ { reps: 6, weight: 64 }, { reps: 6, weight: 64 }, { reps: 6, weight: 64 }, { reps: 6, weight: 64 } ] },
    ],
  },

  // 27 Jul — Chest (20:20, followed the report's recommended Chest day)
  {
    datetime: "2026-07-27T20:20", note: "Chest",
    exercises: [
      { name: "Bench Press",         sets: [ { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 }, { reps: 7, weight: 72.5 } ] },
      { name: "Incline Bench Press", sets: [ { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 } ] },
      { name: "Decline Bench Press", sets: [ { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 } ] },
      { name: "VKR",                 sets: [ { reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 10 } ] },
      { name: "VKR to Sides",        sets: [ { reps: 8 }, { reps: 8 }, { reps: 8 }, { reps: 8 } ] },
    ],
  },

  // 25 Jul — Legs (10:20, followed the report's recommended Legs day)
  {
    datetime: "2026-07-25T10:20", note: "Legs",
    exercises: [
      { name: "Calf Raises Machine",   sets: [ { reps: 11, weight: 76 }, { reps: 11, weight: 76 }, { reps: 11, weight: 76 }, { reps: 11, weight: 76 } ] },
      { name: "Leg Press",             sets: [ { reps: 10, weight: 132 }, { reps: 10, weight: 132 }, { reps: 10, weight: 132 }, { reps: 10, weight: 132 } ] },
      { name: "Angled Leg Press",      sets: [ { reps: 7, weight: 202 }, { reps: 7, weight: 202 }, { reps: 7, weight: 202 }, { reps: 7, weight: 202 } ] },
      { name: "Single-Leg Extensions", sets: [ { reps: 6, weight: 57 }, { reps: 6, weight: 57 }, { reps: 6, weight: 57 }, { reps: 6, weight: 57 } ] },
      { name: "Outer Thigh",           sets: [ { reps: 10, weight: 79 }, { reps: 10, weight: 79 }, { reps: 10, weight: 79 }, { reps: 10, weight: 79 } ] },
      { name: "Inner Thigh",           sets: [ { reps: 8, weight: 79 }, { reps: 8, weight: 79 }, { reps: 8, weight: 79 } ] },
    ],
  },

  // 24 Jul — Shoulders (10:20, followed the report's recommended Shoulders day)
  {
    datetime: "2026-07-24T10:20", note: "Shoulders",
    exercises: [
      { name: "Front Raises",           sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Dumbbell Shoulder Press", sets: [ { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 }, { reps: 9, weight: 36 } ] },
      { name: "Shoulder Shrugs",        sets: [ { reps: 11, weight: 48 }, { reps: 11, weight: 48 }, { reps: 11, weight: 48 }, { reps: 11, weight: 48 } ] },
      { name: "Lateral Raises",         sets: [ { reps: 8, weight: 32 }, { reps: 8, weight: 32 }, { reps: 8, weight: 32 }, { reps: 8, weight: 32 } ] },
      { name: "Rear Delt Machine",      sets: [ { reps: 9, weight: 73 }, { reps: 9, weight: 73 }, { reps: 9, weight: 73 } ] },
      { name: "VKR",                    sets: [ { reps: 8 }, { reps: 8 }, { reps: 8 }, { reps: 8 } ] },
      { name: "VKR to Sides",           sets: [ { reps: 8 }, { reps: 8 }, { reps: 8 }, { reps: 8 } ] },
    ],
  },

  // 21 Jul — Back (15:30, followed the report's recommended Back day)
  {
    datetime: "2026-07-21T15:30", note: "Back",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 8, weight: 97 }, { reps: 8, weight: 97 }, { reps: 8, weight: 97 }, { reps: 8, weight: 97 } ] },
      { name: "Low Row",                sets: [ { reps: 8, weight: 79 }, { reps: 8, weight: 79 }, { reps: 8, weight: 79 }, { reps: 8, weight: 79 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 20 }, { seconds: 20 }, { seconds: 20 } ] },
    ],
  },

  // 19 Jul — Outdoor Run (clock time not given)
  {
    datetime: "2026-07-19T12:00", timeUnknown: true, note: "Outdoor Run",
    exercises: [
      { name: "Outdoor Run", distanceKm: 3.7, durationMin: 25 },
    ],
  },

  // 18 Jul — Arms (18:20, followed the report's recommended Arms day)
  {
    datetime: "2026-07-18T18:20", note: "Arms",
    exercises: [
      { name: "Incline Hammer Curl", sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Incline DB Curl",     sets: [ { reps: 5, weight: 18 }, { reps: 5, weight: 18 }, { reps: 5, weight: 18 }, { reps: 5, weight: 18 } ] },
      { name: "Half Curl",           sets: [ { reps: 6, weight: 32 }, { reps: 6, weight: 32 }, { reps: 6, weight: 32 }, { reps: 6, weight: 32 } ] },
      { name: "Forearm Twists",      sets: [ { reps: 10, weight: 24 }, { reps: 10, weight: 24 }, { reps: 10, weight: 24 }, { reps: 10, weight: 24 } ] },
      { name: "Dead Hang",           sets: [ { seconds: 20 }, { seconds: 20 }, { seconds: 20 } ] },
      { name: "Biceps Curl Machine", sets: [ { reps: 6, weight: 45 }, { reps: 6, weight: 45 } ] },
      { name: "Plank",               sets: [ { seconds: 45 } ] },
    ],
  },

  // 15 Jul — Chest (07:35)
  {
    datetime: "2026-07-15T07:35", note: "Chest",
    exercises: [
      { name: "Chest Press Machine", sets: [ { reps: 4, weight: 73 }, { reps: 4, weight: 73 }, { reps: 4, weight: 73 }, { reps: 4, weight: 73 } ] },
      { name: "Bench Press",         sets: [ { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 }, { reps: 6, weight: 72.5 } ] },
      { name: "Incline Bench Press", sets: [ { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 } ] },
      { name: "Incline Pec Fly",     sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
    ],
  },

  // 13 Jul — Stretching / rehab session + planks (21:05)
  {
    datetime: "2026-07-13T21:05", note: "Stretching / rehab + planks",
    exercises: [
      { name: "Stretching / Mobility (rehab)", sets: [ { seconds: 1200 } ] },
      { name: "Plank", sets: [ { seconds: 30 }, { seconds: 30 }, { seconds: 30 } ] },
    ],
  },

  // 11 Jul — Legs (followed the report's recommended Legs day)
  {
    datetime: "2026-07-11T21:00", note: "Legs",
    exercises: [
      { name: "Calf Raises Machine", sets: [ { reps: 10, weight: 77 }, { reps: 10, weight: 77 }, { reps: 10, weight: 77 }, { reps: 10, weight: 77 } ] },
      { name: "Angled Leg Press",    sets: [ { reps: 6, weight: 202 }, { reps: 6, weight: 202 }, { reps: 6, weight: 202 }, { reps: 6, weight: 202 } ] },
      { name: "Leg Extensions",      sets: [ { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 }, { reps: 12, weight: 111 } ] },
      { name: "Outer Thigh",         sets: [ { reps: 8, weight: 79 }, { reps: 8, weight: 79 }, { reps: 8, weight: 79 }, { reps: 8, weight: 79 } ] },
      { name: "Inner Thigh",         sets: [ { reps: 10, weight: 75 }, { reps: 10, weight: 75 }, { reps: 10, weight: 75 } ] },
      { name: "Leg Press",           sets: [ { reps: 8, weight: 132 }, { reps: 8, weight: 132 }, { reps: 8, weight: 132 }, { reps: 8, weight: 132 } ] },
    ],
  },

  // 9 Jul — Morning run along the Thames (Nike Run Club, ~159 kcal per app)
  {
    datetime: "2026-07-09T06:45", note: "Morning run — Thames path, positive split, 22°C, ~159 kcal (Nike Run Club)",
    exercises: [
      { name: "Outdoor Run", distanceKm: 2.01, durationMin: 11.6, cadence: 162 },
    ],
  },

  // 6 Jul — Push + arms at a travel gym (machines comparable to home per user;
  // logged as regular lifts, SNAPSHOT PRs updated: chest press & incline press PRs)
  {
    datetime: "2026-07-06T17:00", note: "Push + arms (travel gym)",
    exercises: [
      { name: "Chest Press Machine",       sets: [ { reps: 6, weight: 73 }, { reps: 6, weight: 73 }, { reps: 6, weight: 73 }, { reps: 6, weight: 73 } ] },
      { name: "Incline Bench Press",        sets: [ { reps: 6, weight: 73 }, { reps: 6, weight: 73 }, { reps: 6, weight: 73 }, { reps: 6, weight: 73 } ] },
      { name: "Converging Shoulder Press",  sets: [ { reps: 6, weight: 82 }, { reps: 6, weight: 82 }, { reps: 6, weight: 82 }, { reps: 6, weight: 82 } ] },
      { name: "Incline Hammer Curl",        sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "Incline DB Curl",            sets: [ { reps: 6, weight: 16 }, { reps: 6, weight: 16 }, { reps: 6, weight: 16 }, { reps: 6, weight: 16 } ] },
    ],
  },

  // 5 Jul — Full-day walking, London (Samsung Health: 17,133 steps / 13.35 km)
  {
    datetime: "2026-07-05T12:00", timeUnknown: true, note: "Full-day walking — London",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 13.35, durationMin: 174, rpe: 3 },
    ],
  },

  // 4 Jul — Long city walk, London (full-day event; steps via Samsung Health)
  {
    datetime: "2026-07-04T12:00", timeUnknown: true, note: "Long city walk — London (full-day)",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 10.43, durationMin: 130, rpe: 3 },
    ],
  },

  // 3 Jul — Full-day city walking on a travel/red-eye day (~16K steps)
  {
    datetime: "2026-07-03T12:00", timeUnknown: true, note: "Full-day city walking (travel day)",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 11.5, durationMin: 150, rpe: 3 },
    ],
  },

  // 30 Jun — Shoulders + Chest, light / high-rep (15:00)
  {
    datetime: "2026-06-30T15:00", note: "Shoulders + Chest (light/high-rep)",
    exercises: [
      { name: "Dumbbell Shoulder Press", sets: [ { reps: 12, weight: 28 }, { reps: 12, weight: 28 }, { reps: 12, weight: 28 }, { reps: 12, weight: 28 } ] },
      { name: "Seated Lateral Raises",   sets: [ { reps: 7, weight: 28 }, { reps: 7, weight: 28 }, { reps: 7, weight: 28 }, { reps: 7, weight: 28 } ] },
      { name: "Front Raises",            sets: [ { reps: 10, weight: 16 }, { reps: 10, weight: 16 }, { reps: 10, weight: 16 } ] },
      { name: "Incline Pec Fly",         sets: [ { reps: 12, weight: 28 }, { reps: 12, weight: 28 }, { reps: 12, weight: 28 }, { reps: 12, weight: 28 } ] },
      { name: "Dumbbell Bench Press",    sets: [ { reps: 15, weight: 28 }, { reps: 15, weight: 28 }, { reps: 15, weight: 28 }, { reps: 15, weight: 28 } ] },
    ],
  },

  // 27 Jun — Back / pull session (18:10)
  {
    datetime: "2026-06-27T18:10", note: "Back (pull)",
    exercises: [
      { name: "Diverging Seated Row",   sets: [ { reps: 6, weight: 109 }, { reps: 6, weight: 109 }, { reps: 6, weight: 109 }, { reps: 6, weight: 109 } ] },
      { name: "Low Row",                sets: [ { reps: 6, weight: 79 }, { reps: 6, weight: 79 }, { reps: 6, weight: 79 }, { reps: 6, weight: 79 } ] },
      { name: "Reverse Incline DB Row", sets: [ { reps: 9, weight: 52 }, { reps: 9, weight: 52 }, { reps: 9, weight: 52 }, { reps: 9, weight: 52 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 }, { reps: 10, weight: 18 } ] },
      { name: "Dead Hang",              sets: [ { seconds: 30 } ] },
    ],
  },

  // 27 Jun — Beach walk, alternating sand (08:15). 60 min; soft sand raises
  // effort -> rpe 6. Distance ~4.3 km estimated (no GPS).
  {
    datetime: "2026-06-27T08:15", note: "Beach walk — alternating sand",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 4.3, durationMin: 60, rpe: 6 },
    ],
  },

  // 26 Jun — Flat road/sidewalk walk (clock-time approximate). 50 min, ~4.5 km,
  // easy effort -> rpe 3.
  {
    datetime: "2026-06-26T17:00", note: "Flat walk (road/sidewalk)",
    exercises: [
      { name: "Outdoor Walk", distanceKm: 4.5, durationMin: 50, rpe: 3 },
    ],
  },

  // 23 Jun — Chest / Triceps / Shoulders / Back / Biceps, dumbbell session (20:50)
  {
    datetime: "2026-06-23T20:50", note: "Upper body (DB)",
    exercises: [
      { name: "Dumbbell Pec Fly",              sets: [ { reps: 7, weight: 36 }, { reps: 7, weight: 36 }, { reps: 7, weight: 36 }, { reps: 7, weight: 36 } ] },
      { name: "Flat DB Triceps Extension",     sets: [ { reps: 4, weight: 36 }, { reps: 4, weight: 36 }, { reps: 4, weight: 36 }, { reps: 4, weight: 36 } ] },
      { name: "Dumbbell Pullover",             sets: [ { reps: 9, weight: 18 }, { reps: 9, weight: 18 }, { reps: 9, weight: 18 }, { reps: 9, weight: 18 } ] },
      { name: "Overhead DB Triceps Extension", sets: [ { reps: 12, weight: 18 }, { reps: 12, weight: 18 }, { reps: 12, weight: 18 }, { reps: 12, weight: 18 } ] },
      { name: "Dumbbell Shoulder Press",       sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
      { name: "Incline Hammer Curl",           sets: [ { reps: 4, weight: 20 }, { reps: 4, weight: 20 }, { reps: 4, weight: 20 }, { reps: 4, weight: 20 } ] },
      { name: "Incline DB Curl",               sets: [ { reps: 4, weight: 20 }, { reps: 4, weight: 20 }, { reps: 4, weight: 20 }, { reps: 4, weight: 20 } ] },
    ],
  },

  // 22 Jun — Incline treadmill walk (14:45): 40 min, 5–5.5 kph @ 4–8% incline,
  // ~300 kcal (treadmill estimate). Moderate effort -> rpe 5.
  {
    datetime: "2026-06-22T14:45", note: "Incline treadmill walk (4–8%, ~300 kcal)",
    exercises: [
      { name: "Incline Walk", distanceKm: 3.5, durationMin: 40, rpe: 5 },
    ],
  },

  // 20 Jun — 3 km guided run, Or Akiva (08:10). No HR strap; avgHr ESTIMATED at
  // 150 bpm from his own ~6.5 min/km history (145–148), +drift over 20 min
  // continuous, negative splits (6'45→6'08), 24°C, at 81.4 kg. ≈79% HRmax (Z3).
  {
    datetime: "2026-06-20T08:10", note: "3 km guided run — Or Akiva (HR estimated)",
    exercises: [
      { name: "Outdoor Run", distanceKm: 3.06, durationMin: 20.08, avgHr: 150, cadence: 158, elevationGainM: 15 },
    ],
  },

  // 19 Jun — Chest + Arms, dumbbell session (16:30)
  {
    datetime: "2026-06-19T16:30", note: "Chest + Arms (DB)",
    exercises: [
      { name: "Dumbbell Bench Press",         sets: [ { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 } ] },
      { name: "Incline Dumbbell Bench Press", sets: [ { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 } ] },
      { name: "Incline Pec Fly",              sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
      { name: "Incline Hammer Curl",          sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Incline DB Curl",              sets: [ { reps: 5, weight: 18 }, { reps: 5, weight: 18 }, { reps: 5, weight: 18 }, { reps: 5, weight: 18 } ] },
      { name: "Flat DB Triceps Extension",    sets: [ { reps: 6, weight: 32 }, { reps: 6, weight: 32 }, { reps: 6, weight: 32 }, { reps: 6, weight: 32 } ] },
      { name: "Overhead DB Triceps Extension", sets: [ { reps: 12, weight: 16 }, { reps: 12, weight: 16 }, { reps: 12, weight: 16 }, { reps: 12, weight: 16 } ] },
    ],
  },

  // 16 Jun — Back + Shoulders (13:30)
  {
    datetime: "2026-06-16T13:30", note: "Back + Shoulders",
    exercises: [
      { name: "Reverse Incline DB Row", sets: [ { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 } ] },
      { name: "Dumbbell Pullover",      sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Dumbbell Shoulder Press", sets: [ { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 }, { reps: 8, weight: 36 } ] },
      { name: "Front Raises",           sets: [ { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 }, { reps: 8, weight: 18 } ] },
      { name: "Shoulder Shrugs",        sets: [ { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 }, { reps: 10, weight: 48 } ] },
      { name: "Farmer's Hold",          sets: [ { seconds: 30, weight: 48 }, { seconds: 30, weight: 48 }, { seconds: 30, weight: 48 }, { seconds: 30, weight: 48 } ] },
    ],
  },

  // 14 Jun — Legs/Glutes at home (ended 23:28)
  {
    datetime: "2026-06-14T23:28", note: "Legs / Glutes (home)",
    exercises: [
      { name: "Dumbbell Sumo Squat", sets: [ { reps: 12, weight: 24 }, { reps: 12, weight: 24 }, { reps: 12, weight: 24 }, { reps: 12, weight: 24 } ] },
      { name: "Dumbbell Calf Raise",  sets: [ { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 }, { reps: 12, weight: 48 } ] },
      { name: "Dumbbell RDL",          sets: [ { reps: 10, weight: 24 }, { reps: 10, weight: 24 }, { reps: 10, weight: 24 }, { reps: 10, weight: 24 } ] },
      { name: "Hip Thrust",            sets: [ { reps: 12, weight: 24 }, { reps: 12, weight: 24 }, { reps: 12, weight: 24 } ] },
    ],
  },

  // TODAY — Chest + Biceps (10:15–11:15), finished with an easy treadmill walk
  {
    datetime: "2026-06-13T10:15", note: "Chest + Biceps + treadmill walk",
    exercises: [
      { name: "Bench Press",         sets: [ { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 } ] },
      { name: "Incline Bench Press", sets: [ { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 } ] },
      { name: "Decline Bench Press", sets: [ { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 }, { reps: 5, weight: 72.5 } ] },
      { name: "Incline Pec Fly",     sets: [ { reps: 8, weight: 32 }, { reps: 8, weight: 32 }, { reps: 8, weight: 32 }, { reps: 8, weight: 32 } ] },
      { name: "Incline Hammer Curl", sets: [ { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 }, { reps: 8, weight: 16 } ] },
      { name: "Incline DB Curl",     sets: [ { reps: 6, weight: 16 }, { reps: 6, weight: 16 }, { reps: 6, weight: 16 }, { reps: 6, weight: 16 } ] },
      // ~15 min treadmill, small incline, 15:00/km pace (≈1.0 km), easy effort
      { name: "Incline Walk",        durationMin: 15, distanceKm: 1.0, rpe: 3 },
    ],
  },

  // Cardio log (dates are day.month 2026; clock-times are placeholders — timeUnknown
  // excludes these from the time-of-day / typical-time stat, dates still count elsewhere)
  { datetime: "2026-05-08T18:00", timeUnknown: true, exercises: [ { name: "Outdoor Run",        distanceKm: 2.00, durationMin: 13.2, avgHr: 148 } ] },
  { datetime: "2026-05-01T19:00", timeUnknown: true, exercises: [ { name: "Stationary Bike",    durationMin: 70, rpe: 5 } ] },
  { datetime: "2026-04-21T18:00", timeUnknown: true, exercises: [ { name: "Outdoor Run",        distanceKm: 2.50, durationMin: 16.4, avgHr: 145 } ] },
  { datetime: "2026-04-05T08:00", timeUnknown: true, exercises: [ { name: "Incline Walk",       distanceKm: 2.98, durationMin: 35.1, avgHr: 117 } ] },
  { datetime: "2026-04-02T08:00", timeUnknown: true, exercises: [ { name: "Incline Walk",       distanceKm: 3.84, durationMin: 42.0, avgHr: 115 } ] },
  { datetime: "2026-03-30T08:00", timeUnknown: true, exercises: [ { name: "Incline Walk",       distanceKm: 3.38, durationMin: 39.4, rpe: 4 } ] },
  { datetime: "2026-03-23T18:00", timeUnknown: true, exercises: [ { name: "Outdoor Run",        distanceKm: 2.00, durationMin: 12.5, avgHr: 147 } ] },
  { datetime: "2026-03-16T18:00", timeUnknown: true, exercises: [ { name: "Outdoor Run",        distanceKm: 2.50, durationMin: 16.1, avgHr: 147 } ] },
  { datetime: "2026-03-11T18:00", timeUnknown: true, exercises: [ { name: "Outdoor Run",        distanceKm: 2.51, durationMin: 14.7, avgHr: 154 } ] },
  { datetime: "2026-03-02T18:00", timeUnknown: true, exercises: [ { name: "Rehabilitation Run", distanceKm: 3.00, durationMin: 22.1, avgHr: 145 } ] },
  { datetime: "2026-02-27T09:00", timeUnknown: true, exercises: [ { name: "Long Run",           distanceKm: 10.00, durationMin: 66.25, avgHr: 156 } ] },
];

/* Expose for the engine. */
if (typeof window !== "undefined") {
  window.GYM_DATA = { ATHLETE, MUSCLES, SECTION_ORDER, EXERCISE_LIBRARY, PROGRAM, RUN_PLAN, SORENESS, SNAPSHOT, WORKOUTS, BODYWEIGHT, SLEEP };
}
