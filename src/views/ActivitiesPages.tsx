import Link from 'next/link';
import { ArticleBody } from '../components/ArticleBody';
import { SiteHeader } from '../components/SiteHeader';
import { ACTIVITY_SECTIONS, sectionInfo, type ActivitySection } from '../data/activities';
import type { Locale } from '../i18n/config';
import { getDict } from '../i18n';
import { articleDate, type LocalArticle } from '../lib/articleText';
import './ActivitiesPages.css';

/* Server components: the pages get the language from the route, so no client hooks are needed here. */

function Card({ a, lang }: { a: LocalArticle; lang: Locale }) {
  return (
    <Link href={`/activities/${a.section}/${a.slug}`} className="act-card">
      <div className="act-card__media">
        {/* Covers are admin uploads (Blob storage or inline), so a plain img is used. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {a.cover ? <img src={a.cover} alt="" loading="lazy" /> : <span aria-hidden="true">{sectionInfo(a.section).label}</span>}
      </div>
      <div className="act-card__body">
        <p className="small">{articleDate(a.publishedAt, lang)}</p>
        <h3>{a.title}</h3>
        {a.excerpt && <p className="body">{a.excerpt}</p>}
      </div>
    </Link>
  );
}

function Grid({ items, lang }: { items: LocalArticle[]; lang: Locale }) {
  return (
    <div className="act-grid">
      {items.map((a) => <Card key={a.id} a={a} lang={lang} />)}
    </div>
  );
}

function SectionTabs({ current, lang }: { current?: ActivitySection; lang: Locale }) {
  const t = getDict(lang).nav;
  return (
    <nav aria-label={t.activitiesTitle} className="act-tabs">
      <Link href="/activities" className="chip" aria-current={!current ? 'page' : undefined}>{t.allActivities}</Link>
      {ACTIVITY_SECTIONS.map((s) => (
        <Link key={s.id} href={`/activities/${s.id}`} className="chip" aria-current={current === s.id ? 'page' : undefined}>{s.label}</Link>
      ))}
    </nav>
  );
}

export function ActivitiesOverview({ lang, articles }: { lang: Locale; articles: LocalArticle[] }) {
  const a = getDict(lang).activities;
  return (
    <>
      <SiteHeader />
      <main className="container act-page">
        <p className="eyebrow">{lang === 'th' ? a.sub : 'Activities'}</p>
        <h1 className="display" lang="en">{a.title}</h1>
        <p className="lead act-lead">{a.lead}</p>
        <SectionTabs lang={lang} />
        {ACTIVITY_SECTIONS.map((s) => {
          const items = articles.filter((x) => x.section === s.id);
          return (
            <section key={s.id} className="act-section" aria-labelledby={`act-${s.id}`}>
              <div className="act-section__head">
                <div>
                  <h2 id={`act-${s.id}`} className="title title--sm" lang="en">{s.label}</h2>
                  <p className="body" style={{ marginTop: 4 }}>{lang === 'th' ? s.th : s.en}</p>
                </div>
                <Link href={`/activities/${s.id}`} className="act-more">{a.viewAll} →</Link>
              </div>
              {items.length ? <Grid items={items.slice(0, 3)} lang={lang} /> : <p className="act-empty">{a.empty}</p>}
            </section>
          );
        })}
      </main>
    </>
  );
}

export function ActivitySectionView({ lang, section, articles }: { lang: Locale; section: ActivitySection; articles: LocalArticle[] }) {
  const a = getDict(lang).activities;
  const s = sectionInfo(section);
  return (
    <>
      <SiteHeader />
      <main className="container act-page">
        <p className="eyebrow"><Link href="/activities" lang="en">{a.title}</Link></p>
        <h1 className="display" lang="en">{s.label}</h1>
        <p className="lead act-lead">{lang === 'th' ? s.th : s.en}</p>
        <SectionTabs current={section} lang={lang} />
        <p className="small" style={{ marginTop: 18 }}>{a.count(articles.length)}</p>
        {articles.length ? <Grid items={articles} lang={lang} /> : <p className="act-empty">{a.empty}</p>}
      </main>
    </>
  );
}

export function ArticleView({ lang, article, more }: { lang: Locale; article: LocalArticle; more: LocalArticle[] }) {
  const a = getDict(lang).activities;
  const s = sectionInfo(article.section);
  return (
    <>
      <SiteHeader />
      <main className="act-page">
        <article className="container container--narrow">
          <nav aria-label="breadcrumb" className="small act-crumbs">
            <Link href="/activities" lang="en">Activities</Link> / <Link href={`/activities/${s.id}`} lang="en">{s.label}</Link>
          </nav>
          <h1 className="act-title">{article.title}</h1>
          <p className="small" style={{ marginTop: 10 }}>{articleDate(article.publishedAt, lang)}</p>
          {article.excerpt && <p className="lead" style={{ marginTop: 16 }}>{article.excerpt}</p>}
          {article.cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={article.cover} alt="" className="act-cover" />
          )}
          <ArticleBody source={article.body} title={article.title} />
          <p style={{ marginTop: 40 }}>
            <Link href="/shop" className="btn btn--outline">{a.shopCta}</Link>
          </p>
        </article>
        {more.length > 0 && (
          <section className="container act-section" aria-labelledby="act-more">
            <h2 id="act-more" className="title title--sm">{a.more}</h2>
            <Grid items={more} lang={lang} />
          </section>
        )}
      </main>
    </>
  );
}
