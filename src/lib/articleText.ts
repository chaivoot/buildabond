import type { Locale } from '../i18n/config';
import type { Article } from './types';

/** The article in the visitor's language; English falls back to Thai field by field. */
export function localizeArticle(a: Article, lang: Locale) {
  const en = lang === 'en';
  return {
    ...a,
    title: (en && a.titleEn.trim()) || a.title,
    excerpt: (en && a.excerptEn.trim()) || a.excerpt,
    body: (en && a.bodyEn.trim()) || a.body,
  };
}
export type LocalArticle = ReturnType<typeof localizeArticle>;

export const articleDate = (iso: string, lang: Locale) =>
  new Date(iso).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Bangkok' });

/** Published and not scheduled for later. */
export const isLiveArticle = (a: Article) => a.published && new Date(a.publishedAt).getTime() <= Date.now();
