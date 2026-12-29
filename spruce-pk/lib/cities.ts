import list from './data/cities.json';

export type City = { name: string; slug: string };

/** Initial geographic coverage from the owner's workbook (38 cities / destinations). */
export const cities: City[] = list;

/** Cities offered first in pickers, in the order used by the Market Rates menu. */
export const majorCities: City[] = [
  'islamabad', 'rawalpindi', 'lahore', 'karachi', 'faisalabad', 'multan', 'peshawar', 'quetta',
].map((slug) => cities.find((c) => c.slug === slug)!);

export const getCity = (slug: string) => cities.find((c) => c.slug === slug);
