/**
 * Shared pure helpers for the calculators: unit conversions, marla/kanal
 * conventions, rounding, and validated input readers.
 *
 * Nothing here touches the network, the DOM or any global state.
 */
import { CalcError } from './types.ts';
import type { Field, FieldOption, NumberField, SelectField, Values } from './types.ts';

/* ------------------------------------------------------------------ */
/* Conversion constants (exact by definition of the international foot) */
/* ------------------------------------------------------------------ */

export const IN_PER_FT = 12;
export const MM_PER_IN = 25.4;
export const MM_PER_FT = 304.8;
export const M_PER_FT = 0.3048;
export const FT_PER_M = 1 / M_PER_FT;

export const SQFT_PER_SQYD = 9;
export const SQM_PER_SQFT = 0.09290304;
export const SQFT_PER_SQM = 1 / SQM_PER_SQFT;

export const CUM_PER_CUFT = 0.028316846592;
export const CUFT_PER_CUM = 1 / CUM_PER_CUFT;

/** 1 kanal = 20 marla under every marla convention. */
export const MARLAS_PER_KANAL = 20;

/* ------------------------------------------------------------------ */
/* Length                                                              */
/* ------------------------------------------------------------------ */

export type LengthUnit = 'ft' | 'in' | 'm' | 'mm';

const FT_PER_LENGTH_UNIT: Record<LengthUnit, number> = {
  ft: 1,
  in: 1 / IN_PER_FT,
  m: FT_PER_M,
  mm: 1 / MM_PER_FT,
};

export function lengthToFt(value: number, unit: LengthUnit): number {
  return value * FT_PER_LENGTH_UNIT[unit];
}

export function ftToLength(feet: number, unit: LengthUnit): number {
  return feet / FT_PER_LENGTH_UNIT[unit];
}

export const ftToM = (feet: number): number => feet * M_PER_FT;
export const mToFt = (metres: number): number => metres * FT_PER_M;
export const inToFt = (inches: number): number => inches / IN_PER_FT;
export const mmToFt = (mm: number): number => mm / MM_PER_FT;

/* ------------------------------------------------------------------ */
/* Marla / kanal conventions                                           */
/* ------------------------------------------------------------------ */

export type MarlaConvention = { value: string; label: string; sqFt: number };

/**
 * The size of a marla is not uniform in Pakistan, so no calculator may assume
 * one value: every tool that touches marla/kanal asks for the convention.
 */
export const MARLA_CONVENTIONS: MarlaConvention[] = [
  { value: '272.25', label: 'Standard — 272.25 sq ft', sqFt: 272.25 },
  { value: '225', label: '225 sq ft — used by many Lahore societies', sqFt: 225 },
  { value: '250', label: '250 sq ft — used by some housing societies', sqFt: 250 },
];

export const DEFAULT_MARLA_CONVENTION = '272.25';

export const MARLA_CONVENTION_OPTIONS: FieldOption[] = MARLA_CONVENTIONS.map(({ value, label }) => ({
  value,
  label,
}));

/** Square feet in one marla for a convention value ('272.25' | '225' | '250'). */
export function marlaSqFt(convention: string, fieldId = 'convention'): number {
  const found = MARLA_CONVENTIONS.find((c) => c.value === convention);
  if (!found) throw new CalcError('Choose a marla size convention.', fieldId);
  return found.sqFt;
}

/* ------------------------------------------------------------------ */
/* Area                                                                */
/* ------------------------------------------------------------------ */

export type AreaUnit = 'sqft' | 'sqyd' | 'sqm' | 'marla' | 'kanal';

export const AREA_UNIT_LABELS: Record<AreaUnit, string> = {
  sqft: 'sq ft',
  sqyd: 'sq yd',
  sqm: 'sq m',
  marla: 'marla',
  kanal: 'kanal',
};

function sqFtPerAreaUnit(unit: AreaUnit, marlaSqFeet: number): number {
  switch (unit) {
    case 'sqft':
      return 1;
    case 'sqyd':
      return SQFT_PER_SQYD;
    case 'sqm':
      return SQFT_PER_SQM;
    case 'marla':
      return marlaSqFeet;
    case 'kanal':
      return marlaSqFeet * MARLAS_PER_KANAL;
  }
}

/** Convert an area to square feet. `marlaSqFeet` is the chosen convention (sq ft per marla). */
export function areaToSqFt(value: number, unit: AreaUnit, marlaSqFeet: number): number {
  return value * sqFtPerAreaUnit(unit, marlaSqFeet);
}

/** Convert square feet to another area unit under the chosen marla convention. */
export function sqFtToArea(sqFt: number, unit: AreaUnit, marlaSqFeet: number): number {
  return sqFt / sqFtPerAreaUnit(unit, marlaSqFeet);
}

export const sqFtToSqM = (sqFt: number): number => sqFt * SQM_PER_SQFT;
export const sqMToSqFt = (sqM: number): number => sqM * SQFT_PER_SQM;
export const sqFtToSqYd = (sqFt: number): number => sqFt / SQFT_PER_SQYD;
export const sqYdToSqFt = (sqYd: number): number => sqYd * SQFT_PER_SQYD;

/* ------------------------------------------------------------------ */
/* Volume                                                              */
/* ------------------------------------------------------------------ */

export type VolumeUnit = 'cuft' | 'cum';

export function volumeToCuFt(value: number, unit: VolumeUnit): number {
  return unit === 'cum' ? value * CUFT_PER_CUM : value;
}

export const cuFtToCuM = (cuFt: number): number => cuFt * CUM_PER_CUFT;
export const cuMToCuFt = (cuM: number): number => cuM * CUFT_PER_CUM;

/* ------------------------------------------------------------------ */
/* Rounding                                                            */
/* ------------------------------------------------------------------ */

/** Round half away from zero to `dp` decimal places. */
export function roundTo(value: number, dp = 2): number {
  const factor = 10 ** dp;
  // The (1 + EPSILON) nudge makes binary near-halves such as 2.345 (stored as 2.34499…) round up as expected.
  const rounded = Math.round(Math.abs(value) * factor * (1 + Number.EPSILON)) / factor;
  return value < 0 ? -rounded : rounded;
}

export const round2 = (value: number): number => roundTo(value, 2);

/**
 * Round a count of physical items (bricks, bags, tiles, packs, rolls, panels) UP
 * to a whole number. Floating-point dust is removed first so that an exact
 * 55 computed as 55.00000000000001 stays 55 instead of becoming 56.
 */
export function ceilCount(value: number): number {
  return Math.ceil(roundTo(value, 6));
}

/** Round up to the next multiple of `step` (e.g. 0.5 ton, 0.5 kVA). */
export function ceilToStep(value: number, step: number): number {
  return roundTo(Math.ceil(roundTo(value / step, 6)) * step, 6);
}

/* ------------------------------------------------------------------ */
/* Input readers                                                       */
/* ------------------------------------------------------------------ */

/** Hard ceiling applied to every numeric input so results can never overflow. */
export const HARD_MAX = 1e12;

export type NumOptions = {
  /** Human label used in error messages (defaults to the field id). */
  label?: string;
  /** Smallest accepted value. Defaults to 0, so negatives are always rejected. */
  min?: number;
  /** Largest accepted value. Defaults to HARD_MAX. */
  max?: number;
  /** When false, a blank value returns undefined instead of throwing. Default true. */
  required?: boolean;
  /** Reject non-whole numbers. */
  integer?: boolean;
};

function isBlank(raw: unknown): boolean {
  return raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
}

function plain(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

/**
 * Read a number from raw form values.
 * Throws CalcError(message, fieldId) for a missing required value, a non-finite
 * or non-numeric value, a negative value, or a value outside [min, max].
 * Numeric strings ("1,200", " 12.5 ") are accepted; blank strings count as missing.
 */
export function num(values: Values, id: string, opts?: NumOptions & { required?: true }): number;
export function num(values: Values, id: string, opts: NumOptions & { required: false }): number | undefined;
export function num(values: Values, id: string, opts: NumOptions = {}): number | undefined {
  const label = opts.label ?? id;
  const raw: unknown = values[id];
  if (isBlank(raw)) {
    if (opts.required === false) return undefined;
    throw new CalcError(`${label} is required.`, id);
  }
  const value = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(value)) throw new CalcError(`${label} must be a valid number.`, id);

  const min = opts.min ?? 0;
  const max = Math.min(opts.max ?? HARD_MAX, HARD_MAX);
  if (value < 0 && min >= 0) throw new CalcError(`${label} cannot be negative.`, id);
  if (value < min) {
    const message =
      value === 0 && min < 1 ? `${label} must be greater than 0.` : `${label} must be at least ${plain(min)}.`;
    throw new CalcError(message, id);
  }
  if (value > max) throw new CalcError(`${label} must be at most ${plain(max)}.`, id);
  if (opts.integer && !Number.isInteger(value)) throw new CalcError(`${label} must be a whole number.`, id);
  return value;
}

/** Read an optional number: undefined when blank, validated otherwise. */
export function optNum(values: Values, id: string, opts: NumOptions = {}): number | undefined {
  return num(values, id, { ...opts, required: false });
}

/** Read a select value. Blank falls back to `fallback`; an unknown option throws CalcError. */
export function choice(
  values: Values,
  id: string,
  allowed: readonly string[],
  fallback: string,
  label: string = id,
): string {
  const raw: unknown = values[id];
  if (isBlank(raw)) return fallback;
  const value = String(raw).trim();
  if (!allowed.includes(value)) throw new CalcError(`Choose a valid option for ${label}.`, id);
  return value;
}

/**
 * Field-aware reader: validates against the calculator's own field definitions
 * (label, min, max, options) so the form metadata and compute() can never drift apart.
 */
export type Reader = {
  /** Required number. A blank optional field falls back to its declared default. */
  num: (id: string) => number;
  /** Required whole number. */
  int: (id: string) => number;
  /** Optional number: undefined when blank. */
  opt: (id: string) => number | undefined;
  /** Select value (falls back to the field default when blank). */
  choice: (id: string) => string;
  /** Label of the selected option. */
  choiceLabel: (id: string) => string;
};

export function reader(fields: Field[], values: Values): Reader {
  const byId = new Map<string, Field>(fields.map((f) => [f.id, f]));

  const numberField = (id: string): NumberField => {
    const field = byId.get(id);
    if (!field || field.kind !== 'number') throw new Error(`Unknown number field "${id}"`);
    return field;
  };
  const selectField = (id: string): SelectField => {
    const field = byId.get(id);
    if (!field || field.kind !== 'select') throw new Error(`Unknown select field "${id}"`);
    return field;
  };

  const read = (id: string, integer: boolean): number | undefined => {
    const field = numberField(id);
    return num(values, id, { label: field.label, min: field.min, max: field.max, integer, required: false });
  };

  const required = (id: string, integer: boolean): number => {
    const value = read(id, integer);
    if (value !== undefined) return value;
    const field = numberField(id);
    if (field.optional && field.default !== undefined) return field.default;
    throw new CalcError(`${field.label} is required.`, id);
  };

  const pick = (id: string): string => {
    const field = selectField(id);
    return choice(
      values,
      id,
      field.options.map((o) => o.value),
      field.default,
      field.label,
    );
  };

  return {
    num: (id) => required(id, false),
    int: (id) => required(id, true),
    opt: (id) => read(id, false),
    choice: pick,
    choiceLabel: (id) => {
      const value = pick(id);
      return selectField(id).options.find((o) => o.value === value)?.label ?? value;
    },
  };
}

/** Values pre-filled from the field defaults (prices and other no-default inputs stay absent). */
export function defaultValues(fields: Field[]): Values {
  const values: Values = {};
  for (const field of fields) {
    if (field.default !== undefined) values[field.id] = field.default;
  }
  return values;
}
