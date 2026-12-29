import Link from 'next/link';
import { ArrowRight, ChevronRight, House, Image as ImageIcon, MapPin, Plus, Scale, Store } from 'lucide-react';
import { HeroSearch } from './hero-search';
import { HomeCalculator } from './home-calculator';
import { Icon, type IconName } from './icons';
import type { Dictionary } from '@/lib/i18n';
import { majorCities } from '@/lib/cities';
import { sampleProducts, sampleProperties } from '@/lib/fixtures';
import { site } from '@/lib/site';

const Arrow = ({ size = 18 }: { size?: number }) => <ArrowRight size={size} className="flip-rtl" aria-hidden="true" />;

function SectionHead({ id, title, sub, more, href, large }: { id: string; title: string; sub: string; more?: string; href?: string; large?: boolean }) {
  return (
    <div className={`section-head${large ? ' large' : ''}`}>
      <div>
        <h2 id={id}>{title}</h2>
        <p>{sub}</p>
      </div>
      {more && href && (
        <Link className="more-link" href={href}>
          {more} <Arrow />
        </Link>
      )}
    </div>
  );
}

function Photo({ src, alt = '', w, h, eager }: { src: string; alt?: string; w: number; h: number; eager?: boolean }) {
  return <img src={src} alt={alt} width={w} height={h} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
}

/** Architectural line drawing that fades out of the green side of the hero, as in the design. */
function HeroSketch() {
  return (
    <svg className="hero-sketch" viewBox="0 0 300 380" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true" preserveAspectRatio="xMaxYMid meet">
      <path d="M40 330V150l90-34 130 26v188" />
      <path d="M40 150l90 30v150M130 180l130-38M130 116v64" />
      <path d="M70 100l80-30 120 22v50M70 100v60M150 70v48M70 100l80 26 120-34" />
      <path d="M52 200h60v44H52zM52 262h60v52H52zM82 200v44M82 262v52" />
      <path d="M150 196l92-26v48l-92 22zM150 258l92-20v84h-92zM196 184v46M196 246v76" />
      <path d="M20 330h270M30 344h240M130 240l-90-24M40 240l90 22 130-30" />
      <path d="M96 70V40M96 40l54-18 60 12M150 22v48" strokeDasharray="3 4" />
    </svg>
  );
}

/** Flat illustration for the "Ask the community" tile (the design uses an illustration, not a photo). */
function CommunityArt() {
  return (
    <div className="illus">
      <svg viewBox="0 0 420 164" preserveAspectRatio="xMidYMid slice" role="img" aria-label="">
        <rect width="420" height="164" fill="#d9eee1" />
        <g fill="#a9d6ba">
          <path d="M34 164c-6-40 8-74 34-96-2 36-8 66-18 96z" />
          <path d="M8 164c2-28 14-48 30-58 0 26-6 44-14 58z" />
          <path d="M392 164c6-36-4-66-26-88 0 34 6 62 14 88z" />
          <path d="M416 164c-2-24-10-40-22-50 0 22 4 38 10 50z" />
        </g>
        <g>
          <rect x="176" y="10" width="78" height="40" rx="14" fill="#087d49" />
          <path d="M196 48l-6 14 18-14z" fill="#087d49" />
          <circle cx="200" cy="30" r="4" fill="#fff" /><circle cx="215" cy="30" r="4" fill="#fff" /><circle cx="230" cy="30" r="4" fill="#fff" />
          <rect x="268" y="22" width="52" height="30" rx="11" fill="#9ed3b3" />
          <path d="M304 50l8 12-18-12z" fill="#9ed3b3" />
        </g>
        <g>
          <circle cx="118" cy="78" r="20" fill="#f1c9a5" />
          <path d="M98 76c0-16 12-24 22-24 12 0 20 8 20 22-8-2-14-8-18-14-4 8-14 14-24 16z" fill="#102b20" />
          <path d="M104 86c4 12 24 12 28 0v8c-4 10-24 10-28 0z" fill="#102b20" />
          <path d="M70 164c2-38 22-58 48-58s46 20 48 58z" fill="#087d49" />
          <path d="M152 124l34-14 6 10-34 20z" fill="#087d49" />
          <circle cx="190" cy="114" r="8" fill="#f1c9a5" />
        </g>
        <g>
          <circle cx="238" cy="92" r="17" fill="#f6d3b3" />
          <path d="M218 96c-4-22 8-32 20-32s24 10 20 32c2 14 6 24 10 30h-60c4-6 8-16 10-30z" fill="#102b20" />
          <circle cx="238" cy="92" r="14" fill="#f6d3b3" />
          <path d="M224 88c4-10 22-12 28 0-6-4-22-4-28 0z" fill="#102b20" />
          <path d="M202 164c2-30 16-46 36-46s34 16 36 46z" fill="#f4ede2" />
        </g>
        <g>
          <circle cx="330" cy="80" r="19" fill="#c68e63" />
          <path d="M311 76c0-16 10-24 20-24s20 8 20 24c-6-8-34-8-40 0z" fill="#102b20" />
          <path d="M286 164c2-36 20-56 44-56s42 20 44 56z" fill="#16a66a" />
        </g>
      </svg>
    </div>
  );
}

type StripCard = { title: string; sub?: string; href: string; image: string; icon: IconName; amber?: boolean };

function StripCards({ items, variant, w, h, action }: { items: StripCard[]; variant: string; w: number; h: number; action?: string }) {
  return (
    <>
      {items.map((c) => (
        <article className={`card stack ${variant}`} key={c.title}>
          <div className="media">
            <Photo src={c.image} w={w} h={h} />
          </div>
          <div className="strip">
            <Icon name={c.icon} size={variant === 'ind' ? 30 : 34} strokeWidth={c.icon === 'plus' ? 3.2 : 1.8} className={`ico${c.amber ? ' amber' : ''}`} />
            <div className="txt">
              <h3>
                <Link className="card-link" href={c.href}>{c.title}</Link>
              </h3>
              {c.sub && <p className="sub">{c.sub}</p>}
            </div>
            {variant === 'ind' ? null : action ? (
              <span className="pill">{action} <Arrow size={16} /></span>
            ) : (
              <span className="arrow-btn"><Arrow /></span>
            )}
          </div>
        </article>
      ))}
    </>
  );
}

export function Home({ t }: { t: Dictionary }) {
  const demo = site.demoContent;
  const properties = demo ? sampleProperties : [];
  const products = demo ? sampleProducts : [];

  const entry: { href: string; icon: IconName }[] = [
    { href: '/construction', icon: 'hardhat' },
    { href: '/property', icon: 'house' },
    { href: '/companies', icon: 'building' },
    { href: '/shopping', icon: 'cart' },
    { href: '/compare', icon: 'scale' },
    { href: '/services', icon: 'tools' },
  ];
  const rateCards = [
    { slug: 'cement', image: '/images/rates/cement.webp' },
    { slug: 'steel', image: '/images/rates/steel.webp' },
    { slug: 'solar-panels', image: '/images/rates/solar.webp' },
  ];
  const industries: StripCard[] = [
    { ...t.industries.items[0], href: '/companies/information-technology', image: '/images/industry/technology.webp', icon: 'laptop' },
    { ...t.industries.items[1], href: '/companies/travel-and-tourism', image: '/images/industry/travel.webp', icon: 'plane' },
    { ...t.industries.items[2], href: '/companies/healthcare', image: '/images/industry/healthcare.webp', icon: 'plus' },
    { ...t.industries.items[3], href: '/companies/construction', image: '/images/industry/construction.webp', icon: 'hardhat', amber: true },
  ];
  const tools: { href: string; icon: IconName }[] = [
    { href: '/calculators/energy/solar-savings', icon: 'solar' },
    { href: '/calculators/construction/grey-structure', icon: 'bricks' },
    { href: '/calculators/land-finance/square-feet', icon: 'expand' },
    { href: '/calculators/land-finance/home-loan', icon: 'coins' },
  ];
  const pros: StripCard[] = [
    { ...t.pros.items[0], href: '/services/home-and-building/architects', image: '/images/pros/architect.webp', icon: 'compass' },
    { ...t.pros.items[1], href: '/services/home-and-building/contractors', image: '/images/pros/contractor.webp', icon: 'hardhat' },
    { ...t.pros.items[2], href: '/services/home-and-building/solar-installers', image: '/images/pros/solar-installer.webp', icon: 'solar' },
  ];
  const compare: StripCard[] = [
    { ...t.compare.items[0], href: '/compare/compare-and-track/phones', image: '/images/compare/smartphones.webp', icon: 'phone' },
    { ...t.compare.items[1], href: '/compare/compare-and-track/acs', image: '/images/compare/ac.webp', icon: 'ac' },
    { ...t.compare.items[2], href: '/shopping/home-and-lifestyle/furniture', image: '/images/compare/furniture.webp', icon: 'sofa' },
  ];
  const classifieds: StripCard[] = [
    { title: t.classifieds.items[0], href: '/classifieds/ads/furniture', image: '/images/classifieds/furniture.webp', icon: 'sofa' },
    { title: t.classifieds.items[1], href: '/classifieds/ads/tools', image: '/images/classifieds/tools.webp', icon: 'tools' },
    { title: t.classifieds.items[2], href: '/classifieds/ads/building-materials', image: '/images/classifieds/materials.webp', icon: 'bricks' },
  ];
  const businesses: StripCard[] = [
    { title: t.businesses.items[0], href: '/companies/hospitality', image: '/images/business/hotel.webp', icon: 'bed' },
    { title: t.businesses.items[1], href: '/companies/healthcare', image: '/images/business/healthcare.webp', icon: 'medical' },
    { title: t.businesses.items[2], href: '/companies/retail-and-wholesale', image: '/images/business/retail.webp', icon: 'bag' },
  ];
  const cityCards = ['islamabad', 'lahore', 'karachi', 'peshawar', 'faisalabad'];
  const guides: (StripCard & { art?: boolean })[] = [
    { ...t.guides.items[0], href: '/resources/learn-and-download/construction-guides', image: '/images/guide/first-home.webp', icon: 'book' },
    { ...t.guides.items[1], href: '/resources/learn-and-download/product-comparisons', image: '/images/guide/compare.webp', icon: 'scale' },
    { ...t.guides.items[2], href: '/community', image: '', icon: 'users', art: true },
  ];
  const compareHref: Record<string, string> = {
    mobiles: '/compare/compare-and-track/phones',
    solar: '/compare/compare-and-track/solar-panels',
    furniture: '/shopping/home-and-lifestyle/furniture',
  };

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-media">
          <img
            src="/images/hero-panorama.webp"
            srcSet="/images/hero-panorama-sm.webp 1086w, /images/hero-panorama.webp 2172w"
            sizes="100vw"
            width={2172}
            height={724}
            alt=""
            fetchPriority="high"
          />
        </div>
        <HeroSketch />
        <div className="container hero-inner">
          <div className="hero-copy">
            <h1 id="hero-title">
              <span>{t.hero.line1}</span>
              <span>{t.hero.line2}</span>
            </h1>
            <p className="hero-sub">{t.hero.sub}</p>
          </div>
          <HeroSearch t={t.hero} />
        </div>
      </section>

      <section className="section" style={{ paddingTop: 34 }} aria-label="Explore">
        <div className="container grid grid-6">
          {entry.map((e, i) => (
            <Link className="card entry" href={e.href} key={e.href}>
              <Icon name={e.icon} size={50} strokeWidth={1.7} className="ico" />
              <h3>{t.entry[i].title}</h3>
              <span className="sub">
                {t.entry[i].sub} <ChevronRight size={15} className="flip-rtl" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="rates-title">
        <div className="container">
          <SectionHead id="rates-title" title={t.rates.title} sub={t.rates.sub} more={t.rates.more} href="/rates" />
          <div className="grid grid-3">
            {rateCards.map((r, i) => {
              return (
                <article className="card rate-card" key={r.slug}>
                  <div className="media">
                    <Photo src={r.image} w={640} h={480} />
                  </div>
                  <div className="body">
                    <h3>
                      <Link className="card-link" href={`/rates/pakistan/${r.slug}`}>{t.rates.items[i].title}</Link>
                    </h3>
                    <p className="sub">{t.rates.items[i].spec}</p>
                    <span className="pill">{t.rates.cta} <Arrow size={16} /></span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {properties.length > 0 && (
        <section className="section" aria-labelledby="prop-title">
          <div className="container">
            <SectionHead id="prop-title" title={t.properties.title} sub={t.properties.sub} more={t.properties.more} href="/property" />
            <div className="grid grid-3">
              {properties.map((p) => (
                <article className="card stack prop" key={p.id}>
                  <div className="media">
                    <span className={`badge${p.purpose === 'rent' ? ' rent' : ''}`}>{p.purpose === 'rent' ? t.properties.rent : t.properties.sale}</span>
                    <Photo src={p.image} w={960} h={600} />
                  </div>
                  <div className="strip">
                    <div className="txt">
                      <h3>
                        <Link className="card-link" href={`/property/${p.purpose === 'rent' ? 'for-rent' : 'for-sale'}/${p.type}`}>{p.title}</Link>
                      </h3>
                      <p className="loc"><MapPin size={15} aria-hidden="true" /> {p.location}</p>
                    </div>
                    <span className="pill">{t.properties.cta} <Arrow size={16} /></span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="ind-title">
        <div className="container">
          <SectionHead id="ind-title" title={t.industries.title} sub={t.industries.sub} more={t.industries.more} href="/companies" />
          <div className="grid grid-4">
            <StripCards items={industries} variant="ind" w={800} h={400} />
          </div>
        </div>
      </section>

      {products.length > 0 && (
        <section className="section" aria-labelledby="shop-title">
          <div className="container">
            <SectionHead id="shop-title" title={t.shop.title} sub={t.shop.sub} more={t.shop.more} href="/shopping" />
            <div className="grid grid-3">
              {products.map((p) => (
                <article className="card shop-card" key={p.id}>
                  <div className="media">
                    <Photo src={p.image} w={600} h={600} />
                  </div>
                  <div className="body">
                    <h3>
                      <Link className="card-link" href={compareHref[p.category] ?? '/compare'}>
                        {p.title}
                        {p.titleLine2 && (<><br />{p.titleLine2}</>)}
                      </Link>
                    </h3>
                    <p className="sub">{p.spec}</p>
                    <span className="pill"><Scale size={18} aria-hidden="true" /> {t.shop.cta}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section band" aria-labelledby="dream-title">
        <div className="container">
          <SectionHead id="dream-title" title={t.dream.title} sub={t.dream.sub} large />
          <div className="dream">
            <div className="dream-media">
              <Photo src="/images/dream-home.webp" w={1600} h={900} />
              <div className="dream-actions">
                <Link className="btn btn-dark" href="/construction/house-plans">
                  <House size={24} aria-hidden="true" /> {t.dream.plans} <Arrow />
                </Link>
                <Link className="btn btn-light" href="/construction/interior-and-exterior">
                  <ImageIcon size={24} aria-hidden="true" /> {t.dream.inspiration} <Arrow />
                </Link>
              </div>
            </div>
            <HomeCalculator t={t.dream} cities={majorCities} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="tools-title">
        <div className="container">
          <SectionHead id="tools-title" title={t.tools.title} sub={t.tools.sub} more={t.tools.more} href="/calculators" />
          <div className="grid grid-4">
            {tools.map((tool, i) => (
              <Link className="card tool" href={tool.href} key={tool.href}>
                <Icon name={tool.icon} size={58} strokeWidth={1.6} className="ico" />
                <h3>{t.tools.items[i].title}</h3>
                <div className="row">
                  <p className="sub">{t.tools.items[i].sub}</p>
                  <Arrow size={20} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="pros-title">
        <div className="container">
          <SectionHead id="pros-title" title={t.pros.title} sub={t.pros.sub} />
          <div className="grid grid-3">
            <StripCards items={pros} variant="pro" w={960} h={520} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="cmp-title">
        <div className="container">
          <SectionHead id="cmp-title" title={t.compare.title} sub={t.compare.sub} />
          <div className="grid grid-3">
            <StripCards items={compare} variant="cmp" w={960} h={520} action={t.compare.cta} />
          </div>
          <div className="linkrow">
            <Link href="/reviews"><Icon name="chat" size={34} strokeWidth={1.8} /> <span>{t.compare.links.reviews}</span> <Arrow size={20} /></Link>
            <Link href="/resources/learn-and-download/product-comparisons"><Icon name="book" size={34} strokeWidth={1.8} /> <span>{t.compare.links.guides}</span> <Arrow size={20} /></Link>
            <Link href="/deals"><Icon name="tag" size={34} strokeWidth={1.8} /> <span>{t.compare.links.deals}</span> <Arrow size={20} /></Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="quote-title">
        <div className="container">
          <div className="banner">
            <div className="bg"><Photo src="/images/quote-banner.webp" w={1600} h={520} /></div>
            <div className="banner-body">
              <h2 id="quote-title">{t.quote.title}</h2>
              <p>{t.quote.sub}</p>
              <div className="actions">
                <Link className="btn btn-light" href="/quotes/new">{t.quote.cta} <Arrow /></Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="cls-title">
        <div className="container">
          <SectionHead id="cls-title" title={t.classifieds.title} sub={t.classifieds.sub} more={t.classifieds.more} href="/classifieds" />
          <div className="grid grid-3">
            <StripCards items={classifieds} variant="cls" w={960} h={520} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="biz-title">
        <div className="container">
          <SectionHead id="biz-title" title={t.businesses.title} sub={t.businesses.sub} more={t.businesses.more} href="/companies" />
          <div className="grid grid-3">
            <StripCards items={businesses} variant="cls" w={960} h={520} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="city-title">
        <div className="container">
          <SectionHead id="city-title" title={t.cities.title} sub={t.cities.sub} />
          <div className="grid grid-5">
            {cityCards.map((slug) => (
              <article className="card stack city" key={slug}>
                <div className="media"><Photo src={`/images/city/${slug}.webp`} w={640} h={440} /></div>
                <div className="strip">
                  <MapPin size={22} className="ico" fill="currentColor" stroke="#fff" aria-hidden="true" />
                  <h3><Link className="card-link" href={`/cities/${slug}`}>{t.cities.names[slug]}</Link></h3>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="guide-title">
        <div className="container">
          <SectionHead id="guide-title" title={t.guides.title} sub={t.guides.sub} />
          <div className="grid grid-3">
            {guides.map((g) => (
              <article className="card stack guide" key={g.title}>
                <div className="media">{g.art ? <CommunityArt /> : <Photo src={g.image} w={960} h={520} />}</div>
                <div className="strip">
                  <Icon name={g.icon} size={32} strokeWidth={1.8} className="ico" />
                  <div className="txt">
                    <h3><Link className="card-link" href={g.href}>{g.title}</Link></h3>
                    <p className="sub">{g.sub}</p>
                  </div>
                  <span className="arrow-btn" style={{ width: 34, height: 34 }}><Arrow size={16} /></span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="grow-title">
        <div className="container">
          <div className="banner grow">
            <div className="bg"><Photo src="/images/grow-banner.webp" w={1600} h={520} /></div>
            <div className="banner-body">
              <h2 id="grow-title">{t.grow.title}</h2>
              <p>{t.grow.sub}</p>
              <div className="actions">
                <Link className="btn btn-light" href="/post-listing?type=company"><Store size={24} aria-hidden="true" /> {t.grow.list} <Arrow /></Link>
                <Link className="btn btn-light" href="/post-listing"><Plus size={24} aria-hidden="true" /> {t.grow.post} <Arrow /></Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
