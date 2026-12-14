import { notFound } from 'next/navigation';
import { isActivitySection, type ActivitySection } from '../../../../../data/activities';
import type { Article } from '../../../../../lib/types';
import { getArticle } from '../../../../../server/articles';
import { ArticleEditor } from '../../../../../views/admin/ArticleEditor';

const blank = (section: ActivitySection): Article => ({
  id: '', section, slug: '', title: '', titleEn: '', excerpt: '', excerptEn: '', cover: '', body: '', bodyEn: '',
  published: false, publishedAt: new Date().toISOString(), updatedAt: '',
});

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ section?: string }> }) {
  const [{ id }, { section }] = await Promise.all([params, searchParams]);
  if (id === 'new') return <ArticleEditor article={blank(section && isActivitySection(section) ? section : 'play-bond')} />;
  const article = await getArticle(id);
  if (!article) notFound();
  return <ArticleEditor article={article} />;
}
