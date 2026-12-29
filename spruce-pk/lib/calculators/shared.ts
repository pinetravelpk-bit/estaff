/**
 * Building blocks shared by the calculator definition files: field builders,
 * result builders, mix maths and the define() wrapper that guarantees every
 * compute() is validated, finite and has a reproducible worked example.
 */
import { CalcError } from './types.ts';
import type {
  CalcResult,
  CalculatorDef,
  Field,
  FieldOption,
  NumberField,
  ResultFormat,
  ResultRow,
  SelectField,
  Values,
} from './types.ts';
import {
  DEFAULT_MARLA_CONVENTION,
  MARLA_CONVENTION_OPTIONS,
  ceilCount,
  defaultValues,
  reader,
  roundTo,
} from './units.ts';
import type { Reader } from './units.ts';

export const FORMULA_VERSION = '2026.12-1';

/** Upper bound for PKR inputs. */
export const MAX_PKR = 1e12;

/* ------------------------------------------------------------------ */
/* Field builders                                                      */
/* ------------------------------------------------------------------ */

type NumberFieldOptions = Omit<NumberField, 'kind' | 'id' | 'label'>;

export function numberField(id: string, label: string, opts: NumberFieldOptions = {}): NumberField {
  return { kind: 'number', id, label, min: 0, ...opts };
}

/** A percentage input (0–100 unless overridden). */
export function percentField(id: string, label: string, opts: NumberFieldOptions = {}): NumberField {
  return { kind: 'number', id, label, unit: '%', min: 0, max: 100, step: 1, ...opts };
}

/**
 * A user-supplied price, rate, tariff or allowance in PKR.
 * Always optional and never defaulted — Spruce.pk does not invent prices.
 */
export function priceField(id: string, label: string, unit: string, help?: string): NumberField {
  const field: NumberField = { kind: 'number', id, label, unit, min: 0, max: MAX_PKR, optional: true, price: true };
  if (help) field.help = help;
  return field;
}

export function selectField(
  id: string,
  label: string,
  options: FieldOption[],
  defaultValue: string,
  help?: string,
): SelectField {
  const field: SelectField = { kind: 'select', id, label, options, default: defaultValue };
  if (help) field.help = help;
  return field;
}

/** The marla-size convention select used by every tool that touches marla/kanal. */
export function conventionField(): SelectField {
  return selectField(
    'convention',
    'Marla size convention',
    MARLA_CONVENTION_OPTIONS,
    DEFAULT_MARLA_CONVENTION,
    'Marla size differs between authorities and housing societies. Check your allotment letter or society by-laws.',
  );
}

export const MARLA_ASSUMPTION =
  'Marla size is not uniform: the result uses the convention you select (272.25, 225 or 250 sq ft per marla), and 1 kanal = 20 marla under that convention.';

/* ------------------------------------------------------------------ */
/* Mix maths                                                           */
/* ------------------------------------------------------------------ */

/** Loose volume of one 50 kg cement bag, cu ft (≈ 0.035 cu m). */
export const CEMENT_BAG_CUFT = 1.25;
export const CEMENT_BAG_KG = 50;
/** Wet → dry volume factor for concrete (voids + shrinkage). */
export const CONCRETE_DRY_FACTOR = 1.54;
/** Wet → dry volume factor for cement–sand mortar and plaster. */
export const MORTAR_DRY_FACTOR = 1.33;

export const CONCRETE_MIX_OPTIONS: FieldOption[] = [
  { value: '1:2:4', label: '1:2:4 (cement : sand : crush)' },
  { value: '1:1.5:3', label: '1:1.5:3 (cement : sand : crush)' },
  { value: '1:3:6', label: '1:3:6 (cement : sand : crush)' },
];

export const MORTAR_MIX_OPTIONS: FieldOption[] = [
  { value: '1:4', label: '1:4 (cement : sand)' },
  { value: '1:5', label: '1:5 (cement : sand)' },
  { value: '1:6', label: '1:6 (cement : sand)' },
];

export type MixShares = { cement: number; sand: number; aggregate: number; isConcrete: boolean };

/** Volumetric shares of a nominal mix such as "1:2:4" (concrete) or "1:4" (mortar). */
export function mixShares(mix: string, fieldId = 'mix'): MixShares {
  const parts = mix.split(':').map(Number);
  if ((parts.length !== 2 && parts.length !== 3) || parts.some((p) => !Number.isFinite(p) || p <= 0)) {
    throw new CalcError('Choose a valid mix ratio.', fieldId);
  }
  const total = parts.reduce((sum, p) => sum + p, 0);
  return {
    cement: parts[0] / total,
    sand: parts[1] / total,
    aggregate: parts.length === 3 ? parts[2] / total : 0,
    isConcrete: parts.length === 3,
  };
}

/* ------------------------------------------------------------------ */
/* Result builder                                                      */
/* ------------------------------------------------------------------ */

type RowExtras = { emphasis?: boolean; note?: string; dp?: number };

export type ResultBuilder = {
  /** A measured quantity, rounded to 2 decimals (or `dp`). */
  add: (label: string, value: number, unit?: string, extras?: RowExtras) => void;
  /** A count of physical items, rounded UP to a whole number. */
  count: (label: string, value: number, unit?: string, extras?: RowExtras) => void;
  /** A whole number that is already exact (not rounded up), e.g. number of payments. */
  whole: (label: string, value: number, unit?: string, extras?: RowExtras) => void;
  /** A money amount in PKR. */
  pkr: (label: string, value: number, extras?: RowExtras) => void;
  note: (text: string) => void;
  done: () => CalcResult;
};

export function resultBuilder(): ResultBuilder {
  const rows: ResultRow[] = [];
  const notes: string[] = [];

  const push = (label: string, value: number, format: ResultFormat, unit?: string, extras: RowExtras = {}) => {
    const row: ResultRow = { label, value, format };
    if (unit) row.unit = unit;
    if (extras.emphasis) row.emphasis = true;
    if (extras.note) row.note = extras.note;
    rows.push(row);
  };

  return {
    add: (label, value, unit, extras) => push(label, roundTo(value, extras?.dp ?? 2), 'number', unit, extras),
    count: (label, value, unit, extras) => push(label, ceilCount(value), 'integer', unit, extras),
    whole: (label, value, unit, extras) => push(label, Math.round(value), 'integer', unit, extras),
    pkr: (label, value, extras) => push(label, roundTo(value, 2), 'pkr', undefined, extras),
    note: (text) => {
      if (!notes.includes(text)) notes.push(text);
    },
    done: () => (notes.length > 0 ? { rows, notes } : { rows }),
  };
}

/**
 * Add itemised cost lines plus a total. Lines whose amount is undefined (the
 * user left that price blank) are skipped and explained with a note instead.
 * Returns the total, or undefined when no line could be priced.
 */
export function addCostLines(
  out: ResultBuilder,
  lines: { label: string; amount: number | undefined; missing: string }[],
  totalLabel: string,
): number | undefined {
  let total = 0;
  let priced = 0;
  for (const line of lines) {
    if (line.amount === undefined) {
      out.note(line.missing);
    } else {
      out.pkr(line.label, line.amount);
      total += line.amount;
      priced += 1;
    }
  }
  if (priced === 0) return undefined;
  out.pkr(totalLabel, total, { emphasis: true });
  if (priced < lines.length) out.note('The total covers only the lines you have priced.');
  return total;
}

/* ------------------------------------------------------------------ */
/* Formatting (for worked-example summaries and notes)                 */
/* ------------------------------------------------------------------ */

export function formatValue(value: number, format: ResultFormat = 'number'): string {
  if (format === 'pkr') return `Rs. ${Math.round(value).toLocaleString('en-US')}`;
  if (format === 'integer') return Math.round(value).toLocaleString('en-US');
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export const formatNumber = (value: number): string => formatValue(value, 'number');
export const formatPkr = (value: number): string => formatValue(value, 'pkr');

/* ------------------------------------------------------------------ */
/* define()                                                            */
/* ------------------------------------------------------------------ */

/** Looks up a result row by label and returns its formatted value. */
export type RowLookup = (label: string) => string;

export type CalculatorSpec = Omit<CalculatorDef, 'compute' | 'example' | 'formulaVersion'> & {
  compute: (r: Reader) => CalcResult;
  example: {
    /** Overrides on top of the field defaults. */
    values: Values;
    /** Builds the one-sentence summary from the actual computed rows. */
    summary: (row: RowLookup, result: CalcResult) => string;
  };
};

function finalize(result: CalcResult): CalcResult {
  for (const row of result.rows) {
    if (!Number.isFinite(row.value)) {
      throw new CalcError('The result is out of range. Please check the values you entered.');
    }
  }
  // Every result has a headline: if a calculator emphasised nothing (for example a budget
  // with no rates entered yet), the last row is promoted so the UI always has a figure to feature.
  if (result.rows.length > 0 && !result.rows.some((row) => row.emphasis)) {
    result.rows[result.rows.length - 1].emphasis = true;
  }
  return result;
}

/**
 * Turns a spec into a CalculatorDef:
 *  - compute() reads inputs through the field-aware reader and is guarded against NaN/Infinity;
 *  - the worked example is field defaults + overrides, and its summary is generated from a
 *    real compute() run so the published numbers can never drift from the formula.
 */
export function define(spec: CalculatorSpec): CalculatorDef {
  const fields: Field[] = spec.fields;
  const compute = (values: Values): CalcResult => finalize(spec.compute(reader(fields, values)));

  const exampleValues: Values = { ...defaultValues(fields), ...spec.example.values };
  const exampleResult = compute(exampleValues);
  const lookup: RowLookup = (label) => {
    const found = exampleResult.rows.find((r) => r.label === label);
    if (!found) throw new Error(`[${spec.slug}] example summary refers to a missing row "${label}"`);
    return formatValue(found.value, found.format);
  };

  return {
    slug: spec.slug,
    category: spec.category,
    name: spec.name,
    label: spec.label,
    short: spec.short,
    description: spec.description,
    fields,
    compute,
    assumptions: spec.assumptions,
    caveat: spec.caveat,
    formulaVersion: FORMULA_VERSION,
    dataBasis: spec.dataBasis,
    example: { values: exampleValues, summary: spec.example.summary(lookup, exampleResult) },
    ...(spec.faq ? { faq: spec.faq } : {}),
  };
}
