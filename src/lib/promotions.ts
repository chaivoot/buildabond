import { discountFor, type DiscountRule } from './discount';
import type { ComboItem, Promotion } from './types';

export type LivePromotion = Pick<
  Promotion,
  'id' | 'type' | 'comboItems' | 'name' | 'nameEn' | 'startsAt' | 'endsAt' | 'minSubtotal' | 'kind' | 'value' | 'maxDiscount' | 'stackable'
>;

/** What promotions look at in a cart line. */
export interface PromoLine {
  slug: string;
  qty: number;
  unitPrice: number;
}

export const isLive = (p: LivePromotion & { active?: boolean }, now = Date.now()) =>
  p.active !== false && (!p.startsAt || new Date(p.startsAt).getTime() <= now) && (!p.endsAt || new Date(p.endsAt).getTime() >= now);

export const promoLabel = (p: Pick<LivePromotion, 'name' | 'nameEn'>, lang: 'th' | 'en') => (lang === 'en' && p.nameEn) || p.name;

const isCombo = (p: LivePromotion) => p.type === 'combo' && (p.comboItems?.length ?? 0) > 0;

/** Discount of a cart promotion on a subtotal. */
export function promoDiscount(p: LivePromotion, subtotal: number): number {
  if (subtotal <= 0 || subtotal < p.minSubtotal) return 0;
  let off = p.kind === 'percent' ? Math.floor((subtotal * p.value) / 100) : Math.round(p.value);
  if (p.kind === 'percent' && p.maxDiscount !== null && p.maxDiscount > 0) off = Math.min(off, p.maxDiscount);
  return Math.max(0, Math.min(subtotal, off));
}

/** Units in the cart as a flat list of prices per product, most expensive first. */
function unitPool(lines: PromoLine[]): Map<string, number[]> {
  const pool = new Map<string, number[]>();
  for (const l of lines) {
    const arr = pool.get(l.slug) ?? [];
    for (let i = 0; i < l.qty; i++) arr.push(l.unitPrice);
    pool.set(l.slug, arr);
  }
  for (const arr of pool.values()) arr.sort((a, b) => b - a);
  return pool;
}

/** Discount for one complete set taken from the pool (removes the units). */
function takeSet(p: LivePromotion, pool: Map<string, number[]>): number | null {
  for (const it of p.comboItems) if ((pool.get(it.slug)?.length ?? 0) < it.qty) return null;
  let setPrice = 0;
  for (const it of p.comboItems) setPrice += pool.get(it.slug)!.splice(0, it.qty).reduce((a, n) => a + n, 0);
  let off = p.kind === 'percent' ? Math.floor((setPrice * p.value) / 100) : Math.round(p.value);
  if (p.kind === 'percent' && p.maxDiscount !== null && p.maxDiscount > 0) off = Math.min(off, p.maxDiscount);
  return Math.max(0, Math.min(setPrice, off));
}

export interface AppliedPromotion {
  promo: LivePromotion;
  discount: number;
  /** Sets for combos, 1 for cart promotions. */
  times: number;
}

/** Combos first (each unit counts towards one set; bigger savings first), as many sets as the cart holds. */
function applyCombos(promos: LivePromotion[], lines: PromoLine[], now: number): AppliedPromotion[] {
  const pool = unitPool(lines);
  const combos = promos.filter((p) => isCombo(p) && isLive(p, now)).sort((a, b) => b.value - a.value);
  const out: AppliedPromotion[] = [];
  for (const p of combos) {
    let times = 0;
    let discount = 0;
    for (;;) {
      const d = takeSet(p, pool);
      if (d === null) break;
      times += 1;
      discount += d;
    }
    if (times && discount > 0) out.push({ promo: p, discount, times });
  }
  return out;
}

function bestCartPromotion(promos: LivePromotion[], subtotal: number, now: number): AppliedPromotion | null {
  let best: AppliedPromotion | null = null;
  for (const p of promos) {
    if (isCombo(p) || !isLive(p, now)) continue;
    const d = promoDiscount(p, subtotal);
    if (d > 0 && (!best || d > best.discount)) best = { promo: p, discount: d, times: 1 };
  }
  return best;
}

export interface PromotionResult {
  applied: AppliedPromotion[];
  promoDiscount: number;
  /** 0 when there's no code, it doesn't apply, or it lost to promotions that don't combine. */
  codeDiscount: number;
  /** A code was entered but the promotions saved more and don't combine with it. */
  codeOutdone: boolean;
}

/**
 * Everything automatic on one cart, plus an optional discount code.
 * Combos apply first; then the best cart promotion on what's left (its minimum checked against the full subtotal).
 * With a code: if every promotion used is stackable, the code applies to what's left;
 * otherwise the customer gets whichever is bigger, the promotions or the code.
 */
export function applyPromotions(promos: LivePromotion[], lines: PromoLine[], code: DiscountRule | null, now = Date.now()): PromotionResult {
  const subtotal = lines.reduce((a, l) => a + l.unitPrice * l.qty, 0);
  const combos = applyCombos(promos, lines, now);
  const comboOff = combos.reduce((a, c) => a + c.discount, 0);
  const cartBest = bestCartPromotion(promos, subtotal, now);
  const applied = [...combos];
  let promoOff = comboOff;
  if (cartBest) {
    const d = Math.min(cartBest.discount, subtotal - comboOff, cartBest.promo.kind === 'percent' ? promoDiscount({ ...cartBest.promo, minSubtotal: 0 }, subtotal - comboOff) : cartBest.discount);
    if (d > 0) { applied.push({ ...cartBest, discount: d }); promoOff += d; }
  }
  const codeAlone = code ? discountFor(code, subtotal) : 0;
  if (!applied.length) return { applied, promoDiscount: 0, codeDiscount: codeAlone, codeOutdone: false };
  if (!code) return { applied, promoDiscount: promoOff, codeDiscount: 0, codeOutdone: false };
  if (applied.every((a) => a.promo.stackable)) {
    const codeOn = subtotal >= code.minSubtotal ? discountFor({ ...code, minSubtotal: 0 }, subtotal - promoOff) : 0;
    return { applied, promoDiscount: promoOff, codeDiscount: codeOn, codeOutdone: false };
  }
  if (codeAlone > promoOff) return { applied: [], promoDiscount: 0, codeDiscount: codeAlone, codeOutdone: false };
  return { applied, promoDiscount: promoOff, codeDiscount: 0, codeOutdone: codeAlone > 0 };
}

/** Name(s) stored on the order, e.g. "Place Board + Target Box ×2 · ซื้อครบ 10,000 ลด 10%". */
export const appliedNames = (applied: AppliedPromotion[]) => applied.map((a) => (a.times > 1 ? `${a.promo.name} ×${a.times}` : a.promo.name)).join(' · ');

/** The next cart promotion the customer could reach by adding more, for "add ฿X more to get …". */
export function nextPromotion(promos: LivePromotion[], subtotal: number, now = Date.now()): { promo: LivePromotion; need: number } | null {
  const current = bestCartPromotion(promos, subtotal, now)?.discount ?? 0;
  let next: { promo: LivePromotion; need: number } | null = null;
  for (const p of promos) {
    if (isCombo(p) || !isLive(p, now) || p.minSubtotal <= subtotal) continue;
    if (promoDiscount(p, p.minSubtotal) <= current) continue;
    const need = p.minSubtotal - subtotal;
    if (!next || need < next.need) next = { promo: p, need };
  }
  return next;
}

/** Combos the cart has started but not completed: what's missing for one more set. */
export function comboHints(promos: LivePromotion[], lines: PromoLine[], now = Date.now()): { promo: LivePromotion; missing: ComboItem[] }[] {
  const have = new Map<string, number>();
  for (const l of lines) have.set(l.slug, (have.get(l.slug) ?? 0) + l.qty);
  const out: { promo: LivePromotion; missing: ComboItem[] }[] = [];
  for (const p of promos) {
    if (!isCombo(p) || !isLive(p, now)) continue;
    const sets = Math.min(...p.comboItems.map((it) => Math.floor((have.get(it.slug) ?? 0) / it.qty)));
    // Units beyond the complete sets, per product.
    const started = p.comboItems.some((it) => (have.get(it.slug) ?? 0) - sets * it.qty > 0);
    if (!started) continue;
    const missing = p.comboItems
      .map((it) => ({ ...it, qty: Math.max(0, it.qty - ((have.get(it.slug) ?? 0) - sets * it.qty)) }))
      .filter((it) => it.qty > 0);
    if (missing.length) out.push({ promo: p, missing });
  }
  return out;
}

/** Live combos that include this product (for the product page). */
export const combosFor = (promos: LivePromotion[], slug: string, now = Date.now()) =>
  promos.filter((p) => isCombo(p) && isLive(p, now) && p.comboItems.some((it) => it.slug === slug));

/** "฿300" or "10%" per set, for labels. */
export const comboOffLabel = (p: Pick<LivePromotion, 'kind' | 'value'>) => (p.kind === 'percent' ? `${p.value}%` : `฿${p.value.toLocaleString('en-US')}`);
