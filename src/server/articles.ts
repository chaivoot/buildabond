import type { ActivitySection } from '../data/activities';
import type { Article } from '../lib/types';
import { sql } from './db';

interface Row {
  id: string; section: string; slug: string; title: string; title_en: string; excerpt: string; excerpt_en: string; cover: string;
  body: string; body_en: string; published: boolean; published_at: string | Date; updated_at: string | Date;
}
const fromRow = (r: Row): Article => ({
  id: r.id, section: r.section as ActivitySection, slug: r.slug, title: r.title, titleEn: r.title_en, excerpt: r.excerpt, excerptEn: r.excerpt_en,
  cover: r.cover, body: r.body, bodyEn: r.body_en, published: r.published,
  publishedAt: new Date(r.published_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString(),
});

/** Newest first. `publishedOnly` for the storefront (published and not scheduled for later). */
export async function listArticles(opts: { section?: ActivitySection; publishedOnly?: boolean } = {}): Promise<Article[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.section) {
    params.push(opts.section);
    where.push(`section = $${params.length}`);
  }
  if (opts.publishedOnly) where.push('published AND published_at <= now()');
  const rows = await sql<Row>(`SELECT * FROM articles ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY published_at DESC`, params);
  return rows.map(fromRow);
}

export async function getArticle(id: string): Promise<Article | null> {
  const rows = await sql<Row>(`SELECT * FROM articles WHERE id = $1`, [id]);
  return rows[0] ? fromRow(rows[0]) : null;
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const rows = await sql<Row>(`SELECT * FROM articles WHERE slug = $1`, [slug]);
  return rows[0] ? fromRow(rows[0]) : null;
}

export async function saveArticle(a: Article): Promise<void> {
  await sql(
    `INSERT INTO articles (id, section, slug, title, title_en, excerpt, excerpt_en, cover, body, body_en, published, published_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now())
     ON CONFLICT (id) DO UPDATE SET section = EXCLUDED.section, slug = EXCLUDED.slug, title = EXCLUDED.title, title_en = EXCLUDED.title_en,
       excerpt = EXCLUDED.excerpt, excerpt_en = EXCLUDED.excerpt_en, cover = EXCLUDED.cover, body = EXCLUDED.body, body_en = EXCLUDED.body_en,
       published = EXCLUDED.published, published_at = EXCLUDED.published_at, updated_at = now()`,
    [a.id, a.section, a.slug, a.title, a.titleEn, a.excerpt, a.excerptEn, a.cover, a.body, a.bodyEn, a.published, a.publishedAt],
  );
}

export async function removeArticleRow(id: string): Promise<void> {
  await sql(`DELETE FROM articles WHERE id = $1`, [id]);
}
