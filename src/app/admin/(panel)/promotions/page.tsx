import { listPromotions } from '../../../../server/promotions';
import { PromotionsAdmin } from '../../../../views/admin/PromotionsAdmin';

export default async function Page() {
  return <PromotionsAdmin promotions={await listPromotions()} />;
}
