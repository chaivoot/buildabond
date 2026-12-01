'use client';

import { useCart } from '../context/CartContext';
import { baht } from '../data/format';
import { useI18n } from '../i18n/LocaleProvider';
import { promoLabel } from '../lib/promotions';

/** The automatic-promotion row ("− ฿1,200") and the "add ฿X more to get …" nudge, for cart summaries. */
export function PromoLines({ discount, showNext = true }: { discount?: number; showNext?: boolean }) {
  const { lang, t } = useI18n();
  const { promo, promoDiscount, nextPromo } = useCart();
  const off = discount ?? promoDiscount;
  return (
    <>
      {promo && off > 0 && (
        <div className="sum-row promo-row"><span>{t.cart.promoRow(promoLabel(promo, lang))}</span><span>−{baht(off)}</span></div>
      )}
      {showNext && nextPromo && (
        <p className="promo-next">{t.cart.promoNext(baht(nextPromo.need), promoLabel(nextPromo.promo, lang))}</p>
      )}
    </>
  );
}
