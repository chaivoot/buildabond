import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ACTIVITY_SECTIONS, isActivitySection, sectionInfo } from '../../../../data/activities';
import { LOCALES, type Locale } from '../../../../i18n/config';
import { localizeArticle } from '../../../../lib/articleText';
import { pageMeta } from '../../../../lib/seo';
import { listArticles } from '../../../../server/articles';
import { ActivitySectionView } from '../../../../views/ActivitiesPages';

type Props = { params: Promise<{ lang: Locale; section: string }> };

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => ACTIVITY_SECTIONS.map((s) => ({ lang, section: s.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, section } = await params;
  if (!isActivitySection(section)) return {};
  const s = sectionInfo(section);
  return pageMeta(lang, `/activities/${section}`, { title: s.label, description: lang === 'th' ? `${s.th} · Activities with your dogs` : s.en });
}

export default async function Page({ params }: Props) {
  const { lang, section } = await params;
  if (!isActivitySection(section)) notFound();
  const articles = (await listArticles({ section, publishedOnly: true })).map((a) => localizeArticle(a, lang));
  return <ActivitySectionView lang={lang} section={section} articles={articles} />;
}
