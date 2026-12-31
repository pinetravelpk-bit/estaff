import { calculators } from './calculators/index.ts';
import { cities } from './cities.ts';
import { nav, sectionTree, templatedSections } from './nav.ts';
import { rateItems } from './rates.ts';

export type SearchEntry = {
  title: string;
  desc: string;
  href: string;
  /** Result label shown to the visitor. */
  kind: string;
  /** Section slug used by the "type" filter. */
  section: string;
};

let cache: SearchEntry[] | null = null;

/**
 * Everything that has a real page: sections, categories, calculators, rate items and cities.
 * Listings are not indexed because none are published; search never invents records.
 */
export function searchIndex(): SearchEntry[] {
  if (cache) return cache;
  const out = new Map<string, SearchEntry>();
  const add = (e: SearchEntry) => { if (!out.has(e.href)) out.set(e.href, e); };

  for (const c of calculators) add({ title: c.name, desc: c.short, href: `/calculators/${c.category}/${c.slug}`, kind: 'Calculator', section: 'calculators' });
  for (const r of rateItems) add({ title: `${r.name} rates`, desc: `Recorded ${r.unit}`, href: `/rates/pakistan/${r.slug}`, kind: 'Market rate', section: 'rates' });
  for (const c of cities) add({ title: c.name, desc: `Rates, property and businesses in ${c.name}`, href: `/cities/${c.slug}`, kind: 'City', section: 'cities' });
  for (const m of nav) add({ title: m.label, desc: m.blurb, href: m.href, kind: 'Section', section: m.slug });
  for (const section of templatedSections) {
    const main = nav.find((n) => n.slug === section)!;
    for (const g of sectionTree(section)) {
      add({ title: g.label, desc: `${main.label} category`, href: `/${section}/${g.slug}`, kind: main.label, section });
      for (const c of g.children) add({ title: c.label, desc: `${g.label} · ${main.label}`, href: `/${section}/${g.slug}/${c.slug}`, kind: main.label, section });
    }
  }
  cache = [...out.values()];
  return cache;
}

/** Hero tabs map onto one or more sections. */
const TYPE_SECTIONS: Record<string, string[]> = {
  property: ['property'],
  companies: ['companies', 'b2b'],
  shopping: ['shopping', 'compare', 'deals'],
  services: ['services', 'construction'],
};

export function search(query: string, type?: string): SearchEntry[] {
  const tokens = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 8);
  const sections = type ? TYPE_SECTIONS[type] ?? [type] : null;
  const pool = sections ? searchIndex().filter((e) => sections.includes(e.section)) : searchIndex();
  if (!tokens.length) return [];
  const scored: { e: SearchEntry; score: number }[] = [];
  for (const e of pool) {
    const title = e.title.toLowerCase();
    const hay = `${title} ${e.desc.toLowerCase()}`;
    if (!tokens.every((t) => hay.includes(t))) continue;
    let score = 0;
    for (const t of tokens) {
      if (title === t) score += 6;
      else if (title.startsWith(t)) score += 4;
      else if (title.includes(t)) score += 2;
      else score += 1;
    }
    if (e.kind === 'Calculator' || e.kind === 'Section') score += 0.5;
    scored.push({ e, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.e.title.localeCompare(b.e.title)).slice(0, 60).map((s) => s.e);
}
