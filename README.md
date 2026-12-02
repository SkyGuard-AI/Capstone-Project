# SkyGuard AI (SIH26073)

**Self-Aware, Self-Healing Anomaly Detection for Automatic Weather Stations (AWS)**  
*Ministry of Earth Sciences — Professional Capstone & Smart India Hackathon Project*

SkyGuard AI ingests real-time Temperature, Pressure, and Humidity streams from Automatic Weather Stations across India, separates **genuine meteorological events** (heatwaves, storm fronts) from **sensor/telemetry faults** (spikes, flatlines, drift, dropouts, physics violations), explains every decision with SHAP-style leave-one-out attribution + **Google Gemini Free API** diagnostics, predicts sensor failure with Theil-Sen drift & CUSUM, and heals corrupted readings with elevation-adjusted virtual sensor values.

---

## Project Architecture

```text
Capstone-Project/
├── client/                     # React 18 + Vite + Tailwind + Three.js 3D Mission Control
│   ├── src/
│   │   ├── components/         # GlobeScene, LandingHero, CommandCenter, StationDetailDrawer,
│   │   │                       # MaintenanceBoard, AnomalyLab, ReplayView, PricingView, GeminiCopilot
│   │   ├── stores/             # Zustand state (authStore, skyguardStore + SSE client)
│   │   └── lib/                # API fetch wrapper + optional Supabase client
├── server/                     # Node.js + Express Backend & Pure-JS AI Engine
│   ├── src/
│   │   ├── engine/             # AI-1..AI-4 pure JS algorithms (ensemble, physics, isolationForest,
│   │   │                       # consensus, imputer, health, explain, feedback, pipeline)
│   │   ├── services/           # Gemini Free API Co-Pilot, Open-Meteo adapter, SSE broker
│   │   ├── sim/                # Seasonal weather generator, fault injector, 100-case benchmark
│   │   ├── db/                 # Unified Store (Supabase Postgres + instant Local Seeded Engine)
│   │   ├── middleware/         # JWT verification (auth.js) + subscription tier gating (plan.js)
│   │   ├── routes/             # REST + SSE endpoints
│   │   ├── jobs/               # node-cron Open-Meteo sync, simulator tick, AI-3 health job
│   │   └── seed/               # 30 Indian AWS stations + Haversine 5-nearest neighbors
│   └── tests/                  # Deterministic Node unit tests for AI-1..AI-4
├── supabase/schema.sql         # Full Postgres DDL + Indexes + Row-Level Security (RLS)
├── edge/esp32_skyguard.ino     # ESP32 + BME280 stretch edge sketch with adaptive sampling
├── docs/                       # Use-case specification & energy-efficiency notes
└── scripts/dev.js              # Concurrent dev launcher for backend + frontend
```

---

## Core AI Capabilities

1. **AI-1 Physics-Informed Ensemble Detector** (`server/src/engine/ensemble.js`)
   - **Normal Pattern**: Station × hour × month median + MAD z-score.
   - **Fault Signatures**: Physical rate-of-change spikes, flatline/frozen variance, slow drift, comms dropout.
   - **Physics Consistency**: Magnus dew-point rule ($T_d \le T$), humidity plausibility, 3-hour barometric tendency limits.
   - **Isolation Forest** (`server/src/engine/isolationForest.js`): Pure JS 48-tree forest on `[temperature, pressure, humidity]`.
2. **AI-2 Spatial-Temporal Consensus Judge** (`server/src/engine/consensus.js`)
   - Haversine 5 nearest neighbors weighted by $1/d^2$ with **6.5 °C/km elevation lapse-rate** & barometric altitude reduction.
   - Distinguishes regional **Real Weather Events** (e.g., 5-station heatwave → no fault alarm) from isolated **Sensor Faults** (e.g., 55 °C spike on Ludhiana → fault + healed value).
3. **AI-3 Sensor Health & Predictive Maintenance** (`server/src/engine/health.js`)
   - **Theil-Sen median pairwise slope** (immune to spikes) + two-sided **CUSUM** → `health_score` (0–100) and `days_to_maintenance` with uncertainty band.
4. **AI-4 Self-Healing, SHAP Explainability & Online Feedback** (`explain.js`, `imputer.js`, `feedback.js`)
   - Leave-one-out SHAP attribution + plain-English diagnostic sentences.
   - Operator `Confirm` / `False Alarm` feedback dynamically adapts per-station detector weights (`×1.05` / `×0.90`).
5. **Gemini Free API Meteorological Co-Pilot** (`server/src/services/geminiService.js`)
   - Connects to `gemini-2.5-flash` (free tier via Google AI Studio) for natural-language root-cause diagnostics, shift handover briefings, and live station Q&A (with deterministic local fallback if `GEMINI_API_KEY` is blank).

---

## Quick Start (Run Backend & Frontend)

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure Gemini Free API (Recommended)
1. Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Open `server/.env` and set:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```
*(Optional)* To connect your own Supabase Postgres & Google OAuth project, run `supabase/schema.sql` in the Supabase SQL Editor and add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_JWT_SECRET` in `server/.env` plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `client/.env`. Without Supabase keys, SkyGuard automatically runs in full **Local Seeded Mode** with 30 Indian AWS stations and demo tiers.

### 3. Start Both Backend & Frontend Together
```bash
npm run dev
```
- **Frontend (Vite + React 3D Globe):** `http://localhost:5173`
- **Backend (Express API + SSE + AI Engine):** `http://localhost:4000`

Or run them in two separate terminals:
```bash
# Terminal 1 — Backend
npm run dev:server

# Terminal 2 — Frontend
npm run dev:client
```

### 4. Run AI Engine Unit Tests
```bash
npm test
```

---

## Key API Endpoints & Example Usage

| Method & Path | Purpose | Access |
|---|---|---|
| `GET /health` | Server health, network stats & Gemini status | Public |
| `GET /api/stations` | All 30 AWS stations + latest readings | Free+ |
| `GET /api/stations/:id/readings` | Time-series readings (healed values on Pro) | Free+ |
| `POST /api/stations` | Add any city via Open-Meteo Geocoding + Haversine | Free+ |
| `POST /api/ingest` | Ingest reading (`simulator`, `open-meteo`, `esp32`) | Key / Auth |
| `GET /api/anomalies` | Detected anomalies + SHAP explanations | Free+ |
| `PATCH /api/anomalies/:id/feedback` | Confirm or mark False Alarm (adapts weights) | Free+ |
| `GET /api/stream` | Server-Sent Events (SSE) live push stream | Free+ |
| `GET /api/health` | AI-3 Predictive Maintenance queue | Pro |
| `POST /api/lab/inject` | Inject `spike`, `heatwave`, `frozen`, `drift`, `dropout` | Pro |
| `POST /api/lab/benchmark` | Run 100-case Precision / Recall / F1 evaluation | Pro |
| `GET /api/export.csv` | Download raw + self-healed telemetry CSV | Pro |
| `POST /api/ai/chat` | Ask Gemini AI Co-Pilot grounded in live telemetry | Free+ |

### Example `POST /api/ingest` (Simulate ESP32 Spike)
```bash
curl -X POST http://localhost:4000/api/ingest \
  -H "Content-Type: application/json" \
  -H "x-ingest-key: skyguard-edge-dev-key" \
  -d '{
    "station_id": "aws-ludhiana",
    "temperature_c": 55.0,
    "pressure_hpa": 1003.0,
    "humidity_pct": 98.0,
    "source": "esp32"
  }'
```

---

## Attribution
Weather data by [Open-Meteo.com](https://open-meteo.com/) (non-commercial Forecast, Archive & Geocoding APIs).
