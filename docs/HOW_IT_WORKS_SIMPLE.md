# SkyGuard AI — Explained in Plain, Simple Language

Welcome! If you're feeling overwhelmed by all the AI terms, 3D maps, and backend files, this guide breaks down **what problem we are solving**, **how every single feature works in real life**, and **how all the pieces connect together**.

---

## 1. What Is the Root Problem Statement? (SIH26073)

The **Ministry of Earth Sciences (IMD)** operates hundreds of **Automatic Weather Stations (AWS)** across India. Each station sits outdoors in heat, rain, dust, and lightning, measuring three things continuously:
1. **Temperature** (°C)
2. **Air Pressure** (hPa)
3. **Humidity** (%)

### Why do weather stations cause headaches?
Sensors break or glitch in the field — wiring gets loose, dust blocks vents, batteries drop, or moisture shorts a circuit. When that happens, a station sends **garbage data**:
- A sudden **55 °C spike** when it's actually 21 °C.
- A **frozen sensor** repeating `24.3 °C` for 6 hours straight because its chip hung.
- A **slow drift** (+0.1 °C extra every day) as a thermometer ages.
- A **gap/dropout** when mobile network fails.

### The hardest part: Real Weather vs. Broken Sensor!
Suppose **Ludhiana** suddenly jumps from `21 °C` to `33 °C`.
- A naive rule like *"Alert if temperature jumps by 10 °C"* fails here! Why?
  - If **only Ludhiana** jumped while Jalandhar, Patiala, and Chandigarh are still at 21 °C → **Ludhiana's sensor is broken**.
  - If **Ludhiana AND all 5 nearby cities** jumped together → **It's a real heatwave!** Raising a "sensor fault" alarm would be wrong.

**Our Root Goal:** Build a system that watches all stations live, **tells a real weather event apart from a broken sensor**, **explains why in plain English**, **predicts which sensor is about to fail next week**, **replaces bad numbers with trustworthy healed numbers**, and **learns from human feedback**.

---

## 2. How SkyGuard Solves It: The 5-Step Journey of One Reading

Every few seconds, when a reading arrives at the backend (`POST /api/ingest`), it passes through 5 super-fast steps (under 5 milliseconds):

```text
Reading arrives (e.g., Ludhiana: 55°C, 98% humidity, 1003 hPa)
   │
   ▼
[Step 1] AI-1: Four "Detectives" inspect the reading
   │  ("Is this reading weird compared to normal?")
   ▼
[Step 2] AI-2: Ask the 5 nearest neighbor cities
   │  ("Do nearby cities see the same jump, or only this station?")
   ▼
[Step 3] AI-4: Explain + Heal
   │  ("Write a plain-English reason + compute the true expected value")
   ▼
[Step 4] Save to Database + Quarantine
   │  ("Save raw AND healed values; never let bad data poison future baselines")
   ▼
[Step 5] Push Live to 3D Globe (SSE)
      ("Flash red shockwave ring on India map + update charts instantly")
```

---

## 3. The 4 Core AI Features (Zero Jargon!)

### AI-1: The 4-Detective Ensemble (`server/src/engine/ensemble.js`)
Instead of relying on one formula, 4 independent detectives vote on every reading:

1. **Detective 1 — Normal Pattern (`normalPattern`)**
   - Knows what is normal for **this exact city, at this exact hour, in this month** (e.g., Ludhiana at 3 PM in December is normally `21 °C ± 2 °C`).
   - Uses **MAD (Median Absolute Deviation)** so one crazy spike in the past doesn't ruin the "normal" average.
   - *55 °C is 17 spreads away from 21 °C → Votes YES (0.99)!*

2. **Detective 2 — Fault Shape (`faultShape`)**
   - Looks at the **shape** of the data over the last few minutes:
     - **Spike:** Did temperature jump >10 °C in a few minutes? (Real weather doesn't teleport.)
     - **Frozen/Flatline:** Did the sensor send the *exact same* number 10 times in a row?
     - **Drift:** Is it creeping steadily in one direction?
     - **Dropout:** Are numbers missing?

3. **Detective 3 — Physics Laws (`physics.js`)**
   - Enforces real science that sensors cannot break:
     - **Dew point cannot be hotter than air temperature.**
     - **55 °C + 98% humidity** is physically impossible on Earth (humans couldn't even survive that wet-bulb temperature!).
     - Air pressure cannot jump 15 hPa in 10 minutes without a hurricane.

4. **Detective 4 — Isolation Forest (`isolationForest.js`)**
   - Catches sneaky combinations where temperature, pressure, and humidity *individually* look okay, but **together** they never happen in real life (written in ~90 lines of pure JavaScript).

All 4 scores are combined using weighted voting into one **Confidence Score (0% to 100%)** and **Severity (`low` / `medium` / `high` / `critical`)**.

---

### AI-2: Neighbor Consensus Judge (`server/src/engine/consensus.js`)
This is the **hero feature** that solves *"real weather or broken sensor?"*

- Before the app starts, we use the **Haversine formula** (curved distance across Earth) to find each city's **5 nearest neighbors** within ~250 km.
  - Example for **Ludhiana**: Jalandhar (55 km), Patiala (75 km), Chandigarh (100 km), Ambala (125 km), Amritsar (135 km).
- Closer cities get more voting power ($1 / \text{distance}^2$), so Jalandhar matters ~6× more than Amritsar.
- **Height adjustment:** Higher cities are cooler by **6.5 °C per km** of elevation (Shimla at 2,206m is naturally much cooler than Chandigarh!). We adjust neighbors to Ludhiana's elevation before comparing.
- **The Verdict:**
  - If Ludhiana reads `55 °C` while all 5 neighbors (adjusted for elevation) read `~21 °C` → **`sensor_fault`**!
  - If Ludhiana reads `31 °C` AND all 5 neighbors also rose by `+10 °C` → **`real_event` (Heatwave)**! No false fault alarm is triggered.

---

### AI-3: Sensor Health & Predictive Maintenance (`server/src/engine/health.js`)
Even before a sensor completely fails, cheap components slowly **drift** out of calibration.

- Every 5 minutes, SkyGuard compares each station against what its neighbors expected over the last 14 days.
- It uses **Theil-Sen slope** (takes the *median* slope across pairs of days, so one noisy thunderstorm day doesn't trick it) + **CUSUM** (detects sudden small shifts).
- Example: **Patiala AWS** starts `+0.2 °C` off and reaches `+1.4 °C` off after 14 days (`+0.086 °C/day`). Since `±2.0 °C` means calibration failure, there is `0.6 °C` margin left → **Health: 31/100, Maintenance needed in ~6 days!**
- Operators see this on the **Maintenance Board** *before* the station ruins forecast data.

---

### AI-4: Self-Healing, Explainability & Learning (`imputer.js`, `explain.js`, `feedback.js`)
1. **Self-Healing (Virtual Sensor):** When Ludhiana breaks (`55 °C`), we don't delete the row or leave a hole. We store the raw `55 °C` AND save the neighbor-calculated **`21.0 °C` as the healed value**, and exclude `55 °C` from future baseline learning (**Auto-Quarantine**).
2. **SHAP-Style Explainability:** Why did the AI blame Temperature instead of Pressure? We turn off one variable at a time and see how much confidence drops:
   - Full confidence: `92%`
   - Without Temperature: drops to `35%` → Temperature caused most of the alert!
   - Rendered as clear horizontal bars + a plain sentence: *"Temperature 55.0°C is 17.0 MAD spreads from seasonal norm; 5 of 5 neighbors read ~21.0°C."*
3. **Self-Aware Learning (Feedback Buttons):** When an operator clicks **Mark False Alarm**, any detective that voted "fault" has its weight multiplied by `0.90` for that station, and the station's threshold relaxes slightly. Over time, **false alarms automatically drop**!

---

## 4. What Does the Gemini Free API Do? (`geminiService.js`)

Notice that **detection itself does NOT wait on an LLM** — our pure-JS engine scores readings in `<5 ms` and works even offline.

**Google Gemini (`gemini-2.5-flash`)** acts as your **Meteorological AI Co-Pilot** sitting *on top* of the engine:
1. **Field Technician Diagnostics** (inside Station Detail): Reads the math numbers (SHAP bars, physics violations, health score) and writes a clear 3-step hardware checklist (e.g., *"Check thermistor wiring for EMI transients or moisture lockup"*).
2. **Interactive "Ask AI" Chat Drawer**: Lets you ask natural questions like *"Which stations need maintenance this week?"* or *"Why did Ludhiana trigger an alert?"*, answered using live telemetry from the 30 stations.
3. **One-Click Shift Handover Briefing**: Summarizes the entire network into a crisp bullet-point report for the next shift engineer.

---

## 5. Every Screen in the Frontend Explained

| Screen / Component | What You See & Why It Exists |
|---|---|
| **Landing Hero** (`LandingHero.jsx`) | Full-screen rotating 3D Earth with glowing India border and 30 twinkling station dots. Gives a strong first impression and lets users Sign In with Google or jump straight into the live demo. |
| **Command Center** (`CommandCenter.jsx`) | The main "Mission Control" screen. Shows KPI counters, an interactive **3D India Globe** (cyan = normal, amber = real event, red shockwave = fault, green = healed), a clickable station directory, quick demo buttons, and a real-time **Live Intelligence Feed** powered by Server-Sent Events (SSE). |
| **Station Detail Drawer** (`StationDetailDrawer.jsx`) | Slides open when you click any station. Shows live Recharts graphs (**Raw red line vs. Healed green dashed line**), SHAP explainability bars, sensor health rings, neighbor readings, **Confirm / False Alarm** learning buttons, and the **Gemini AI Diagnostic** button. |
| **Maintenance Board** (`MaintenanceBoard.jsx`) | *(Pro)* Table ranking all 90 sensor channels (30 stations × 3 sensors) by Health Score (0–100), drift rate/day, and projected days to recalibration. |
| **Anomaly Lab** (`AnomalyLab.jsx`) | *(Pro)* Demo & Judge Evaluation Console! Lets you inject a `55°C Spike`, `5-Station Heatwave`, `Frozen Flatline`, `Drift`, or `Dropout` live and watch the 3D globe react. Also includes the **100-Case Accuracy Benchmark** that tests 100 scenarios and prints Precision, Recall, F1-Score, and Latency. |
| **Time-Travel Replay** (`ReplayView.jsx`) | *(Pro)* A timeline slider that lets you scrub backward through recent hours and replay how all 30 stations behaved. |
| **Pricing & Billing** (`PricingView.jsx`) | Shows **Free** vs **Pro** vs **Network** tiers and lets you test the upgrade flow (Razorpay Test Mode + `<ProGate>` blur lock). |
| **Add City Modal** (`AddStationModal.jsx`) | Type any city (e.g., `Varanasi` or `Surat`), and SkyGuard fetches its exact coordinates and elevation from Open-Meteo and wires it into the neighbor graph automatically. |

---

## 6. How Data Enters the System (3 Sources, 1 Pipeline)

All three data sources feed into the exact same `ingestSingleReading()` function:
1. **Open-Meteo Live Weather API** (free, no key): Fetches real current weather for all 30 Indian cities in **1 batched call every 15 minutes** and caches it in memory.
2. **Live Simulator + Fault Injector**: Adds realistic tiny sensor noise every ~3.5 seconds between Open-Meteo updates so the dashboard feels alive, and injects controlled faults on demand.
3. **ESP32 Edge Hardware** (`edge/esp32_skyguard.ino`): Optional stretch hardware sketch showing how a real microcontroller with a BME280 sensor can POST readings to `POST /api/ingest` and save battery by sleeping 60s when stable vs 5s when an anomaly starts.

---

## 7. Quick Answers for Your Capstone Viva / Judges

- **Q: "Are you just calling ChatGPT/Gemini to detect anomalies?"**  
  **A:** *No!* All 4 detection algorithms (MAD seasonal baseline, fault signatures + physics rules, Isolation Forest, Spatial-Temporal IDW consensus, and Theil-Sen drift) are written in pure JavaScript and run in under 5 ms with zero LLM cost. Gemini is used strictly for natural-language co-pilot briefings and technician diagnostics on top of our deterministic math.

- **Q: "Are these real physical weather stations?"**  
  **A:** Our 30 stations are positioned at real Indian coordinates and elevations and pull real live weather models from **Open-Meteo.com**, wrapped behind a single adapter. Because everything routes through `POST /api/ingest`, a real IMD or ESP32 hardware feed plugs in with zero changes to the AI engine.

- **Q: "Why Free vs. Pro tiers?"**  
  **A:** It demonstrates production-ready SaaS architecture (JWT auth, Postgres Row-Level Security, Express `requirePlan('pro')` middleware, Razorpay Test Mode billing, and React `<ProGate>` UI locks).
