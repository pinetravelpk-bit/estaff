import { cities, getCity, type City } from './cities.ts';
import { formatPKR, getRateItem, type RateObservation } from './rates.ts';

/** "pakistan" is the all-cities scope used by /rates/pakistan/[material]. */
export const ALL: City = { name: 'Pakistan', slug: 'pakistan' };
export const rateScopes: City[] = [ALL, ...cities];
export const getScope = (slug: string) => (slug === ALL.slug ? ALL : getCity(slug));

export function priceText(r: RateObservation): string {
  if (r.price !== undefined) return `${formatPKR(r.price)} / ${r.unit}`;
  if (r.low !== undefined && r.high !== undefined) return `${formatPKR(r.low)} – ${formatPKR(r.high)} / ${r.unit}`;
  return 'Not stated';
}

export const itemName = (slug: string) => getRateItem(slug)?.name ?? slug;
export const cityName = (slug: string) => getCity(slug)?.name ?? slug;
