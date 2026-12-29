'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ACTIVITY_SECTIONS } from '../data/activities';
import { SOCIAL } from '../data/social';
import { css } from '../data/style';
import { useI18n } from '../i18n/LocaleProvider';

/** Credit links look like the text around them. */
const plainLink = { color: 'inherit', textDecoration: 'none', cursor: 'text' } as const;

export function SiteFooter() {
  const { t } = useI18n();
  const f = t.footer;
  // The credit links out from the home page only ("Website" → fundamental.co.th, หมาสนุก → dogsanook.com); elsewhere it's plain text.
  const path = usePathname() ?? '/';
  const isHome = (path.replace(/^\/(en|th)(?=\/|$)/, '') || '/') === '/';
  return (
    <footer className="on-dark">
      <div className="container" style={{ paddingTop: 72, paddingBottom: 40, paddingInline: 20 }}>
        <p className="display" lang="en" style={{ fontSize: 'clamp(34px, 7vw, 64px)', lineHeight: 1.1, letterSpacing: 0 }}>
          Build a Bond.
          <br />
          Move, Play &amp; Grow Together.
        </p>
        <div className="auto-grid footer-cols" style={css({ '--min': '150px', '--gap': '28px', marginTop: 48, fontSize: 15 })}>
          <div className="footer-col">
            <p>{f.products}</p>
            <Link href="/shop?cat=sb">Fitness Equipments</Link>
            <Link href="/shop?cat=play">Tug &amp; Interactive Toys</Link>
            <Link href="/shop?cat=other">Others</Link>
            <Link href="/custom">Customised Size</Link>
          </div>
          <div className="footer-col">
            <p>{f.activities}</p>
            {ACTIVITY_SECTIONS.map((s) => <Link key={s.id} href={`/activities/${s.id}`}>{s.label}</Link>)}
          </div>
          <div className="footer-col">
            <p>{f.help}</p>
            <Link href="/track">{f.track}</Link>
            <Link href="/products/place-board#faq">{f.shipping}</Link>
            <Link href="/business">{f.business}</Link>
            <Link href="/privacy">{f.privacy}</Link>
          </div>
          <div className="footer-col">
            <p>{f.contact}</p>
            <a href={SOCIAL.line} target="_blank" rel="noopener noreferrer">LINE</a>
            <a href={SOCIAL.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>
            <a href={SOCIAL.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
          </div>
        </div>
        <p style={{ marginTop: 48, fontSize: 13, color: 'var(--on-dark-3)' }}>© 2026 Buildabond Active Play &amp; Fitness{' '}
          {/* Kept on one line so the name never splits mid-word on narrow screens. */}
          <span style={{ whiteSpace: 'nowrap' }}>
            · {isHome ? <a href="https://fundamental.co.th" target="_blank" rel="noopener" style={plainLink}>{f.creditSite}</a> : f.creditSite}
            {f.creditBy}{' '}
            {isHome ? (
              <a href="https://dogsanook.com" target="_blank" rel="noopener" style={plainLink}>
                หมาสนุก
              </a>
            ) : (
              'หมาสนุก'
            )}
          </span>
        </p>
      </div>
    </footer>
  );
}
