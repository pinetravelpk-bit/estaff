import { site } from './site.ts';

export type RateGroup = 'building-materials' | 'energy' | 'labour' | 'utility';

export type RateItem = {
  slug: string;
  name: string;
  group: RateGroup;
  /** Unit / specification the rate must be recorded against. */
  unit: string;
  /** How often editors are expected to re-check the figure. */
  cadence: string;
};

/** Market-rate master items (owner workbook: "Rates & Locations"). */
export const rateItems: RateItem[] = [
  { slug: 'cement', name: 'Cement', group: 'building-materials', unit: 'per bag (brand, weight)', cadence: 'Daily or on change' },
  { slug: 'steel', name: 'Steel (sarya)', group: 'building-materials', unit: 'per kg or ton (grade, brand)', cadence: 'Daily or on change' },
  { slug: 'bricks', name: 'Bricks', group: 'building-materials', unit: 'per piece or per 1,000 (grade)', cadence: 'Daily or on change' },
  { slug: 'sand', name: 'Sand', group: 'building-materials', unit: 'per cubic ft or cubic m (grade)', cadence: 'Daily or on change' },
  { slug: 'crush', name: 'Crush / gravel', group: 'building-materials', unit: 'per cubic ft or cubic m (grade)', cadence: 'Daily or on change' },
  { slug: 'concrete', name: 'Ready mix concrete', group: 'building-materials', unit: 'per cubic m (grade)', cadence: 'On quote or change' },
  { slug: 'tiles', name: 'Tiles', group: 'building-materials', unit: 'per sq ft, sq m or box (size)', cadence: 'On change' },
  { slug: 'paint', name: 'Paint', group: 'building-materials', unit: 'per litre or bucket (brand)', cadence: 'On change' },
  { slug: 'marble', name: 'Marble & stone', group: 'building-materials', unit: 'per sq ft (grade)', cadence: 'On change' },
  { slug: 'wood', name: 'Wood', group: 'building-materials', unit: 'by volume (species, grade)', cadence: 'On change' },
  { slug: 'glass', name: 'Glass', group: 'building-materials', unit: 'per sq ft (thickness)', cadence: 'On change' },
  { slug: 'sanitary', name: 'Sanitary fixtures', group: 'building-materials', unit: 'per piece (model)', cadence: 'On change' },
  { slug: 'solar-panels', name: 'Solar panels', group: 'energy', unit: 'per watt or per panel (model)', cadence: 'Daily or on change' },
  { slug: 'inverters', name: 'Inverters', group: 'energy', unit: 'per unit (model, kW)', cadence: 'On change' },
  { slug: 'batteries', name: 'Batteries', group: 'energy', unit: 'per unit (model, kWh or Ah)', cadence: 'On change' },
  { slug: 'wiring', name: 'Wiring & cable', group: 'energy', unit: 'per metre (gauge, material)', cadence: 'On change' },
  { slug: 'generators', name: 'Generators', group: 'energy', unit: 'per unit (model, kVA)', cadence: 'On change' },
  { slug: 'acs', name: 'Air conditioners', group: 'energy', unit: 'per unit (model, tonnage)', cadence: 'On change' },
  { slug: 'mason', name: 'Mason (mistri)', group: 'labour', unit: 'per day, hour or task', cadence: 'Weekly or on change' },
  { slug: 'electrician', name: 'Electrician', group: 'labour', unit: 'per day, hour or task', cadence: 'Weekly or on change' },
  { slug: 'plumber', name: 'Plumber', group: 'labour', unit: 'per day, hour or task', cadence: 'Weekly or on change' },
  { slug: 'painter', name: 'Painter', group: 'labour', unit: 'per day, hour or sq ft', cadence: 'Weekly or on change' },
  { slug: 'carpenter', name: 'Carpenter', group: 'labour', unit: 'per day, hour or task', cadence: 'Weekly or on change' },
  { slug: 'electricity-tariff', name: 'Electricity tariff', group: 'utility', unit: 'PKR per kWh (approved slab)', cadence: 'On official change' },
];

export const rateGroups: { slug: RateGroup; name: string }[] = [
  { slug: 'building-materials', name: 'Building materials' },
  { slug: 'energy', name: 'Solar & electrical' },
  { slug: 'labour', name: 'Labour' },
  { slug: 'utility', name: 'Utility' },
];

export const getRateItem = (slug: string) => rateItems.find((r) => r.slug === slug);

/** A published rate observation. Real ones come from the admin rate editor after approval. */
export type RateObservation = {
  item: string;
  city: string;
  /** Exact price, or a low/high range, in PKR. */
  price?: number;
  low?: number;
  high?: number;
  unit: string;
  spec: string;
  /** ISO date the figure took effect; absent on illustrative samples. */
  effectiveAt?: string;
  source?: string;
  /** True for design-preview samples that are NOT verified market rates. */
  sample: boolean;
};

/**
 * Illustrative samples taken from the approved design mock-up so the layout can be
 * reviewed. They are not verified rates and only render while demo content is on.
 */
const sampleRates: RateObservation[] = [
  { item: 'cement', city: 'islamabad', price: 1490, unit: 'bag', spec: '50 kg bag', sample: true },
  { item: 'steel', city: 'islamabad', price: 262000, unit: 'ton', spec: 'Grade 60, per ton', sample: true },
  { item: 'bricks', city: 'islamabad', price: 18, unit: 'pc', spec: 'Per piece', sample: true },
];

/** Approved, published observations. Empty until the rate workflow is connected. */
const approvedRates: RateObservation[] = [];

export function getRates(filter: { city?: string; item?: string } = {}): RateObservation[] {
  const pool = [...approvedRates, ...(site.demoContent ? sampleRates : [])];
  return pool.filter(
    (r) => (!filter.city || r.city === filter.city) && (!filter.item || r.item === filter.item),
  );
}

export const formatPKR = (value: number) => `Rs. ${Math.round(value).toLocaleString('en-PK')}`;
