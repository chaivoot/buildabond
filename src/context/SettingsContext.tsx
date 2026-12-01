'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { LivePromotion } from '../lib/promotions';
import type { ShopSettings } from '../lib/types';

const SettingsContext = createContext<ShopSettings | null>(null);

export function SettingsProvider({ value, children }: { value: ShopSettings; children: ReactNode }) {
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useShopSettings(): ShopSettings {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useShopSettings must be used inside <SettingsProvider>');
  return ctx;
}

/** Automatic promotions that are switched on (dates are checked where they're applied). */
const PromotionsContext = createContext<LivePromotion[]>([]);

export function PromotionsProvider({ value, children }: { value: LivePromotion[]; children: ReactNode }) {
  return <PromotionsContext.Provider value={value}>{children}</PromotionsContext.Provider>;
}

export const usePromotions = () => useContext(PromotionsContext);
