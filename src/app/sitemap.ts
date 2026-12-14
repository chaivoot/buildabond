import type { MetadataRoute } from 'next';
import { SITE } from '../data/site';
import { LOCALES } from '../i18n/config';
import { ACTIVITY_SECTIONS } from '../data/activities';
import { listArticles } from '../server/articles';
import { isSellable, listProducts } from '../server/products';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const articles = await listArticles({ publishedOnly: true }).catch(() => []);
  const paths = [
    '', '/shop', '/custom', '/business', '/privacy', '/activities',
    ...ACTIVITY_SECTIONS.map((s) => `/activities/${s.id}`),
    ...articles.map((a) => `/activities/${a.section}/${a.slug}`),
    ...(await listProducts()).filter(isSellable).map((p) => `/products/${p.slug}`),
  ];
  return paths.map((p) => ({
    url: `${SITE.url}/en${p}`,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `${SITE.url}/${l}${p}`])) },
  }));
}
