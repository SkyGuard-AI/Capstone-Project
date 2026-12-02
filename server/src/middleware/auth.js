import crypto from 'node:crypto';
import { getSupabaseAdmin } from '../db/supabase.js';
import { store } from '../db/store.js';
import { env } from '../config/env.js';

const DEMO_TOKEN_SECRET = 'skyguard-local-demo-secret';

export function signDemoToken(profile) {
  const payload = Buffer.from(
    JSON.stringify({ id: profile.id, email: profile.email, iat: Date.now() })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', DEMO_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `demo.${payload}.${sig}`;
}

export function verifyDemoToken(token) {
  if (!token || !token.startsWith('demo.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', DEMO_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * Resolves user & profile from Bearer header OR ?token= query param (needed for EventSource SSE).
 */
export async function attachUser(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : null;
  const token = bearerToken || queryToken || null;

  if (!token) {
    req.user = null;
    req.profile = { id: 'anonymous', name: 'Guest', plan: 'free', role: 'viewer' };
    return next();
  }

  // 1. Check signed local demo token
  const demoClaims = verifyDemoToken(token);
  if (demoClaims) {
    const profile = store.profiles.get(demoClaims.id) || {
      id: demoClaims.id,
      email: demoClaims.email,
      name: 'Demo Operator',
      plan: 'free',
      role: 'operator',
      onboarding_completed: false
    };
    req.user = { id: profile.id, email: profile.email, provider: 'demo' };
    req.profile = profile;
    return next();
  }

  // 2. Verify Supabase JWT (Google OAuth or Email/Password session)
  const sb = getSupabaseAdmin();
  if (sb && env.hasSupabase) {
    try {
      const { data, error } = await sb.auth.getUser(token);
      if (!error && data?.user) {
        req.user = data.user;
        const cached = store.profiles.get(data.user.id);

        let dbProfile = null;
        try {
          const { data: existing } = await sb
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .maybeSingle();

          if (existing) {
            dbProfile = existing;
          } else {
            const newProfile = {
              id: data.user.id,
              name:
                data.user.user_metadata?.full_name ||
                data.user.user_metadata?.name ||
                data.user.email?.split('@')[0] ||
                'Operator',
              avatar: data.user.user_metadata?.avatar_url || null,
              role: 'operator',
              plan: 'free'
            };
            const { data: inserted } = await sb
              .from('profiles')
              .upsert(newProfile, { onConflict: 'id' })
              .select('*')
              .single();
            dbProfile = inserted || newProfile;
          }
        } catch {
          // Fallback if profiles table hasn't been seeded yet
        }

        const mergedProfile = {
          ...(dbProfile || {
            id: data.user.id,
            name:
              data.user.user_metadata?.full_name ||
              data.user.user_metadata?.name ||
              data.user.email?.split('@')[0] ||
              'Operator',
            avatar: data.user.user_metadata?.avatar_url || null,
            role: 'operator',
            plan: 'free'
          }),
          email: data.user.email,
          provider: data.user.app_metadata?.provider || 'supabase',
          onboarding_completed: cached?.onboarding_completed ?? Boolean(dbProfile?.plan && dbProfile.plan !== 'free')
        };

        store.profiles.set(mergedProfile.id, mergedProfile);
        req.profile = mergedProfile;
        return next();
      }
    } catch {
      // Fall through to unauthenticated
    }
  }

  req.user = null;
  req.profile = { id: 'anonymous', name: 'Guest', plan: 'free', role: 'viewer' };
  return next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to access SkyGuard Mission Control.',
      code: 'AUTH_REQUIRED'
    });
  }
  return next();
}

export function requireIngestAuth(req, res, next) {
  const ingestKey = req.headers['x-ingest-key'];
  if (req.user || (ingestKey && ingestKey === env.ingestApiKey)) {
    return next();
  }
  return res.status(401).json({
    error: 'Authentication or valid x-ingest-key required for telemetry ingestion.',
    code: 'INGEST_AUTH_REQUIRED'
  });
}
