/** Cross-links between calculators and the market-rate items they depend on. */
export const calculatorRates: Record<string, string[]> = {
  'construction-cost': ['cement', 'steel', 'bricks', 'mason'],
  'grey-structure': ['cement', 'steel', 'bricks', 'sand', 'crush'],
  'turnkey-cost': ['cement', 'steel', 'tiles', 'paint'],
  'concrete-volume': ['concrete', 'cement', 'sand', 'crush'],
  brick: ['bricks', 'cement', 'sand'],
  cement: ['cement'],
  steel: ['steel'],
  sand: ['sand'],
  gravel: ['crush'],
  mortar: ['cement', 'sand'],
  'boundary-wall': ['bricks', 'cement', 'sand'],
  labour: ['mason', 'electrician', 'plumber', 'painter', 'carpenter'],
  paint: ['paint', 'painter'],
  tiles: ['tiles'],
  flooring: ['tiles', 'marble', 'wood'],
  plaster: ['cement', 'sand'],
  'kitchen-budget': ['wood', 'marble', 'carpenter'],
  'bathroom-renovation': ['sanitary', 'tiles', 'plumber'],
  renovation: ['paint', 'tiles', 'mason'],
  'solar-size': ['solar-panels', 'inverters', 'batteries'],
  'solar-savings': ['solar-panels', 'electricity-tariff'],
  'electricity-bill': ['electricity-tariff'],
  'battery-backup': ['batteries', 'inverters'],
  'ac-size': ['acs'],
  'generator-size': ['generators'],
};

/** Reverse lookup: calculators that use a given rate item. */
export function calculatorsForRate(item: string): string[] {
  return Object.entries(calculatorRates).filter(([, items]) => items.includes(item)).map(([slug]) => slug);
}
