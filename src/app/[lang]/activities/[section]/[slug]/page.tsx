import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LOCALES, type Locale } from '../../../../../i18n/config';
import { isLiveArticle, localizeArticle } from '../../../../../lib/articleText';
import { pageMeta } from '../../../../../lib/seo';
import { getArticleBySlug, listArticles } from '../../../../../server/articles';
import { ArticleView } from '../../../../../views/ActivitiesPages';

type Props = { params: Promise<{ lang: Locale; section: string; slug: string }> };

export const revalidate = 3600;
/** New articles written in the admin render on first visit. */
export const dynamicParams = true;

export async function generateStaticParams() {
  const all = await listArticles({ publishedOnly: true }).catch(() => []);
  return LOCALES.flatMap((lang) => all.map((a) => ({ lang, section: a.section, slug: a.slug })));
}

async function load(section: string, slug: string) {
  const a = await getArticleBySlug(decodeURIComponent(slug));
  return a && a.section === section && isLiveArticle(a) ? a : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, section, slug } = await params;
  const raw = await load(section, slug);
  if (!raw) return {};
  const a = localizeArticle(raw, lang);
  const cover = a.cover && !a.cover.startsWith('data:') ? a.cover : undefined;
  return pageMeta(lang, `/activities/${a.section}/${a.slug}`, {
    title: a.title,
    description: a.excerpt || undefined,
    openGraph: { type: 'article', title: a.title, description: a.excerpt || undefined, images: cover ? [{ url: cover }] : undefined },
  });
}

export default async function Page({ params }: Props) {
  const { lang, section, slug } = await params;
  const raw = await load(section, slug);
  if (!raw) notFound();
  const more = (await listArticles({ section: raw.section, publishedOnly: true })).filter((x) => x.id !== raw.id).slice(0, 3);
  return <ArticleView lang={lang} article={localizeArticle(raw, lang)} more={more.map((m) => localizeArticle(m, lang))} />;
}
