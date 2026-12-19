/**
 * Referral links: ?ref=CODE on any storefront URL (e.g. /products/place-board?ref=DOGSANOOK).
 * The middleware keeps the code in a cookie for 30 days (the latest link wins) and checkout applies it
 * like a typed discount code, so the order is credited to that code's affiliate.
 */
export const REF_COOKIE = 'bb_ref';
export const REF_DAYS = 30;

/** Same shape as discount codes (A-Z, 0-9, - and _); anything else is ignored. */
export function cleanRef(raw: string | null | undefined): string | null {
  const s = (raw ?? '').trim().toUpperCase();
  return /^[A-Z0-9_-]{1,40}$/.test(s) ? s : null;
}

/** Reads the saved referral code in the browser. */
export function readRefCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${REF_COOKIE}=([^;]*)`));
  return m ? cleanRef(decodeURIComponent(m[1])) : null;
}
