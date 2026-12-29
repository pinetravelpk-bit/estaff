'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useEffect, useRef, useState } from 'react';
import { ChevronDown, CircleHelp, MapPin, Menu, Plus, Search, Tag, UserRound, X } from 'lucide-react';
import type { NavMain } from '@/lib/nav';
import type { Dictionary, Locale } from '@/lib/i18n';
import type { City } from '@/lib/cities';
import { useCity } from './use-city';

export type TopRate = { name: string; text: string; href: string; sample: boolean };

type Props = {
  locale: Locale;
  t: Pick<Dictionary, 'top' | 'header' | 'nav' | 'skip'>;
  /** All main sections (drawer). */
  nav: NavMain[];
  /** Slugs shown in the desktop row, in design order. */
  primary: string[];
  cities: City[];
  ratesByCity: Record<string, TopRate[]>;
};

/** Sections drawn as plain links (no dropdown) in the approved design. */
const PLAIN = new Set(['reviews', 'deals', 'b2b']);
/** Lower-priority links hidden first when the row gets tight. */
const HIDE_LG = new Set(['b2b', 'classifieds']);

export function SiteHeader({ locale, t, nav, primary, cities, ratesByCity }: Props) {
  const [city, setCity] = useCity();
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const home = locale === 'ur' ? '/ur' : '/';

  useEffect(() => {
    setOpen(null);
    setDrawer(false);
  }, [pathname]);

  useEffect(() => {
    if (!open && !drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(null);
        setDrawer(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, drawer]);

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawer]);

  const schedule = (slug: string | null, delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(slug), delay);
  };

  const cityName = cities.find((c) => c.slug === city)?.name ?? 'Islamabad';
  const rates = ratesByCity[city] ?? [];
  const primaryNav = primary.map((slug) => nav.find((n) => n.slug === slug)!).filter(Boolean);
  const active = open ? nav.find((n) => n.slug === open) : undefined;

  return (
    <>
      <a className="skip-link" href="#main">{t.skip}</a>

      <div className="topbar">
        <div className="container topbar-inner">
          <div className="topbar-group">
            <Link className="topbar-item" href="/cities">
              <MapPin size={14} aria-hidden="true" /> {t.top.country} <ChevronDown size={13} aria-hidden="true" />
            </Link>
            <span className="topbar-sep" aria-hidden="true" />
            <label className="topbar-select">
              <span>{t.top.city}:</span>
              <select aria-label={t.top.city} value={city} onChange={(e) => setCity(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
              <ChevronDown className="chev" size={13} aria-hidden="true" />
            </label>
          </div>

          <div className="topbar-rates" aria-label={t.top.rates}>
            <strong>{t.top.rates}</strong>
            {rates.length > 0 ? (
              rates.slice(0, 3).map((r, i) => (
                <Fragment key={r.name}>
                  {i > 0 && <span className={`topbar-sep rate r${i + 1}`} aria-hidden="true" />}
                  <Link className={`rate r${i + 1}`} href={r.href} title={r.sample ? 'Sample figure for design preview — not a verified rate' : undefined}>
                    {r.name} <b>{r.text}</b>
                  </Link>
                </Fragment>
              ))
            ) : (
              <Link href={`/rates/${city}`}>{t.top.noRates} ({cityName}) · {t.top.viewRates}</Link>
            )}
          </div>

          <div className="topbar-group">
            <label className="topbar-select hide-sm">
              <select
                aria-label={t.top.language}
                value={locale}
                onChange={(e) => router.push(e.target.value === 'ur' ? '/ur' : '/')}
              >
                <option value="en">English</option>
                <option value="ur">اردو</option>
              </select>
              <ChevronDown className="chev" size={13} aria-hidden="true" />
            </label>
            <span className="topbar-sep hide-sm" aria-hidden="true" />
            {locale === 'ur' ? (
              <Link className="topbar-item" href="/" lang="en" hrefLang="en">English</Link>
            ) : (
              <Link className="topbar-item urdu" href="/ur" lang="ur" hrefLang="ur">اردو</Link>
            )}
            <span className="topbar-sep" aria-hidden="true" />
            <Link className="topbar-item" href="/help">
              <CircleHelp size={15} aria-hidden="true" /> {t.top.help}
            </Link>
          </div>
        </div>
      </div>

      <header className="header" onMouseLeave={() => schedule(null, 180)}>
        <div className="container header-main">
          <button type="button" className="header-burger" aria-label={t.header.menu} aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <Menu size={22} aria-hidden="true" />
          </button>
          <Link className="logo" href={home} aria-label="Spruce.pk — home">
            <img src="/brand/logo.webp" srcSet="/brand/logo.webp 1x, /brand/logo@2x.webp 2x" width={141} height={46} alt="Spruce.pk" />
          </Link>

          <form className="header-search" action="/search" role="search">
            <label className="loc">
              <MapPin size={16} aria-hidden="true" />
              <select name="city" aria-label={t.header.location} defaultValue="">
                <option value="">{t.header.allPakistan}</option>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
              <ChevronDown className="chev" size={14} aria-hidden="true" />
            </label>
            <input type="search" name="q" placeholder={t.header.searchPlaceholder} aria-label={t.header.search} autoComplete="off" />
            <button type="submit" aria-label={t.header.search}>
              <Search size={20} aria-hidden="true" />
            </button>
          </form>

          <div className="header-actions">
            <Link className="btn btn-outline" href="/login">
              <UserRound size={19} aria-hidden="true" /> {t.header.login}
            </Link>
            <Link className="btn btn-primary" href="/post-listing" aria-label={t.header.post}>
              <Plus size={20} aria-hidden="true" /> <span className="post-label">{t.header.post}</span>
            </Link>
          </div>
        </div>

        <nav className="navrow" aria-label="Main">
          <div className="container navrow-inner">
            <button type="button" className="nav-burger" aria-label={t.header.menu} aria-expanded={drawer} onClick={() => setDrawer(true)}>
              <Menu size={20} aria-hidden="true" />
            </button>
            <ul className="nav-list">
              {primaryNav.map((m) => {
                const label = t.nav[m.slug] ?? m.label;
                const cls = `nav-link${m.slug === 'deals' ? ' deals' : ''}`;
                const li = HIDE_LG.has(m.slug) ? 'hide-lg' : undefined;
                if (PLAIN.has(m.slug)) {
                  return (
                    <li key={m.slug} className={li} onMouseEnter={() => schedule(null, 120)}>
                      <Link className={cls} href={m.href}>
                        {m.slug === 'deals' && <Tag size={16} aria-hidden="true" fill="currentColor" stroke="#fff" />}
                        {label}
                      </Link>
                    </li>
                  );
                }
                return (
                  <li key={m.slug} className={li} onMouseEnter={() => schedule(m.slug, 90)}>
                    <button
                      type="button"
                      className={cls}
                      aria-expanded={open === m.slug}
                      aria-controls="mega-panel"
                      onClick={() => {
                        if (timer.current) clearTimeout(timer.current);
                        setOpen(open === m.slug ? null : m.slug);
                      }}
                    >
                      {label} <ChevronDown className="chev" size={14} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        {active && (
          <div className="mega" id="mega-panel" role="region" aria-label={t.nav[active.slug] ?? active.label} onMouseEnter={() => timer.current && clearTimeout(timer.current)}>
            <div className="container mega-inner">
              <div className={`mega-cols${active.groups.length > 3 ? ' dense' : ''}${active.groups.length === 1 ? ' single' : ''}`}>
                {active.groups.map((g) => (
                  <div className="mega-col" key={g.slug}>
                    <h3><Link href={g.href}>{g.label}</Link></h3>
                    <ul>
                      {g.items.map((i) => (
                        <li key={i.href}><Link href={i.href}>{i.label}</Link></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <aside className="mega-aside">
                <h4>{t.nav[active.slug] ?? active.label}</h4>
                <p>{active.blurb}</p>
                <Link className="btn btn-light" href={active.href}>
                  {t.header.browseAll} <ChevronDown size={16} style={{ transform: 'rotate(-90deg)' }} className="flip-rtl" aria-hidden="true" />
                </Link>
              </aside>
            </div>
          </div>
        )}
      </header>
      {active && <div className="mega-backdrop" onClick={() => setOpen(null)} aria-hidden="true" />}

      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} aria-hidden="true" />
          <div className="drawer" role="dialog" aria-modal="true" aria-label={t.header.menu}>
            <div className="drawer-head">
              <Link className="logo" href={home} aria-label="Spruce.pk — home">
                <img src="/brand/logo.webp" width={110} height={36} alt="Spruce.pk" />
              </Link>
              <button type="button" className="drawer-close" aria-label={t.header.close} onClick={() => setDrawer(false)} autoFocus>
                <X size={22} aria-hidden="true" />
              </button>
            </div>
            <div className="drawer-body">
              {nav.map((m) => (
                <details key={m.slug}>
                  <summary>
                    {t.nav[m.slug] ?? m.label} <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <div className="drawer-group">
                    <Link className="drawer-all" href={m.href}>{t.header.browseAll}: {t.nav[m.slug] ?? m.label}</Link>
                    {m.groups.map((g) => (
                      <div key={g.slug}>
                        <h4>{g.label}</h4>
                        {g.items.map((i) => (
                          <Link key={i.href} href={i.href}>{i.label}</Link>
                        ))}
                      </div>
                    ))}
                  </div>
                </details>
              ))}
            </div>
            <div className="drawer-foot">
              <Link className="btn btn-outline" href="/login">{t.header.login}</Link>
              <Link className="btn btn-primary" href="/post-listing">{t.header.post}</Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}
