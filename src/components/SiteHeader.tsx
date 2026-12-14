'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCart } from '../context/CartContext';
import { ACTIVITY_SECTIONS } from '../data/activities';
import { LANG_COOKIE } from '../i18n/config';
import { useI18n } from '../i18n/LocaleProvider';
import { BagIcon } from './Icons';
import { Logo } from './Logo';
import './SiteHeader.css';

/** TH / EN switch. URLs don't carry the language, so it's stored in a cookie and the page reloads. */
export function LangToggle() {
  const { lang, t } = useI18n();
  const next = lang === 'th' ? 'en' : 'th';
  const switchLang = () => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
  };
  return (
    <button type="button" className="site-header__lang" aria-label={t.common.switchLang} lang={next} onClick={switchLang}>
      <span data-on={lang === 'th'}>TH</span> / <span data-on={lang === 'en'}>EN</span>
    </button>
  );
}

type MenuId = 'activities' | 'shop';
interface MenuLink { to: string; label: string; sub: string; active: boolean }

/**
 * The storefront header, the same on every page: logo, language, cart and the main menu.
 * The menu has two dropdowns (Activities, Shop) plus For Business and Track. The dropdown panel sits
 * below the menu bar (not inside it) because the bar scrolls sideways on phones and would clip it.
 * It stays at the top while scrolling (height: --header-full in global.css).
 * `extra` adds a page-specific action next to the cart (e.g. "Contact sales").
 * `activeCat` highlights a shop category (the shop page passes its current filter).
 */
export function SiteHeader({ extra, activeCat }: { extra?: ReactNode; activeCat?: string } = {}) {
  const { t, lang } = useI18n();
  const n = t.nav;
  const { count, openDrawer } = useCart();
  const path = usePathname() ?? '/';
  // Middleware serves /th/... and /en/... behind clean URLs; ignore an explicit prefix when matching.
  const current = path.replace(/^\/(en|th)(?=\/|$)/, '') || '/';
  const [open, setOpen] = useState<MenuId | null>(null);
  const ref = useRef<HTMLElement>(null);

  // Close on navigation, outside click and Escape.
  useEffect(() => setOpen(null), [path, activeCat]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(null);
        ref.current?.querySelector<HTMLButtonElement>(`[aria-controls="menu-${open}"]`)?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const menus: Record<MenuId, { title: string; sub: string; all: { to: string; label: string }; links: MenuLink[]; active: boolean }> = {
    activities: {
      title: n.activitiesTitle,
      sub: n.activitiesSub,
      all: { to: '/activities', label: n.allActivities },
      links: ACTIVITY_SECTIONS.map((s) => ({ to: `/activities/${s.id}`, label: s.label, sub: lang === 'th' ? s.th : s.en, active: current.startsWith(`/activities/${s.id}`) })),
      active: current === '/activities' || current.startsWith('/activities/'),
    },
    shop: {
      title: n.shop,
      sub: n.shopSub,
      all: { to: '/shop', label: n.allProducts },
      links: [
        { to: '/shop?cat=sb', label: 'Fitness Equipments', sub: n.fitness, active: activeCat === 'sb' },
        { to: '/shop?cat=play', label: 'Tug & Interactive Toys', sub: n.toys, active: activeCat === 'play' },
        { to: '/shop?cat=other', label: 'Others', sub: n.other, active: activeCat === 'other' },
        { to: '/custom', label: 'Customised Size', sub: n.custom, active: current === '/custom' },
      ],
      active: current === '/shop' || current === '/custom' || current.startsWith('/products/'),
    },
  };
  const menu = open ? menus[open] : null;
  const toggle = (id: MenuId) => setOpen((o) => (o === id ? null : id));

  return (
    <header className="site-header" ref={ref}>
      <div className="container site-header__bar">
        <Logo />
        <LangToggle />
        {extra}
        <button type="button" className="icon-btn" aria-label={t.common.cartAria(count)} onClick={openDrawer}>
          <BagIcon />
          {count > 0 && <span className="site-header__badge">{count}</span>}
        </button>
      </div>
      <nav aria-label={n.main} className="container site-header__nav">
        {(['activities', 'shop'] as const).map((id) => (
          <button
            key={id}
            type="button"
            className="site-header__menu-btn"
            aria-expanded={open === id}
            aria-controls={`menu-${id}`}
            data-active={menus[id].active}
            onClick={() => toggle(id)}
          >
            {id === 'activities' ? n.activities : n.shop}
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          </button>
        ))}
        <Link href="/business" aria-current={current === '/business' ? 'page' : undefined}>{t.common.navBusiness}</Link>
        <Link href="/track" aria-current={current === '/track' ? 'page' : undefined}>{t.common.navTrack}</Link>
      </nav>
      {menu && open && (
        <div id={`menu-${open}`} className="site-header__panel">
          <div className="container site-header__panel-inner">
            <div className="site-header__panel-head">
              <p className="site-header__panel-title">{menu.title}</p>
              <p className="small">{menu.sub}</p>
              <Link href={menu.all.to} className="site-header__panel-all" onClick={() => setOpen(null)}>{menu.all.label} →</Link>
            </div>
            <ul className="site-header__panel-links">
              {menu.links.map((l) => (
                <li key={l.to}>
                  <Link href={l.to} aria-current={l.active ? 'page' : undefined} onClick={() => setOpen(null)}>
                    <span lang="en">{l.label}</span>
                    <small>{l.sub}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}
