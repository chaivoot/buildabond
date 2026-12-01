import { discountFor, type DiscountRule } from './discount';
import type { Promotion } from './types';

export type LivePromotion = Pick<Promotion, 'id' | 'name' | 'nameEn' | 'startsAt' | 'endsAt' | 'minSubtotal' | 'kind' | 'value' | 'maxDiscount' | 'stackable'>;

export const isLive = (p: LivePromotion & { active?: boolean }, now = Date.now()) =>
  p.active !== false && (!p.startsAt || new Date(p.startsAt).getTime() <= now) && (!p.endsAt || new Date(p.endsAt).getTime() >= now);

export function promoDiscount(p: LivePromotion, subtotal: number): number {
  if (subtotal <= 0 || subtotal < p.minSubtotal) return 0;
  let off = p.kind === 'percent' ? Math.floor((subtotal * p.value) / 100) : Math.round(p.value);
  if (p.kind === 'percent' && p.maxDiscount !== null && p.maxDiscount > 0) off = Math.min(off, p.maxDiscount);
  return Math.max(0, Math.min(subtotal, off));
}

/** The live promotion that saves the most on this subtotal (promotions don't add up with each other). */
export function bestPromotion(promos: LivePromotion[], subtotal: number, now = Date.now()): { promo: LivePromotion; discount: number } | null {
  let best: { promo: LivePromotion; discount: number } | null = null;
  for (const p of promos) {
    if (!isLive(p, now)) continue;
    const d = promoDiscount(p, subtotal);
    if (d > 0 && (!best || d > best.discount)) best = { promo: p, discount: d };
  }
  return best;
}

/** The next promotion the customer could reach by adding more, for "add ฿X more to get …". */
export function nextPromotion(promos: LivePromotion[], subtotal: number, now = Date.now()): { promo: LivePromotion; need: number } | null {
  const current = bestPromotion(promos, subtotal, now)?.discount ?? 0;
  let next: { promo: LivePromotion; need: number } | null = null;
  for (const p of promos) {
    if (!isLive(p, now) || p.minSubtotal <= subtotal) continue;
    if (promoDiscount(p, p.minSubtotal) <= current) continue;
    const need = p.minSubtotal - subtotal;
    if (!next || need < next.need) next = { promo: p, need };
  }
  return next;
}

export interface DiscountSplit {
  promo: LivePromotion | null;
  promoDiscount: number;
  /** 0 when the code doesn't apply or loses to a non-stackable promotion. */
  codeDiscount: number;
  /** The code was entered but the promotion was better and they don't combine. */
  codeOutdone: boolean;
}

/**
 * How a promotion and a discount code combine on one subtotal.
 * Stackable promotion: promotion first, then the code on what's left. Otherwise the bigger one wins.
 */
export function splitDiscounts(promos: LivePromotion[], code: DiscountRule | null, subtotal: number, now = Date.now()): DiscountSplit {
  const best = bestPromotion(promos, subtotal, now);
  const codeAlone = code ? discountFor(code, subtotal) : 0;
  if (!best) return { promo: null, promoDiscount: 0, codeDiscount: codeAlone, codeOutdone: false };
  if (best.promo.stackable) {
    const rest = subtotal - best.discount;
    // The code's minimum is checked against the full subtotal, as the customer sees it.
    const codeOn = code && subtotal >= code.minSubtotal ? discountFor({ ...code, minSubtotal: 0 }, rest) : 0;
    return { promo: best.promo, promoDiscount: best.discount, codeDiscount: codeOn, codeOutdone: false };
  }
  if (codeAlone > best.discount) return { promo: null, promoDiscount: 0, codeDiscount: codeAlone, codeOutdone: false };
  return { promo: best.promo, promoDiscount: best.discount, codeDiscount: 0, codeOutdone: !!code && codeAlone > 0 };
}

export const promoLabel = (p: Pick<LivePromotion, 'name' | 'nameEn'>, lang: 'th' | 'en') => (lang === 'en' && p.nameEn) || p.name;
