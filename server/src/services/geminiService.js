import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

let aiClient = null;

function getClient() {
  if (!env.hasGemini) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return aiClient;
}

const SYSTEM_INSTRUCTION = `You are SkyGuard AI Co-Pilot, an expert meteorological telemetry & sensor diagnostics assistant for Automatic Weather Stations (AWS) across India (SIH26073, Ministry of Earth Sciences).
You work alongside SkyGuard's deterministic JS AI engine:
- AI-1 Physics-Informed Ensemble (MAD z-score, Fault-shape spike/flatline/drift/comms, Magnus dew-point physics, Isolation Forest)
- AI-2 Spatial-Temporal Consensus (Haversine 5 nearest neighbors, 1/d^2 IDW, 6.5 C/km elevation lapse rate) to distinguish real weather events from sensor faults
- AI-3 Sensor Health & Predictive Maintenance (Theil-Sen drift slope + CUSUM -> health 0-100 & days to recalibration)
- AI-4 Self-Healing & SHAP-style leave-one-out explainability + online operator feedback weights.

Keep responses concise, technical, actionable, and strictly grounded in the telemetry context provided. Never invent station readings not present in the context.`;

async function callGemini(prompt) {
  const client = getClient();
  if (!client) return null;

  const modelsToTry = [env.geminiModel, 'gemini-2.0-flash'].filter(Boolean);
  let lastErr = null;

  for (const model of modelsToTry) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.35,
          maxOutputTokens: 700
        }
      });
      const text = response?.text?.trim();
      if (text) {
        return { text, model, provider: 'gemini-free-api' };
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error('Gemini API returned an empty response');
}

export function getGeminiStatus() {
  return {
    configured: env.hasGemini,
    model: env.geminiModel,
    mode: env.hasGemini ? 'gemini-free-api' : 'local-diagnostic-fallback'
  };
}

export async function analyzeAnomalyWithGemini({ anomaly, station, health = [] }) {
  const prompt = `Analyze this AWS anomaly and provide a concise 3-part field diagnostic:
1) Root Cause Assessment
2) Meteorological vs Hardware Verification
3) Recommended Field Technician Action

Station: ${station?.name} (${station?.state}, ${station?.elevation_m}m)
Anomaly Type: ${anomaly.type} | Severity: ${anomaly.severity} | Confidence: ${(anomaly.confidence * 100).toFixed(0)}% | Root Cause Class: ${anomaly.root_cause}
Explainability Summary: ${anomaly.explanation_json?.summary || 'N/A'}
Variable Attribution: ${JSON.stringify(anomaly.explanation_json?.variable_attribution || [])}
Sensor Health Snapshot: ${JSON.stringify(health)}`;

  try {
    const res = await callGemini(prompt);
    if (res) return res;
  } catch (err) {
    // Graceful fallback below
    return {
      text: buildLocalAnomalyAnalysis(anomaly, station, health, err.message),
      model: 'local-diagnostic-fallback',
      provider: 'local-fallback',
      note: `Gemini API call failed (${err.message}); served deterministic diagnostic.`
    };
  }

  return {
    text: buildLocalAnomalyAnalysis(anomaly, station, health),
    model: 'local-diagnostic-fallback',
    provider: 'local-fallback',
    note: 'Add GEMINI_API_KEY in server/.env to enable live Gemini Free API briefings.'
  };
}

export async function chatWithSkyGuard({ message, context }) {
  const prompt = `Live Network Context:
${JSON.stringify(context, null, 2)}

Operator Question:
${message}`;

  try {
    const res = await callGemini(prompt);
    if (res) return res;
  } catch (err) {
    return {
      text: buildLocalChatFallback(message, context, err.message),
      model: 'local-diagnostic-fallback',
      provider: 'local-fallback'
    };
  }

  return {
    text: buildLocalChatFallback(message, context),
    model: 'local-diagnostic-fallback',
    provider: 'local-fallback'
  };
}

export async function generateShiftBriefing(context) {
  const prompt = `Generate a crisp Mission Control shift handover briefing (bullet points, under 180 words) covering:
- Network health & station coverage
- Active sensor faults vs verified weather events
- Priority maintenance queue (sensors with lowest days_to_maintenance)
- False-alarm adaptation status

Live Context:
${JSON.stringify(context, null, 2)}`;

  try {
    const res = await callGemini(prompt);
    if (res) return res;
  } catch (err) {
    return {
      text: buildLocalBriefingFallback(context, err.message),
      model: 'local-diagnostic-fallback',
      provider: 'local-fallback'
    };
  }

  return {
    text: buildLocalBriefingFallback(context),
    model: 'local-diagnostic-fallback',
    provider: 'local-fallback'
  };
}

function buildLocalAnomalyAnalysis(anomaly, station, health, errorNote = '') {
  const worstHealth = [...(health || [])].sort((a, b) => a.health_score - b.health_score)[0];
  const actionMap = {
    spike: 'Inspect thermistor/ADC wiring for loose contacts or EMI transients; verify surge protection.',
    frozen: 'Power-cycle the I2C/SDI-12 sensor bus and inspect for moisture lockup or firmware hang.',
    drift: 'Schedule 2-point chamber recalibration or swap radiation shield probe.',
    comms: 'Check GSM/LoRa gateway signal strength, solar battery voltage, and antenna feedline.',
    'physics-violation': 'Inspect combined temperature/hygrometer probe for condensation saturation or calibration corruption.'
  };
  return [
    `### Diagnostic Summary — ${station?.name || anomaly.station_id}`,
    `**Root Cause (${anomaly.root_cause}):** ${anomaly.explanation_json?.summary || 'Ensemble confidence exceeded threshold.'}`,
    `**Spatial Verification:** Confidence ${(anomaly.confidence * 100).toFixed(0)}% (${anomaly.severity.toUpperCase()}). ${worstHealth ? `Lowest channel health: ${worstHealth.sensor} (${worstHealth.health_score}/100, ~${worstHealth.days_to_maintenance}d to maintenance).` : ''}`,
    `**Recommended Action:** ${actionMap[anomaly.root_cause] || actionMap.calibration}`,
    errorNote
      ? `\n_Note: Gemini API unavailable (${errorNote})._`
      : `\n_Tip: Add a free \`GEMINI_API_KEY\` in \`server/.env\` for live Gemini 2.5 Flash meteorological analysis._`
  ].join('\n\n');
}

function buildLocalChatFallback(message, context, errorNote = '') {
  const q = message.toLowerCase();
  const faults = context.recentAnomalies || [];
  const maint = context.maintenanceQueue || [];

  if (q.includes('maint') || q.includes('drift') || q.includes('recalibrat') || q.includes('health')) {
    const top = maint.slice(0, 3).map((m) => `- **${m.station_name}** (${m.sensor}): Health ${m.health_score}/100, drift ${m.drift_slope >= 0 ? '+' : ''}${m.drift_slope}/day, ~${m.days_to_maintenance} days left`).join('\n');
    return `**Predictive Maintenance Queue (Theil-Sen + CUSUM):**\n${top || '- All stations currently healthy.'}\n\n_(Local deterministic engine reply${errorNote ? `: ${errorNote}` : ' — add GEMINI_API_KEY in server/.env for Gemini Free API'})_`;
  }

  if (q.includes('fault') || q.includes('alert') || q.includes('anomal') || q.includes('ludhiana')) {
    const top = faults.slice(0, 3).map((a) => `- **${a.station_name || a.station_id}** [${a.severity.toUpperCase()} · ${a.root_cause}]: ${a.explanation_json?.summary || 'Anomaly flagged'}`).join('\n');
    return `**Active Telemetry Incidents:**\n${top || '- No open sensor faults right now. All stations operating normally.'}\n\n_(Local deterministic engine reply${errorNote ? `: ${errorNote}` : ' — add GEMINI_API_KEY in server/.env for Gemini Free API'})_`;
  }

  return `**SkyGuard Network Snapshot:** ${context.stats?.totalStations || 30} AWS stations online (${context.stats?.healthyCount || 0} normal, ${context.stats?.faultCount || 0} faulted). False-alarm rate: ${context.stats?.falseAlarmRatePct ?? 0}%. Open anomalies: ${faults.length}.\n\nAsk about active faults, specific stations like Ludhiana, or maintenance schedules! _(Add \`GEMINI_API_KEY\` in \`server/.env\` to enable Gemini Free API natural-language reasoning.)_`;
}

function buildLocalBriefingFallback(context, errorNote = '') {
  const topMaint = (context.maintenanceQueue || [])[0];
  const latestFault = (context.recentAnomalies || [])[0];
  return [
    `• **Network Status:** ${context.stats?.totalStations || 30} Indian AWS stations active; ${context.stats?.faultCount || 0} active faults, ${context.stats?.eventCount || 0} verified regional weather events.`,
    latestFault
      ? `• **Latest Incident:** ${latestFault.station_name || latestFault.station_id} flagged \`${latestFault.root_cause}\` (${(latestFault.confidence * 100).toFixed(0)}% confidence).`
      : `• **Latest Incident:** Network telemetry nominal across all clusters.`,
    topMaint
      ? `• **Priority Maintenance:** ${topMaint.station_name} (${topMaint.sensor}) at ${topMaint.health_score}/100 health (~${topMaint.days_to_maintenance} days to recalibration).`
      : `• **Priority Maintenance:** No urgent recalibrations queued.`,
    `• **Self-Aware Learning:** False-alarm rate currently ${context.stats?.falseAlarmRatePct ?? 0}%.${errorNote ? ` (Gemini fallback: ${errorNote})` : ''}`
  ].join('\n');
}
