/**
 * Calculator registry. Everything here is pure and browser-safe: the UI renders
 * the definitions generically and calls compute() on the client.
 */
import type { CalculatorCategory, CalculatorDef, Values } from './types.ts';
import { constructionCalculators } from './construction.ts';
import { finishingCalculators } from './finishing.ts';
import { energyCalculators } from './energy.ts';
import { landFinanceCalculators } from './land-finance.ts';
import { defaultValues as fieldDefaults } from './units.ts';

export { CalcError } from './types.ts';
export type {
  CalcResult,
  CalculatorCategory,
  CalculatorDef,
  Field,
  FieldOption,
  NumberField,
  ResultFormat,
  ResultRow,
  SelectField,
  Values,
} from './types.ts';
export { FORMULA_VERSION } from './shared.ts';
export { MARLA_CONVENTIONS, DEFAULT_MARLA_CONVENTION } from './units.ts';

/** All calculators, in menu order (construction, finishing, energy, land & finance). */
export const calculators: CalculatorDef[] = [
  ...constructionCalculators,
  ...finishingCalculators,
  ...energyCalculators,
  ...landFinanceCalculators,
];

export type CalculatorCategoryInfo = { slug: CalculatorCategory; name: string; blurb: string };

export const calculatorCategories: CalculatorCategoryInfo[] = [
  {
    slug: 'construction',
    name: 'Construction',
    blurb: 'Budgets and material quantities for grey structure, concrete, bricks, steel and labour.',
  },
  {
    slug: 'finishing',
    name: 'Finishing',
    blurb: 'Paint, tiles, flooring, plaster, ceilings and renovation budgets.',
  },
  {
    slug: 'energy',
    name: 'Energy',
    blurb: 'Solar, electricity bill, battery backup, AC and generator sizing estimates.',
  },
  {
    slug: 'land-finance',
    name: 'Land & finance',
    blurb: 'Marla and kanal converters, home loan, installment and property cost tools.',
  },
];

const bySlug = new Map<string, CalculatorDef>(calculators.map((calculator) => [calculator.slug, calculator]));

export function getCalculator(slug: string): CalculatorDef | undefined {
  return bySlug.get(slug);
}

export function calculatorsByCategory(category: CalculatorCategory): CalculatorDef[] {
  return calculators.filter((calculator) => calculator.category === category);
}

/** Initial form values for a calculator: every field that declares a default (prices stay blank). */
export function defaultValues(calculator: CalculatorDef): Values {
  return fieldDefaults(calculator.fields);
}

/** Field defaults overlaid with the given values — handy when pre-filling only a few inputs. */
export function withDefaults(calculator: CalculatorDef, values: Values): Values {
  return { ...fieldDefaults(calculator.fields), ...values };
}
