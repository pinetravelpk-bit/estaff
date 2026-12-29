/**
 * Calculator contract. Every calculator is a pure, browser-only definition:
 * declarative fields + a pure compute() with no network or server dependency.
 * Prices are never invented: any rate/price field has no default and is optional,
 * and compute() omits cost rows (adding a note) when the user has not entered one.
 */
export type CalculatorCategory = 'construction' | 'finishing' | 'energy' | 'land-finance';

export type FieldOption = { value: string; label: string };

export type NumberField = {
  kind: 'number';
  id: string;
  label: string;
  /** Unit shown beside the input, e.g. "ft", "sq ft", "PKR / bag", "%". */
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  /** Omit for price/rate inputs so nothing is pre-filled with an invented value. */
  default?: number;
  /** Optional inputs may be left blank; compute() must cope with them missing. */
  optional?: boolean;
  /** Marks a user-supplied price or rate (PKR). Always optional, never defaulted. */
  price?: boolean;
  help?: string;
};

export type SelectField = {
  kind: 'select';
  id: string;
  label: string;
  options: FieldOption[];
  default: string;
  help?: string;
};

export type Field = NumberField | SelectField;

/** Raw values keyed by field id. Blank optional numbers are simply absent. */
export type Values = Record<string, number | string | undefined>;

export type ResultFormat = 'number' | 'integer' | 'pkr';

export type ResultRow = {
  label: string;
  value: number;
  unit?: string;
  /** 'pkr' renders as "Rs. 1,234,567"; 'integer' is a rounded-up count; 'number' keeps up to 2 decimals. */
  format?: ResultFormat;
  /** The headline figure(s) of the result. */
  emphasis?: boolean;
  note?: string;
};

export type CalcResult = {
  rows: ResultRow[];
  /** Extra per-run remarks, e.g. "Enter a price per bag to see a cost estimate." */
  notes?: string[];
};

export type CalculatorDef = {
  slug: string;
  category: CalculatorCategory;
  /** Full name, e.g. "House construction cost calculator". */
  name: string;
  /** Short menu label, e.g. "Construction cost". */
  label: string;
  /** One-line card blurb (max ~90 chars). */
  short: string;
  /** 1–2 sentence intro for the detail page. */
  description: string;
  fields: Field[];
  /** Pure function. Must throw CalcError (never return NaN/Infinity) on invalid input. */
  compute: (values: Values) => CalcResult;
  /** Disclosed assumptions behind the formula (shown on the page). */
  assumptions: string[];
  /** The professional-verification caveat for this tool. */
  caveat: string;
  /** Formula version id, bumped whenever assumptions or maths change. */
  formulaVersion: string;
  /** Where numbers come from: pure maths, or maths plus user-entered rates. */
  dataBasis: 'local-formula' | 'user-rates';
  /** A worked example that compute() reproduces (also used by tests). */
  example: { values: Values; summary: string };
  faq?: { q: string; a: string }[];
};

export class CalcError extends Error {
  /** Field id the problem relates to, when known. */
  field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.name = 'CalcError';
    this.field = field;
  }
}
