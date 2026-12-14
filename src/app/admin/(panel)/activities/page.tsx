import { listArticles } from '../../../../server/articles';
import { ArticlesAdmin } from '../../../../views/admin/ArticlesAdmin';

export default async function Page() {
  return <ArticlesAdmin articles={await listArticles()} />;
}
