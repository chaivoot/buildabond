'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { parseCart, type CartItem } from '../lib/cartItem';
import { shippingFee, shippingTier } from '../lib/shipping';
import { usePromotions, useShopSettings } from './SettingsContext';
import { applyPromotions, comboHints, nextPromotion, type AppliedPromotion, type LivePromotion } from '../lib/promotions';
import type { ComboItem } from '../lib/types';

export type { CartItem };

interface CartState {
  items: CartItem[];
  /** False until the saved cart has been read from this browser. */
  loaded: boolean;
  count: number;
  subtotal: number;
  kg: number;
  tier: number;
  shipping: number;
  /** Best automatic promotion for this cart (before any discount code), and the next one within reach. */
  promos: AppliedPromotion[];
  promoDiscount: number;
  nextPromo: { promo: LivePromotion; need: number } | null;
  /** Combos started but not complete, with what's missing. */
  comboHints: { promo: LivePromotion; missing: ComboItem[] }[];
  /** subtotal − promotion + shipping (a discount code is applied at checkout) */
  total: number;
  add: (item: Omit<CartItem, 'id' | 'qty'>, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}

const MAX_QTY = 9;
const STORAGE_KEY = 'bb-cart-v3';
/** Older keys held the pre-launch demo cart; they're dropped so nobody starts with demo items. */
const OLD_KEYS = ['bb-cart-v2'];

const lineId = (i: Omit<CartItem, 'id' | 'qty'>) =>
  [i.slug, i.size ?? 0, i.color ?? 0, i.magnets ?? 0, i.custom ? `${i.custom.w}x${i.custom.l}x${i.custom.h}` : ''].join('|');

const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const settings = useShopSettings();
  const promotions = usePromotions();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // The cart lives in the browser so it survives reloads and language switches.
  useEffect(() => {
    try {
      for (const k of OLD_KEYS) localStorage.removeItem(k);
      const saved = parseCart(localStorage.getItem(STORAGE_KEY));
      if (saved) setItems(saved);
    } catch {
      /* storage blocked: keep the in-memory cart */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items, loaded]);

  const add = useCallback<CartState['add']>((item, qty = 1) => {
    const id = lineId(item);
    setItems((prev) => {
      const hit = prev.find((i) => i.id === id);
      if (hit) return prev.map((i) => (i.id === id ? { ...i, qty: Math.min(MAX_QTY, i.qty + qty) } : i));
      return [...prev, { ...item, id, qty }];
    });
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : i)));
  }, []);

  const remove = useCallback((id: string) => setItems((prev) => prev.filter((i) => i.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartState>(() => {
    let subtotal = 0;
    let kg = 0;
    let count = 0;
    for (const i of items) {
      subtotal += i.unitPrice * i.qty;
      kg += i.kg * i.qty;
      count += i.qty;
    }
    kg = Math.round(kg * 10) / 10;
    const shipping = shippingFee(kg, settings.shipping);
    const lines = items.map((i) => ({ slug: i.slug, qty: i.qty, unitPrice: i.unitPrice }));
    const auto = applyPromotions(promotions, lines, null);
    return {
      items, loaded, count, subtotal, kg, tier: shippingTier(kg, settings.shipping), shipping,
      promos: auto.applied, promoDiscount: auto.promoDiscount, nextPromo: count ? nextPromotion(promotions, subtotal) : null,
      comboHints: comboHints(promotions, lines),
      total: subtotal - auto.promoDiscount + shipping,
      add, setQty, remove, clear,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
    };
  }, [items, loaded, drawerOpen, settings.shipping, promotions, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
