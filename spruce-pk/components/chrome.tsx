import Link from 'next/link';
import { Bookmark, House, Plus, Search, UserRound } from 'lucide-react';
import { SiteHeader, type TopRate } from './site-header';
import { SocialIcon } from './icons';
import { footerHrefs, getDictionary, type Locale } from '@/lib/i18n';
import { nav, primaryNav } from '@/lib/nav';
import { cities } from '@/lib/cities';
import { formatPKR, getRateItem, getRates } from '@/lib/rates';
import { site } from '@/lib/site';

function topRates(): Record<string, TopRate[]> {
  const out: Record<string, TopRate[]> = {};
  for (const r of getRates()) {
    const item = getRateItem(r.item);
    if (!item || r.price === undefined) continue;
    (out[r.city] ??= []).push({
      name: item.name.replace(/ \(.*\)$/, ''),
      text: `${formatPKR(r.price)}/${r.unit}`,
      href: `/rates/${r.city}/${r.item}`,
      sample: r.sample,
    });
  }
  return out;
}

export function Header({ locale = 'en' }: { locale?: Locale }) {
  const t = getDictionary(locale);
  return (
    <SiteHeader
      locale={locale}
      t={{ top: t.top, header: t.header, nav: t.nav, skip: t.skip }}
      nav={nav}
      primary={primaryNav.map((n) => n.slug)}
      cities={cities}
      ratesByCity={topRates()}
    />
  );
}

export function Footer({ locale = 'en' }: { locale?: Locale }) {
  const t = getDictionary(locale);
  const socials = (['facebook', 'instagram', 'linkedin', 'youtube'] as const).map((name) => ({ name, href: site.social[name] }));
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <Link className="logo" href={locale === 'ur' ? '/ur' : '/'} aria-label="Spruce.pk — home">
              <img src="/brand/logo.webp" srcSet="/brand/logo.webp 1x, /brand/logo@2x.webp 2x" width={128} height={42} alt="Spruce.pk" loading="lazy" />
            </Link>
            <p>{t.footer.about}</p>
            <div className="socials">
              {socials.map((s) =>
                s.href ? (
                  <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`Spruce.pk on ${s.name}`}>
                    <SocialIcon name={s.name} />
                  </a>
                ) : (
                  /* No profile URL configured yet: show the mark without a dead link. */
                  <span key={s.name} title={`${s.name} profile not set`} aria-hidden="true">
                    <SocialIcon name={s.name} />
                  </span>
                ),
              )}
            </div>
          </div>
          <nav className="footer-cols" aria-label="Footer">
            {t.footer.cols.map((col, ci) => (
              <div key={col.title}>
                <h3>{col.title}</h3>
                <ul>
                  {col.links.map((label, li) => (
                    <li key={label}><Link href={footerHrefs[ci][li]}>{label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Spruce.pk. {t.footer.rights}</span>
          {site.demoContent && <span className="note">{t.footer.demo}</span>}
        </div>
      </div>
    </footer>
  );
}

export function BottomNav({ locale = 'en' }: { locale?: Locale }) {
  const t = getDictionary(locale).bottom;
  return (
    <nav className="bottomnav" aria-label="Quick">
      <Link href={locale === 'ur' ? '/ur' : '/'}><House size={21} aria-hidden="true" />{t.home}</Link>
      <Link href="/search"><Search size={21} aria-hidden="true" />{t.search}</Link>
      <Link className="post" href="/post-listing"><span className="ico"><Plus size={24} aria-hidden="true" /></span>{t.post}</Link>
      <Link href="/saved"><Bookmark size={21} aria-hidden="true" />{t.saved}</Link>
      <Link href="/login"><UserRound size={21} aria-hidden="true" />{t.account}</Link>
    </nav>
  );
}
