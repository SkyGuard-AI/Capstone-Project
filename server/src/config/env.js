import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  demoMode: process.env.DEMO_MODE !== 'false',
  fetchIntervalMin: Number(process.env.FETCH_INTERVAL_MIN || 15),
  simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS || 3500),
  ingestApiKey: process.env.INGEST_API_KEY || 'skyguard-edge-dev-key',

  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),

  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  supabaseJwtSecret: (process.env.SUPABASE_JWT_SECRET || '').trim(),

  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  proPriceInr: Math.max(1, Number(process.env.RAZORPAY_PRO_PRICE_INR || 499)),
  networkPriceInr: Math.max(1, Number(process.env.RAZORPAY_NETWORK_PRICE_INR || 1999)),

  get hasSupabase() {
    return Boolean(this.supabaseUrl && this.supabaseServiceRoleKey);
  },
  get hasGemini() {
    return Boolean(this.geminiApiKey);
  },
  get hasRazorpay() {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  }
};
