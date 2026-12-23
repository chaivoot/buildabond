import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SHOP_FILTERS } from '../../../../data/products';
import { SITE } from '../../../../data/site';
import { codeProblem, discountLabel } from '../../../../lib/discount';
import { commissionSummary } from '../../../../lib/commission';
import { localizeProduct } from '../../../../lib/productText';
import { getDiscountByPartnerKey } from '../../../../server/discounts';
import { isSellable, listProducts } from '../../../../server/products';
import { PartnerPage, type PartnerLink } from '../../../../views/PartnerPage';

type Props = { params: Promise<{ key: string }> };

/** Private per-partner page: never cached, never indexed. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Partner links', robots: { index: false, follow: false } };

export default async function Page({ params }: Props) {
  const { key } = await params;
  const code = await getDiscountByPartnerKey(key);
  if (!code) notFound();
  const products = (await listProducts()).filter(isSellable).map((p) => localizeProduct(p, 'th'));
  const ref = encodeURIComponent(code.code);
  const link = (path: string) => `${SITE.url}${path}${path.includes('?') ? '&' : '?'}ref=${ref}`;

  const pages: PartnerLink[] = [
    { title: 'หน้าแรก Buildabond', sub: 'ภาพรวมแบรนด์และสินค้าทั้งหมด', url: link('/') },
    { title: 'สินค้าทั้งหมด', sub: `${products.length} รายการ`, url: link('/shop') },
    ...SHOP_FILTERS.map((f) => ({ f, n: products.filter((p) => f.cats.includes(p.cat)).length }))
      .filter(({ n }) => n > 0)
      .map(({ f, n }) => ({ title: f.label, sub: `${n} รายการ`, url: link(`/shop?cat=${f.id}`) })),
    { title: 'Customised Size', sub: 'Jump Box / Platform สั่งทำตามขนาด', url: link('/custom') },
  ];
  const items: PartnerLink[] = products.map((p) => ({
    title: p.name,
    sub: [p.th, p.priceLabel].filter(Boolean).join(' · '),
    img: p.detail.gallery?.[0]?.src || p.img,
    url: link(`/products/${p.slug}`),
    group: SHOP_FILTERS.find((f) => f.cats.includes(p.cat))?.label ?? '',
  }));

  return (
    <PartnerPage
      code={code.code}
      name={code.affiliate}
      discount={code.value > 0 ? discountLabel(code) : ''}
      minSubtotal={code.minSubtotal}
      commission={commissionSummary(code)}
      total={code.kind === 'percent' && !(code.commissionTiers ?? []).length ? `${Math.round((code.value + code.commissionPercent) * 100) / 100}%` : ''}
      problem={code.active ? codeProblem(code, Number.MAX_SAFE_INTEGER) : 'codeInvalid'}
      pages={pages}
      items={items}
    />
  );
}
