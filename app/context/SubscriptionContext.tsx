import { resolveApiUrl as resolveSecureApiUrl } from '@/services/apiUrl';
import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect, useRef } from 'react';
import { SUBSCRIPTION_PLANS } from '@/constants/categories';
import { SubscriptionPlan } from '@/types/database';
import { useAuth } from './AuthContext';
import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform } from 'react-native';

const API_URL = resolveSecureApiUrl();

export type PlanTier = 'founder' | 'starter' | 'pro' | 'vip' | 'free';
export type BillingPeriod = 'monthly' | 'annual';

const FREE_PLAN_FALLBACK: SubscriptionPlan = {
  id: 'free',
  name: 'Visitante Agro (Básico)',
  tagline: 'Acesso público ao catálogo, genealogia 4 gerações e biometria',
  price: 'Gratuito',
  period: '',
  features: [
    'Consulta ao catálogo oficial de exemplares Nelore',
    'Visualização de genealogia oficial em 4 gerações',
    'Medidas biométricas e histórico de premiações',
  ],
};

export interface TierTheme {
  primary: string;
  accent: string;
  accentLight: string;
  badgeBg: string;
  badgeText: string;
  cardBg: string;
  cardBorder: string;
  name: string;
  badgeLabel: string;
  gradientColors: [string, string, string];
}

export const TIER_THEMES: Record<PlanTier, TierTheme> = {
  founder: {
    primary: '#1D2E42',
    accent: '#D4BA80',
    accentLight: 'rgba(212, 186, 128, 0.2)',
    badgeBg: '#D4BA80',
    badgeText: '#1D2E42',
    cardBg: '#22364B',
    cardBorder: 'rgba(212, 186, 128, 0.45)',
    name: 'Sócio-Fundador',
    badgeLabel: 'SÓCIO-FUNDADOR 🏅',
    gradientColors: ['rgba(212, 186, 128, 0.25)', 'rgba(29, 46, 66, 0.98)', '#1D2E42'],
  },
  starter: {
    primary: '#1D2E42',
    accent: '#60A5FA',
    accentLight: 'rgba(96, 165, 250, 0.15)',
    badgeBg: '#1D4ED8',
    badgeText: '#EFF6FF',
    cardBg: '#22364B',
    cardBorder: 'rgba(96, 165, 250, 0.25)',
    name: 'Produtor Nelore',
    badgeLabel: 'PRODUTOR',
    gradientColors: ['rgba(30, 58, 138, 0.25)', 'rgba(29, 46, 66, 0.95)', '#1D2E42'],
  },
  free: {
    primary: '#1D2E42',
    accent: '#94A3B8',
    accentLight: 'rgba(148, 163, 184, 0.15)',
    badgeBg: '#334155',
    badgeText: '#F8FAFC',
    cardBg: '#22364B',
    cardBorder: 'rgba(148, 163, 184, 0.15)',
    name: 'Visitante Agro (Básico)',
    badgeLabel: 'VISITANTE',
    gradientColors: ['rgba(29, 46, 66, 0.4)', 'rgba(29, 46, 66, 0.95)', '#1D2E42'],
  },
  pro: {
    primary: '#1D2E42',
    accent: '#D4BA80',
    accentLight: 'rgba(212, 186, 128, 0.15)',
    badgeBg: '#D4BA80',
    badgeText: '#1D2E42',
    cardBg: '#22364B',
    cardBorder: 'rgba(212, 186, 128, 0.25)',
    name: 'Criador PRO',
    badgeLabel: 'CRIADOR PRO ⭐',
    gradientColors: ['rgba(212, 186, 128, 0.15)', 'rgba(29, 46, 66, 0.95)', '#1D2E42'],
  },
  vip: {
    primary: '#1D2E42',
    accent: '#D4BA80',
    accentLight: 'rgba(212, 186, 128, 0.2)',
    badgeBg: '#D4BA80',
    badgeText: '#1D2E42',
    cardBg: '#22364B',
    cardBorder: 'rgba(212, 186, 128, 0.4)',
    name: 'Cabanha VIP & Anunciante',
    badgeLabel: 'CABANHA VIP 👑',
    gradientColors: ['rgba(212, 186, 128, 0.25)', 'rgba(29, 46, 66, 0.98)', '#1D2E42'],
  },
};

function normalizeTier(raw: string | null | undefined): PlanTier {
  const lower = (raw || 'free').trim().toLowerCase();
  if (lower === 'founder') {
    return 'founder';
  }
  if (lower === 'vip' || lower === 'pro' || lower === 'starter') {
    return lower;
  }
  return 'free';
}

interface SubscriptionContextData {
  tier: PlanTier;
  theme: TierTheme;
  isFree: boolean;
  isStarter: boolean;
  isPro: boolean;
  isVip: boolean;
  isFounder: boolean;
  canSaveFavorites: boolean;
  canContactSeller: boolean;
  currentPlan: SubscriptionPlan;
  isLoading: boolean;
  accessChecked: boolean;
  hasAppAccess: boolean;
  accessCheckFailed: boolean;
  refreshSubscription: () => Promise<void>;
  startCheckout: (planId: string, billingPeriod?: BillingPeriod) => Promise<string | null>;
}

const SubscriptionContext = createContext<SubscriptionContextData>({} as SubscriptionContextData);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { user, accessToken, refreshProfile } = useAuth();
  const [tier, setTierState] = useState<PlanTier>('free');
  const [isLoading, setIsLoading] = useState(false);
  const [access, setAccess] = useState<{ token: string; allowed: boolean; failed: boolean } | null>(null);
  const requestId = useRef(0);
  const activeToken = useRef(accessToken);
  activeToken.current = accessToken;
  const checkoutPendingUntil = useRef(0);
  const lastCheckedAt = useRef(0);
  const userId = user?.id;
  const profileTier = normalizeTier(user?.planTier);

  const refreshSubscription = useCallback(async () => {
    if (!accessToken) {
      setTierState('free');
      return;
    }

    const request = ++requestId.current;
    const isCurrent = () => requestId.current === request && activeToken.current === accessToken;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      setIsLoading(true);
      const res = await fetch(`${API_URL}/api/subscription`, {
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (res.ok) {
        const data = await res.json();
        if (!isCurrent()) return;
        setAccess({ token: accessToken, allowed: data.hasAppAccess === true, failed: false });
        const nextTier = data.active ? normalizeTier(data.plan) : 'free';
        setTierState(nextTier);
        if (!userId || nextTier !== profileTier) await refreshProfile();
        if (data.hasAppAccess) checkoutPendingUntil.current = 0;
      } else if (res.status === 401 || res.status === 403) {
        if (!isCurrent()) return;
        setAccess({ token: accessToken, allowed: false, failed: false });
        setTierState('free');
      } else {
        throw new Error('Subscription check unavailable');
      }
    } catch {
      if (isCurrent()) setAccess(previous => previous?.token === accessToken && previous.allowed
        ? previous : { token: accessToken, allowed: false, failed: true });
    } finally {
      clearTimeout(timeout);
      if (isCurrent()) setIsLoading(false);
    }
  }, [userId, accessToken, profileTier, refreshProfile]);

  const startCheckout = async (planId: string, billingPeriod: BillingPeriod = 'monthly') => {
    if (!accessToken) {
      return 'Entre na sua conta antes de contratar um plano.';
    }

    // Reserve a window during the original tap, before the asynchronous API
    // call, so Safari can open checkout without treating it as an unsolicited popup.
    let checkoutWindow: Window | null = null;
    let checkoutOpened = false;
    if (Platform.OS === 'web') {
      checkoutWindow = window.open('about:blank', '_blank');
      if (checkoutWindow) checkoutWindow.opener = null;
    }
    try {
      setIsLoading(true);
      const res = await fetch(`${API_URL}/api/subscription/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ planId, billingPeriod }),
      });
      const data = await res.json();

      if (res.ok && data.checkoutUrl) {
        checkoutPendingUntil.current = Date.now() + 15 * 60_000;
        checkoutOpened = true;
        if (Platform.OS === 'web') {
          if (checkoutWindow && !checkoutWindow.closed) checkoutWindow.location.replace(data.checkoutUrl);
          else window.location.assign(data.checkoutUrl);
        } else {
          await WebBrowser.openBrowserAsync(data.checkoutUrl);
        }
        await refreshProfile();
        await refreshSubscription();
        return null;
      } else {
        checkoutWindow?.close();
        return data.error || 'Não foi possível iniciar o checkout no momento.';
      }
    } catch (err) {
      if (!checkoutOpened) checkoutWindow?.close();
      console.error('Error starting checkout:', err);
      return 'Ocorreu um erro ao conectar com o provedor de assinatura.';
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!accessToken) return;
    const check = (force = false) => {
      if (AppState.currentState && AppState.currentState !== 'active') return;
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden) return;
      const cadence = access?.token !== accessToken || !access.allowed || Date.now() < checkoutPendingUntil.current ? 10_000 : 60_000;
      if (!force && Date.now() - lastCheckedAt.current < cadence) return;
      lastCheckedAt.current = Date.now();
      void refreshSubscription();
    };
    const timer = setInterval(() => check(), 10_000);
    const appState = AppState.addEventListener('change', state => { if (state === 'active') check(true); });
    const onFocus = () => check(true);
    if (Platform.OS === 'web') {
      window.addEventListener('focus', onFocus);
      document.addEventListener('visibilitychange', onFocus);
    }
    return () => {
      clearInterval(timer);
      appState.remove();
      if (Platform.OS === 'web') {
        window.removeEventListener('focus', onFocus);
        document.removeEventListener('visibilitychange', onFocus);
      }
    };
  }, [access?.token, access?.allowed, accessToken, refreshSubscription]);

  useEffect(() => {
    if (accessToken) {
      void refreshSubscription();
    } else {
      setTierState('free');
      setAccess(null);
    }
  }, [accessToken, refreshSubscription]);

  const effectiveTier: PlanTier = user ? tier : 'free';
  const theme = TIER_THEMES[effectiveTier];
  const isFree = !user || effectiveTier === 'free';
  const isFounder = Boolean(user) && effectiveTier === 'founder';
  const isVip = Boolean(user) && (effectiveTier === 'vip' || effectiveTier === 'founder');
  const isPro = Boolean(user) && (effectiveTier === 'pro' || isVip);
  const isStarter = Boolean(user) && (effectiveTier === 'starter' || isPro);
  const canSaveFavorites = Boolean(user) && (isStarter || isPro || isVip || isFounder);
  const canContactSeller = Boolean(user) && (isPro || isVip || isFounder);

  const currentPlan =
    effectiveTier === 'free'
      ? FREE_PLAN_FALLBACK
      : SUBSCRIPTION_PLANS.find((p) => p.id === effectiveTier) || FREE_PLAN_FALLBACK;

  return (
    <SubscriptionContext.Provider
      value={{
        tier: effectiveTier,
        theme,
        isFree,
        isStarter,
        isPro,
        isVip,
        isFounder,
        canSaveFavorites,
        canContactSeller,
        currentPlan,
        isLoading,
        accessChecked: Boolean(access && access.token === accessToken),
        hasAppAccess: Boolean(access && access.token === accessToken && access.allowed),
        accessCheckFailed: Boolean(access && access.token === accessToken && access.failed),
        refreshSubscription,
        startCheckout,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
}
