# SkyGuard AI — Use Cases, Evaluation Alignment & Energy Efficiency Note

## 1. Core Use Cases

### Use Case 1: Sensor Spike vs. Regional Heatwave Separation (AI-1 + AI-2)
- **Scenario A (Heatwave):** Summer temperatures rise by +9.5 °C across Ludhiana, Jalandhar, Patiala, Chandigarh, Ambala, and Amritsar simultaneously.  
  **SkyGuard Decision:** AI-2 Spatial-Temporal Consensus observes majority neighbor agreement after 6.5 °C/km elevation lapse-rate normalization → classifies as `real_event` (Amber badge). **Zero false sensor fault alarms are raised.**
- **Scenario B (Thermistor Fault):** Ludhiana reports `55 °C`, `98% RH`, `1003 hPa` while all 5 Punjab neighbors read ~`21 °C`.  
  **SkyGuard Decision:** AI-1 Ensemble flags MAD z-score (>9 spreads), physical rate-of-change spike, Magnus dew-point violation, and Isolation Forest outlier. AI-2 confirms isolated divergence → raises `critical` `sensor_fault`, computes a self-healed virtual sensor value (~`21 °C`), and triggers a 3D red shockwave on the globe.

### Use Case 2: Gradual Calibration Drift & Predictive Maintenance (AI-3)
- **Scenario:** Patiala AWS temperature probe drifts at `+0.086 °C/day` over 14 days (with occasional noisy spikes).
- **SkyGuard Decision:** Theil-Sen median pairwise slope ignores transient spikes and isolates the true drift rate. Combined with two-sided CUSUM, SkyGuard outputs a health score (`~31/100`) and projects `~6–7 days` until the ±2.0 °C calibration limit is breached.

### Use Case 3: Self-Aware Operator Feedback Loop (AI-4)
- **Scenario:** An operator marks a borderline alert on a coastal station as `false_alarm`.
- **SkyGuard Decision:** Online weight learning scales the voting detectors' weights by `×0.90`, renormalizes weights to `1.0`, and relaxes the station threshold by `+0.02`, reducing future false alarms automatically.

### Use Case 4: Gemini Free API Meteorological Co-Pilot
- **Scenario:** A shift engineer wants an immediate field-maintenance checklist for a flagged anomaly or a morning handover briefing.
- **SkyGuard Decision:** `POST /api/ai/analyze-anomaly/:id` and `GET /api/ai/briefing` pass the live consensus context, SHAP attribution, and sensor health scores to Google Gemini (`gemini-2.5-flash`) to produce grounded operational guidance.

---

## 2. Energy Efficiency & Adaptive Sampling Note (Edge + Cloud)
Automatic Weather Stations frequently operate on solar + battery power in remote terrains (e.g., Leh at 3,500 m or Shimla Ridge). SkyGuard minimizes energy draw at both edge and backend layers:
1. **Edge Adaptive Sampling (`edge/esp32_skyguard.ino`):** The ESP32 node runs a lightweight EWMA z-score + rate-of-change check locally. During stable conditions, the node sleeps for **60 seconds** between transmissions; only when an edge anomaly is suspected does it switch to a **5-second burst verification** cadence, cutting radio TX power by >85%.
2. **Batched Multi-Location Forecast Fetching:** The Express backend queries Open-Meteo for all 30+ coordinates in a **single HTTP call every 15 minutes** and caches values in memory, eliminating per-station polling overhead.
3. **Stateless Sub-5ms Scoring:** Pure-JS vectorized scoring requires no heavy Python/GPU worker container.
