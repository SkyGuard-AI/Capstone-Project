import { create } from 'zustand';
import { apiFetch } from '../lib/api.js';
import { supabase, hasSupabaseClient } from '../lib/supabase.js';

const PLAN_RANK = { free: 0, pro: 1, network: 2 };
let authListenerBound = false;

export const useAuthStore = create((set, get) => ({
  profile: { id: 'anonymous', name: 'Guest Explorer', plan: 'free', role: 'viewer' },
  token: localStorage.getItem('skyguard_token') || null,
  authenticated: false,
  sessionChecked: false,
  provider: null,
  needsTierSelection: false,
  checkoutPlan: null, // 'pro' | 'network' | null
  planPrices: { free: 0, pro: 499, network: 1999 },
  razorpayEnabled: false,
  lastReceipt: null,
  justUpgradedBanner: null,
  billingHistory: [],
  loading: false,
  authModalOpen: false,
  authNotice: null,
  error: null,
  infoMessage: null,

  setAuthModalOpen: (open, notice = null) =>
    set({ authModalOpen: open, authNotice: notice, error: null, infoMessage: null }),

  setCheckoutPlan: (plan) => set({ checkoutPlan: plan }),
  setNeedsTierSelection: (val) => set({ needsTierSelection: val }),
  dismissUpgradedBanner: () => set({ justUpgradedBanner: null }),

  fetchAuthConfig: async () => {
    try {
      const cfg = await apiFetch('/api/auth/config');
      if (cfg?.planPrices) {
        set({
          planPrices: cfg.planPrices,
          razorpayEnabled: Boolean(cfg.razorpayEnabled)
        });
      }
    } catch {
      // keep defaults
    }
  },

  isPro: () => (PLAN_RANK[get().profile?.plan || 'free'] ?? 0) >= 1,
  isNetwork: () => (PLAN_RANK[get().profile?.plan || 'free'] ?? 0) >= 2,

  syncBackendProfile: async (token) => {
    if (!token) {
      set({
        authenticated: false,
        token: null,
        sessionChecked: true,
        profile: { id: 'anonymous', name: 'Guest Explorer', plan: 'free', role: 'viewer' }
      });
      return null;
    }

    localStorage.setItem('skyguard_token', token);
    try {
      const me = await apiFetch('/api/auth/me');
      if (me?.authenticated && me?.profile) {
        const savedAvatar = localStorage.getItem(`skyguard_avatar_${me.profile.id}`);
        const profileWithAvatar = {
          ...me.profile,
          avatar: savedAvatar || me.profile.avatar || '🌍'
        };
        const onboarded = Boolean(
          me.profile.onboarding_completed ||
            localStorage.getItem(`skyguard_onboarded_${me.profile.id}`) === 'true'
        );
        set({
          token,
          profile: profileWithAvatar,
          provider: me.provider || null,
          authenticated: true,
          needsTierSelection: !onboarded,
          sessionChecked: true,
          authModalOpen: false
        });
        return profileWithAvatar;
      }
    } catch {
      // Token expired or invalid
    }

    localStorage.removeItem('skyguard_token');
    set({
      token: null,
      authenticated: false,
      sessionChecked: true,
      profile: { id: 'anonymous', name: 'Guest Explorer', plan: 'free', role: 'viewer' }
    });
    return null;
  },

  initSession: async () => {
    get().fetchAuthConfig();
    if (hasSupabaseClient && supabase) {
      if (!authListenerBound) {
        authListenerBound = true;
        supabase.auth.onAuthStateChange(async (event, session) => {
          if (event === 'SIGNED_IN' && session?.access_token) {
            await get().syncBackendProfile(session.access_token);
          } else if (event === 'SIGNED_OUT') {
            localStorage.removeItem('skyguard_token');
            set({
              token: null,
              authenticated: false,
              needsTierSelection: false,
              checkoutPlan: null,
              profile: { id: 'anonymous', name: 'Guest Explorer', plan: 'free', role: 'viewer' }
            });
          }
        });
      }

      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        await get().syncBackendProfile(data.session.access_token);
        return;
      }
    }

    const existingToken = localStorage.getItem('skyguard_token');
    if (existingToken) {
      await get().syncBackendProfile(existingToken);
    } else {
      set({ sessionChecked: true, authenticated: false });
    }
  },

  demoLogin: async ({ email, name, plan = 'free', resetOnboarding = true }) => {
    set({ loading: true, error: null, infoMessage: null });
    try {
      const data = await apiFetch('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ email, name, plan, resetOnboarding })
      });
      localStorage.setItem('skyguard_token', data.token);
      if (resetOnboarding) {
        localStorage.removeItem(`skyguard_onboarded_${data.profile.id}`);
      }
      set({
        token: data.token,
        profile: data.profile,
        provider: 'demo',
        authenticated: true,
        needsTierSelection: resetOnboarding ? true : !data.profile.onboarding_completed,
        loading: false,
        authModalOpen: false,
        authNotice: null
      });
      return data.profile;
    } catch (err) {
      set({ loading: false, error: err.message });
      throw err;
    }
  },

  signInWithGoogle: async () => {
    set({ error: null, infoMessage: null });
    if (hasSupabaseClient && supabase) {
      set({ loading: true });
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account'
          }
        }
      });
      if (error) {
        set({
          loading: false,
          error: `Google OAuth failed: ${error.message}. Ensure Google Provider is enabled in Supabase Authentication → Providers.`
        });
      }
      return;
    }

    // Fallback when Supabase isn't configured
    return get().demoLogin({
      email: 'operator.google@skyguard.in',
      name: 'Google Evaluator',
      plan: 'free',
      resetOnboarding: true
    });
  },

  signInWithEmail: async (email, password, isRegister = false, name = '') => {
    set({ loading: true, error: null, infoMessage: null });
    if (hasSupabaseClient && supabase) {
      try {
        const res = isRegister
          ? await supabase.auth.signUp({
              email,
              password,
              options: { data: { full_name: name || email.split('@')[0] } }
            })
          : await supabase.auth.signInWithPassword({ email, password });

        if (res.error) throw res.error;

        if (res.data?.session?.access_token) {
          await get().syncBackendProfile(res.data.session.access_token);
          set({ loading: false, authModalOpen: false, authNotice: null });
          return;
        }

        if (isRegister && res.data?.user) {
          set({
            loading: false,
            infoMessage:
              'Account created! Please verify your email link from Supabase, then sign in.'
          });
          return;
        }
      } catch (err) {
        set({ loading: false, error: err.message });
        return;
      }
    }

    await get().demoLogin({
      email,
      name: name || email.split('@')[0],
      plan: 'free',
      resetOnboarding: true
    });
  },

  selectFreeTier: async () => {
    set({ loading: true, error: null });
    try {
      const data = await apiFetch('/api/auth/select-tier', {
        method: 'POST',
        body: JSON.stringify({ plan: 'free' })
      });
      const profile = data?.profile || { ...get().profile, plan: 'free' };
      localStorage.setItem(`skyguard_onboarded_${profile.id}`, 'true');
      set({
        profile,
        needsTierSelection: false,
        checkoutPlan: null,
        loading: false
      });
      return profile;
    } catch (err) {
      set({ loading: false, error: err.message });
      throw err;
    }
  },

  startPaidCheckout: (plan) => {
    set({ checkoutPlan: plan });
  },

  createCheckoutOrder: async (plan) => {
    return apiFetch('/api/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ plan })
    });
  },

  verifyRazorpayPayment: async ({
    plan,
    orderId,
    paymentId,
    signature,
    paymentMethod,
    simulatedFallback = false
  }) => {
    const verified = await apiFetch('/api/billing/verify-payment', {
      method: 'POST',
      body: JSON.stringify({
        plan,
        orderId,
        paymentId,
        signature,
        paymentMethod,
        simulatedFallback
      })
    });

    if (verified?.profile) {
      localStorage.setItem(`skyguard_onboarded_${verified.profile.id}`, 'true');
      set({
        profile: verified.profile,
        lastReceipt: verified.receipt || null,
        justUpgradedBanner: verified.profile.plan,
        needsTierSelection: false
      });
    }
    await get().fetchBillingHistory();
    return verified;
  },

  completePayment: async ({ plan, paymentMethod }) => {
    const checkout = await get().createCheckoutOrder(plan);
    return get().verifyRazorpayPayment({
      plan,
      orderId: checkout.order?.id,
      paymentMethod,
      simulatedFallback: true
    });
  },

  fetchBillingHistory: async () => {
    if (!get().authenticated) return;
    try {
      const data = await apiFetch('/api/billing/history');
      set({ billingHistory: data.transactions || [] });
    } catch {
      // ignore
    }
  },

  upgradePlanDemo: async (plan) => {
    if (plan === 'pro' || plan === 'network') {
      set({ checkoutPlan: plan });
      return null;
    }
    return get().selectFreeTier();
  },

  updateAvatarEmoticon: async (avatar) => {
    const current = get().profile;
    if (!current) return;
    localStorage.setItem(`skyguard_avatar_${current.id}`, avatar);
    set({ profile: { ...current, avatar } });
    try {
      const data = await apiFetch('/api/auth/avatar', {
        method: 'PATCH',
        body: JSON.stringify({ avatar })
      });
      if (data?.profile) {
        set({ profile: { ...get().profile, ...data.profile, avatar } });
      }
    } catch {
      // local preference already updated cleanly
    }
  },

  logout: async () => {
    localStorage.removeItem('skyguard_token');
    if (hasSupabaseClient && supabase) {
      await supabase.auth.signOut();
    }
    set({
      token: null,
      authenticated: false,
      provider: null,
      needsTierSelection: false,
      checkoutPlan: null,
      lastReceipt: null,
      billingHistory: [],
      profile: { id: 'anonymous', name: 'Guest Explorer', plan: 'free', role: 'viewer' }
    });
  }
}));
