'use client';

import type { ReactNode } from 'react';
import { CartProvider } from '../context/CartContext';
import { PromotionsProvider, SettingsProvider } from '../context/SettingsContext';
import type { LivePromotion } from '../lib/promotions';
import type { Locale } from '../i18n/config';
import { LocaleProvider } from '../i18n/LocaleProvider';
import type { ShopSettings } from '../lib/types';
import { CartDrawer } from './CartDrawer';

export function Providers({ lang, settings, promotions = [], children }: { lang: Locale; settings: ShopSettings; promotions?: LivePromotion[]; children: ReactNode }) {
  return (
    <LocaleProvider lang={lang}>
      <SettingsProvider value={settings}>
        <PromotionsProvider value={promotions}>
          <CartProvider>
            {children}
            <CartDrawer />
          </CartProvider>
        </PromotionsProvider>
      </SettingsProvider>
    </LocaleProvider>
  );
}
