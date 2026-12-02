import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

let supabaseAdmin = null;

export function getSupabaseAdmin() {
  if (!env.hasSupabase) return null;
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return supabaseAdmin;
}
