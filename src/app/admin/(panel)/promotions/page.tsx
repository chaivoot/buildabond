import { listPromotions } from '../../../../server/promotions';
import { listProducts } from '../../../../server/products';
import { PromotionsAdmin } from '../../../../views/admin/PromotionsAdmin';

export default async function Page() {
  const [promotions, products] = await Promise.all([listPromotions(), listProducts({ includeHidden: true })]);
  return <PromotionsAdmin promotions={promotions} products={products.filter((p) => !p.custom).map((p) => ({ slug: p.slug, name: p.name, price: p.detail.sizes?.[0]?.price ?? p.price }))} />;
}
