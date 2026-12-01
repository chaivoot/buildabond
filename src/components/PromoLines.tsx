'use client';

import Link from 'next/link';
import { useCart } from '../context/CartContext';
import { baht } from '../data/format';
import { useI18n } from '../i18n/LocaleProvider';
import { comboOffLabel, promoLabel, type AppliedPromotion } from '../lib/promotions';

/**
 * Automatic-promotion rows ("− ฿1,200") and the nudges: "add ฿X more to get …" and "add Target Box to get the combo".
 * `applied` overrides the cart's own result (checkout passes the one that includes the discount code).
 */
export function PromoLines({ applied, showHints = true }: { applied?: AppliedPromotion[]; showHints?: boolean }) {
  const { lang, t } = useI18n();
  const cart = useCart();
  const rows = applied ?? cart.promos;
  return (
    <>
      {rows.map((a) => (
        <div key={a.promo.id} className="sum-row promo-row">
          <span>{t.cart.promoRow(promoLabel(a.promo, lang))}{a.times > 1 ? ` ×${a.times}` : ''}</span>
          <span>−{baht(a.discount)}</span>
        </div>
      ))}
      {showHints && cart.comboHints.map((h) => (
        <p key={h.promo.id} className="promo-next">
          {t.cart.comboNext(comboOffLabel(h.promo), promoLabel(h.promo, lang))}{' '}
          {h.missing.map((m, i) => (
            <span key={m.slug}>{i > 0 && ', '}<Link href={`/products/${m.slug}`}>{m.name}{m.qty > 1 ? ` ×${m.qty}` : ''}</Link></span>
          ))}
        </p>
      ))}
      {showHints && cart.nextPromo && (
        <p className="promo-next">{t.cart.promoNext(baht(cart.nextPromo.need), promoLabel(cart.nextPromo.promo, lang))}</p>
      )}
    </>
  );
}
