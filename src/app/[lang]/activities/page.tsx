import type { Metadata } from 'next';
import type { Locale } from '../../../i18n/config';
import { getDict } from '../../../i18n';
import { localizeArticle } from '../../../lib/articleText';
import { pageMeta } from '../../../lib/seo';
import { listArticles } from '../../../server/articles';
import { ActivitiesOverview } from '../../../views/ActivitiesPages';

type Props = { params: Promise<{ lang: Locale }> };

/** Rebuilt when an article is saved in the admin; hourly as well, so scheduled articles appear on time. */
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const t = getDict(lang).meta;
  return pageMeta(lang, '/activities', { title: t.activities, description: t.activitiesDescription });
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  const articles = (await listArticles({ publishedOnly: true })).map((a) => localizeArticle(a, lang));
  return <ActivitiesOverview lang={lang} articles={articles} />;
}
