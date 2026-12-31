import menu from './data/menu.json';
import industries from './data/industries.json';
import shopping from './data/shopping.json';

export type NavItem = { label: string; href: string };
export type NavGroup = { label: string; slug: string; href: string; items: NavItem[] };
export type NavMain = {
  label: string;
  slug: string;
  href: string;
  blurb: string;
  groups: NavGroup[];
};

const CALC_CATEGORY: Record<string, string> = {
  construction: 'construction',
  finishing: 'finishing',
  energy: 'energy',
  'land-and-finance': 'land-finance',
};

const BLURBS: Record<string, string> = {
  construction: 'Builders, house plans, interiors and project tools for every stage of your build.',
  calculators: 'Browser-based estimators for materials, budgets, energy, land and finance.',
  'market-rates': 'City-wise building material, solar and labour rates with source and date.',
  property: 'Homes, plots and commercial property for sale and rent across Pakistan.',
  companies: 'A directory of Pakistani businesses across every industry.',
  shopping: 'Products for your home, project and business from marketplace sellers.',
  compare: 'Compare specifications, seller prices and price history side by side.',
  reviews: 'Ratings and reviews of products, sellers, companies and services.',
  deals: 'Current offers, coupons and seasonal sales from sellers and brands.',
  b2b: 'Wholesale suppliers, manufacturers, RFQs and tenders for businesses.',
  services: 'Home, building and business service providers near you.',
  classifieds: 'Buy and sell materials, tools, furniture and equipment in your city.',
  jobs: 'Vacancies posted by companies listed on Spruce.pk.',
  community: 'Ask questions, share your project and learn from other builders.',
  resources: 'Guides, templates and help for construction, property and solar.',
};

/**
 * Mega-menu hierarchy from the owner's workbook. Workbook draft routes are navigation
 * aliases; calculators and rates are mapped here onto their canonical templates.
 */
function hrefFor(main: string, group: string, item: string): string {
  if (main === 'calculators') return `/calculators/${CALC_CATEGORY[group]}/${item}`;
  if (main === 'market-rates') {
    if (group === 'locations') return item === 'all-cities' ? '/rates' : `/rates/${item}`;
    return `/rates/pakistan/${item}`;
  }
  return `/${main}/${group}/${item}`;
}

function groupHref(main: string, group: string): string {
  if (main === 'calculators') return `/calculators/${CALC_CATEGORY[group]}`;
  if (main === 'market-rates') return '/rates';
  return `/${main}/${group}`;
}

export const mainHref = (slug: string) => (slug === 'market-rates' ? '/rates' : `/${slug}`);

export const nav: NavMain[] = menu.map((m) => ({
  label: m.label === 'Market Rates' ? 'Rates' : m.label,
  slug: m.slug,
  href: mainHref(m.slug),
  blurb: BLURBS[m.slug] ?? '',
  groups: m.groups.map((g) => ({
    label: g.label,
    slug: g.slug,
    href: groupHref(m.slug, g.slug),
    items: g.items.map((i) => ({ label: i.label, href: hrefFor(m.slug, g.slug, i.slug) })),
  })),
}));

export const getNav = (slug: string) => nav.find((n) => n.slug === slug);

/** Order of the desktop navigation row in the approved design. */
export const primaryNav = [
  'construction', 'calculators', 'market-rates', 'property', 'companies', 'shopping', 'compare',
  'reviews', 'deals', 'b2b', 'services', 'classifieds', 'resources',
].map((slug) => getNav(slug)!);

/** Sections rendered by the shared taxonomy template at /[section]/[[...slug]]. */
export const templatedSections = [
  'construction', 'property', 'companies', 'shopping', 'compare', 'reviews', 'deals', 'b2b',
  'services', 'classifieds', 'jobs', 'community', 'resources',
] as const;
export type SectionSlug = (typeof templatedSections)[number];

export type TaxNode = {
  slug: string;
  label: string;
  /** How the node is presented: a hub of child links, or a listing of records. */
  kind: 'hub' | 'listing';
  children: TaxNode[];
  /** Extra context for listings (e.g. comparison fields for a product category). */
  note?: string;
};

/**
 * Full browsable tree for a section: the mega-menu groups plus, for Companies and
 * Shopping, the complete industry / product taxonomies from the workbook.
 */
export function sectionTree(section: SectionSlug): TaxNode[] {
  const main = getNav(section)!;
  const tree: TaxNode[] = main.groups.map((g) => ({
    slug: g.slug,
    label: g.label,
    kind: 'hub',
    children: g.items.map((i) => ({
      slug: i.href.split('/').pop()!,
      label: i.label,
      kind: 'listing',
      children: [],
    })),
  }));
  const extra = section === 'companies' ? industries : section === 'shopping' ? shopping : [];
  for (const cat of extra) {
    if (tree.some((n) => n.slug === cat.slug)) continue;
    tree.push({
      slug: cat.slug,
      label: cat.label,
      kind: 'hub',
      note: 'compare' in cat ? `Key comparison fields: ${cat.compare}` : undefined,
      children: cat.subs.map((s) => ({ slug: s.slug, label: s.label, kind: 'listing', children: [] })),
    });
  }
  return tree;
}

export const companyIndustries = industries;
export const shoppingCategories = shopping;

/** Every static path the taxonomy template must render. */
export function allSectionPaths(): { section: string; slug: string[] }[] {
  const out: { section: string; slug: string[] }[] = [];
  for (const section of templatedSections) {
    out.push({ section, slug: [] });
    for (const group of sectionTree(section)) {
      out.push({ section, slug: [group.slug] });
      for (const child of group.children) out.push({ section, slug: [group.slug, child.slug] });
    }
  }
  return out;
}
