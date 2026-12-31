/**
 * Land and finance calculators: marla/kanal/area converters, home loan, installment
 * plan and property acquisition cost. No marla size, interest rate, duty or tax
 * rate is ever assumed — the user chooses the convention and enters every rate.
 */
import { CalcError } from './types.ts';
import type { CalculatorDef, FieldOption } from './types.ts';
import {
  MARLA_ASSUMPTION,
  conventionField,
  define,
  formatNumber,
  numberField,
  percentField,
  priceField,
  resultBuilder,
  selectField,
} from './shared.ts';
import type { ResultBuilder } from './shared.ts';
import { AREA_UNIT_LABELS, areaToSqFt, marlaSqFt, sqFtToArea } from './units.ts';
import type { AreaUnit } from './units.ts';

/* ------------------------------------------------------------------ */
/* Area converters                                                     */
/* ------------------------------------------------------------------ */

const AREA_ROW_LABELS: Record<AreaUnit, string> = {
  sqft: 'Square feet',
  sqyd: 'Square yards (gaz)',
  sqm: 'Square metres',
  marla: 'Marla',
  kanal: 'Kanal',
};

function addAreaRows(out: ResultBuilder, sqFt: number, units: AreaUnit[], marla: number, emphasis: AreaUnit): void {
  for (const unit of units) {
    out.add(AREA_ROW_LABELS[unit], sqFtToArea(sqFt, unit, marla), AREA_UNIT_LABELS[unit], {
      emphasis: unit === emphasis,
      dp: unit === 'marla' || unit === 'kanal' ? 4 : 2,
    });
  }
}

const conventionNote = (marla: number): string =>
  `Using 1 marla = ${formatNumber(marla)} sq ft and 1 kanal = ${formatNumber(marla * 20)} sq ft. Confirm which marla your society or authority uses.`;

const marla = define({
  slug: 'marla',
  category: 'land-finance',
  name: 'Marla converter',
  label: 'Marla',
  short: 'Convert marla to square feet, square yards, square metres and kanal.',
  description:
    'Convert a plot size in marla to other units under the marla convention that applies to your area or housing society.',
  fields: [numberField('quantity', 'Area in marla', { unit: 'marla', min: 0.0001, max: 1e9 }), conventionField()],
  compute: (r) => {
    const out = resultBuilder();
    const size = marlaSqFt(r.choice('convention'));
    const sqFt = areaToSqFt(r.num('quantity'), 'marla', size);
    addAreaRows(out, sqFt, ['sqft', 'sqyd', 'sqm', 'kanal'], size, 'sqft');
    out.note(conventionNote(size));
    return out.done();
  },
  assumptions: [
    MARLA_ASSUMPTION,
    '1 sq yd = 9 sq ft; 1 sq m = 10.7639 sq ft.',
    'A marla of 272.25 sq ft is the traditional standard (30.25 sq yd); many Lahore societies use 225 sq ft (25 sq yd) and some societies use 250 sq ft.',
  ],
  caveat:
    'Do not assume one marla size. Check the size stated in your allotment letter, registry or society by-laws, and have the plot measured before a transaction.',
  dataBasis: 'local-formula',
  example: {
    values: { quantity: 5, convention: '272.25' },
    summary: (row) =>
      `5 marla at 272.25 sq ft per marla is ${row('Square feet')} sq ft, ${row('Square yards (gaz)')} sq yd, ${row('Square metres')} sq m or ${row('Kanal')} kanal.`,
  },
  faq: [
    {
      q: 'Why are there different marla sizes?',
      a: 'The traditional marla is 272.25 sq ft, but many housing societies define a marla as 225 sq ft or 250 sq ft. The same "5 marla" plot can therefore differ by more than 200 sq ft, so always confirm the size in sq ft.',
    },
  ],
});

const kanal = define({
  slug: 'kanal',
  category: 'land-finance',
  name: 'Kanal converter',
  label: 'Kanal',
  short: 'Convert kanal to marla, square feet, square yards and square metres.',
  description:
    'Convert a plot size in kanal to other units under the marla convention that applies to your area or housing society.',
  fields: [numberField('quantity', 'Area in kanal', { unit: 'kanal', min: 0.0001, max: 1e8 }), conventionField()],
  compute: (r) => {
    const out = resultBuilder();
    const size = marlaSqFt(r.choice('convention'));
    const sqFt = areaToSqFt(r.num('quantity'), 'kanal', size);
    addAreaRows(out, sqFt, ['marla', 'sqft', 'sqyd', 'sqm'], size, 'sqft');
    out.note(conventionNote(size));
    return out.done();
  },
  assumptions: [
    MARLA_ASSUMPTION,
    '1 kanal is 5,445 sq ft at 272.25 sq ft per marla, 4,500 sq ft at 225 and 5,000 sq ft at 250.',
    '1 sq yd = 9 sq ft; 1 sq m = 10.7639 sq ft.',
  ],
  caveat:
    'The marla convention used is disclosed with every result. Confirm the kanal size in sq ft from your documents or the relevant authority before a transaction.',
  dataBasis: 'local-formula',
  example: {
    values: { quantity: 1, convention: '272.25' },
    summary: (row) =>
      `1 kanal at 272.25 sq ft per marla is ${row('Marla')} marla, ${row('Square feet')} sq ft, ${row('Square yards (gaz)')} sq yd or ${row('Square metres')} sq m.`,
  },
});

const AREA_UNIT_OPTIONS: FieldOption[] = [
  { value: 'sqft', label: 'Square feet (sq ft)' },
  { value: 'sqyd', label: 'Square yards (sq yd / gaz)' },
  { value: 'sqm', label: 'Square metres (sq m)' },
  { value: 'marla', label: 'Marla' },
  { value: 'kanal', label: 'Kanal' },
];

const ALL_AREA_UNITS: AreaUnit[] = ['sqft', 'sqyd', 'sqm', 'marla', 'kanal'];

const squareFeet = define({
  slug: 'square-feet',
  category: 'land-finance',
  name: 'Square feet converter',
  label: 'Square feet',
  short: 'Convert an area between sq ft, sq yd, sq m, marla and kanal.',
  description:
    'Convert an area from square feet, square yards, square metres, marla or kanal into all the other units at once.',
  fields: [
    numberField('area', 'Area', { min: 0.0001, max: 1e10 }),
    selectField('fromUnit', 'Unit', AREA_UNIT_OPTIONS, 'sqft'),
    conventionField(),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const from = r.choice('fromUnit') as AreaUnit;
    const size = marlaSqFt(r.choice('convention'));
    const sqFt = areaToSqFt(r.num('area'), from, size);
    addAreaRows(
      out,
      sqFt,
      ALL_AREA_UNITS.filter((unit) => unit !== from),
      size,
      from === 'sqft' ? 'marla' : 'sqft',
    );
    out.note(conventionNote(size));
    return out.done();
  },
  assumptions: [
    MARLA_ASSUMPTION,
    '1 sq yd = 9 sq ft; 1 sq m = 10.7639 sq ft.',
    'The value must be an area. To get an area from a plot’s sides, multiply length by width first (for example 30 ft × 60 ft = 1,800 sq ft).',
  ],
  caveat:
    'The input must be an area, not a length. For irregular plots, rely on the surveyed area in your documents or have the plot measured by a surveyor.',
  dataBasis: 'local-formula',
  example: {
    values: { area: 1800, fromUnit: 'sqft', convention: '272.25' },
    summary: (row) =>
      `1,800 sq ft (a 30 × 60 ft plot) is ${row('Square yards (gaz)')} sq yd, ${row('Square metres')} sq m, or ${row('Marla')} marla at 272.25 sq ft per marla.`,
  },
});

const squareYard = define({
  slug: 'square-yard',
  category: 'land-finance',
  name: 'Square yard (gaz) converter',
  label: 'Square yard',
  short: 'Convert square yards (gaz) to square feet, square metres, marla and kanal.',
  description:
    'Convert a plot size in square yards — the square gaz used widely in Karachi and Sindh — into square feet, square metres, marla and kanal.',
  fields: [
    numberField('area', 'Area in square yards', { unit: 'sq yd (gaz)', min: 0.0001, max: 1e10 }),
    conventionField(),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const size = marlaSqFt(r.choice('convention'));
    const sqFt = areaToSqFt(r.num('area'), 'sqyd', size);
    addAreaRows(out, sqFt, ['sqft', 'sqm', 'marla', 'kanal'], size, 'sqft');
    out.note(conventionNote(size));
    out.note('Gaz here means square gaz (square yards), an area. A linear gaz is a length of 3 ft and cannot be converted to an area on its own.');
    return out.done();
  },
  assumptions: [
    'A linear gaz (yard) is a length: 1 gaz = 3 ft = 0.9144 m. A square gaz (square yard) is an area: 1 sq yd = 3 ft × 3 ft = 9 sq ft = 0.8361 sq m. This tool converts square gaz only.',
    'When a plot is described as "120 gaz" or "240 gaz", that is its area in square yards.',
    MARLA_ASSUMPTION,
    'One marla is 30.25 sq yd at 272.25 sq ft, 25 sq yd at 225 sq ft and about 27.78 sq yd at 250 sq ft.',
  ],
  caveat:
    'Distinguish linear gaz from square gaz: only square yards measure area. Confirm the plot area from your lease or allotment documents and a site measurement.',
  dataBasis: 'local-formula',
  example: {
    values: { area: 120, convention: '272.25' },
    summary: (row) =>
      `A 120 sq yd (120 gaz) plot is ${row('Square feet')} sq ft, ${row('Square metres')} sq m, or ${row('Marla')} marla at 272.25 sq ft per marla.`,
  },
});

/* ------------------------------------------------------------------ */
/* Finance                                                             */
/* ------------------------------------------------------------------ */

/**
 * Level payment of a reducing-balance (amortising) loan.
 * payment = P × r ÷ (1 − (1 + r)^−n); with r = 0 it is simply P ÷ n.
 */
export function amortizedPayment(principal: number, ratePerPeriod: number, periods: number): number {
  if (ratePerPeriod === 0) return principal / periods;
  return (principal * ratePerPeriod) / (1 - Math.pow(1 + ratePerPeriod, -periods));
}

const FREQUENCIES: Record<string, { perYear: number; label: string }> = {
  monthly: { perYear: 12, label: 'Monthly' },
  quarterly: { perYear: 4, label: 'Quarterly' },
};

const homeLoan = define({
  slug: 'home-loan',
  category: 'land-finance',
  name: 'Home loan calculator',
  label: 'Home loan',
  short: 'Estimate the payment, total paid and total markup on a home loan.',
  description:
    'Estimate the regular payment on a home loan from the amount, the annual rate your bank has quoted and the term, on a reducing-balance basis.',
  fields: [
    numberField('principal', 'Loan amount', { unit: 'PKR', min: 1, max: 1e12 }),
    percentField('annualRatePct', 'Annual markup / interest rate', {
      step: 0.01,
      help: 'The rate quoted by your bank. No rate is assumed.',
    }),
    numberField('termYears', 'Loan term', { unit: 'years', min: 0.25, max: 50, step: 1, default: 20 }),
    selectField(
      'frequency',
      'Payment frequency',
      [
        { value: 'monthly', label: 'Monthly' },
        { value: 'quarterly', label: 'Quarterly' },
      ],
      'monthly',
    ),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const principal = r.num('principal');
    const annualRate = r.num('annualRatePct') / 100;
    const frequency = FREQUENCIES[r.choice('frequency')];
    const periods = Math.max(1, Math.round(r.num('termYears') * frequency.perYear));
    const payment = amortizedPayment(principal, annualRate / frequency.perYear, periods);
    const totalPaid = payment * periods;

    out.pkr(`${frequency.label} payment`, payment, { emphasis: true });
    out.whole('Number of payments', periods, 'payments');
    out.pkr('Total paid', totalPaid);
    out.pkr('Total markup / interest', totalPaid - principal);
    out.note('Estimate only — not an offer from any lender. Processing fees, insurance, taxes and rate changes are not included.');
    return out.done();
  },
  assumptions: [
    'Reducing-balance amortisation with equal payments: payment = P × r ÷ (1 − (1 + r)^−n), where r is the annual rate ÷ payments per year and n is the number of payments. At a 0% rate the payment is simply P ÷ n.',
    'The rate is fixed for the whole term. Floating rates linked to KIBOR, and Islamic financing structures with rent and unit purchase, will produce different schedules.',
    'Number of payments = term in years × payments per year, rounded to the nearest whole payment.',
    'Processing and legal fees, valuation, takaful or insurance, stamp duty, taxes and early-settlement charges are separate and not included.',
  ],
  caveat:
    'This is an estimate and not a lender’s offer; fees and charges are separate. Ask your bank for an official repayment schedule before making a decision.',
  dataBasis: 'local-formula',
  example: {
    values: { principal: 5000000, annualRatePct: 12, termYears: 20, frequency: 'monthly' },
    summary: (row) =>
      `As an illustration (12% is an example rate, not a quote), a Rs. 5,000,000 loan over 20 years would cost about ${row('Monthly payment')} a month — ${row('Total paid')} in total, of which ${row('Total markup / interest')} is markup.`,
  },
});

const installment = define({
  slug: 'installment',
  category: 'land-finance',
  name: 'Installment plan calculator',
  label: 'Installment',
  short: 'Monthly installment, total payable and markup on a flat or reducing-balance plan.',
  description:
    'Work out the monthly installment on a plot, property or product bought with a down payment, on either a flat-rate or a reducing-balance basis.',
  fields: [
    numberField('price', 'Price', { unit: 'PKR', min: 1, max: 1e12 }),
    numberField('downPayment', 'Down payment', {
      unit: 'PKR',
      min: 0,
      max: 1e12,
      optional: true,
      help: 'Leave blank if there is no down payment.',
    }),
    percentField('annualRatePct', 'Annual markup rate', {
      step: 0.01,
      help: 'The rate in your plan. Enter 0 for an interest-free plan. No rate is assumed.',
    }),
    numberField('installments', 'Number of monthly installments', { unit: 'months', min: 1, max: 600, step: 1 }),
    selectField(
      'basis',
      'Markup basis',
      [
        { value: 'flat', label: 'Flat rate — markup on the full financed amount' },
        { value: 'reducing', label: 'Reducing balance — markup on the outstanding amount' },
      ],
      'flat',
    ),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const price = r.num('price');
    const down = r.opt('downPayment') ?? 0;
    if (down >= price) throw new CalcError('The down payment must be less than the price.', 'downPayment');
    const annualRate = r.num('annualRatePct') / 100;
    const months = r.int('installments');
    const basis = r.choice('basis');
    const financed = price - down;

    let payment: number;
    if (basis === 'flat') {
      const markup = financed * annualRate * (months / 12);
      payment = (financed + markup) / months;
      out.note('Basis used: flat rate — markup is charged on the full financed amount for the whole term, so the effective rate is higher than the quoted rate.');
    } else {
      payment = amortizedPayment(financed, annualRate / 12, months);
      out.note('Basis used: reducing balance — markup is charged each month on the outstanding amount only.');
    }
    const totalInstallments = payment * months;

    out.pkr('Financed amount', financed);
    out.pkr('Monthly installment', payment, { emphasis: true });
    out.pkr('Total of installments', totalInstallments);
    out.pkr('Total markup', totalInstallments - financed);
    out.pkr('Total payable including down payment', totalInstallments + down);
    return out.done();
  },
  assumptions: [
    'Financed amount = price − down payment.',
    'Flat rate: total markup = financed amount × annual rate × (months ÷ 12); installment = (financed amount + markup) ÷ months.',
    'Reducing balance: equal monthly installments by amortisation, installment = P × r ÷ (1 − (1 + r)^−n) with r = annual rate ÷ 12. At a 0% rate both bases give financed amount ÷ months.',
    'The same quoted rate costs more on a flat basis than on a reducing balance. Each result states which basis was used.',
    'Balloon, quarterly or possession payments, development charges, processing fees and late-payment charges are not included.',
  ],
  caveat:
    'Check whether your plan quotes a flat rate or a reducing-balance rate — the result is labelled with the basis used. Confirm the schedule and all charges with the seller, developer or bank.',
  dataBasis: 'local-formula',
  example: {
    values: { price: 1000000, downPayment: 200000, annualRatePct: 12, installments: 24, basis: 'flat' },
    summary: (row) =>
      `As an illustration (12% is an example rate, not a quote), a Rs. 1,000,000 purchase with Rs. 200,000 down over 24 months on a flat rate finances ${row('Financed amount')} at ${row('Monthly installment')} a month, with ${row('Total markup')} of markup.`,
  },
});

const propertyCost = define({
  slug: 'property-cost',
  category: 'land-finance',
  name: 'Property acquisition cost calculator',
  label: 'Property cost',
  short: 'Add duty, taxes, commission and other costs you enter to a property price.',
  description:
    'Add up the cost of buying a property: the price plus transfer or stamp duty, taxes, agent commission and other fixed costs — all at percentages you enter.',
  fields: [
    numberField('propertyPrice', 'Property price', { unit: 'PKR', min: 1, max: 1e12 }),
    percentField('dutyPct', 'Transfer / stamp duty', {
      optional: true,
      step: 0.01,
      help: 'Total percentage of duty and registration fees that applies to you. Not assumed.',
    }),
    percentField('taxesPct', 'Taxes', {
      optional: true,
      step: 0.01,
      help: 'Total percentage of taxes payable by the buyer. Depends on your filer status. Not assumed.',
    }),
    percentField('commissionPct', 'Agent commission', { optional: true, step: 0.01 }),
    priceField('otherCosts', 'Other fixed costs', 'PKR', 'Legal fees, society transfer fee, documentation and similar.'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const price = r.num('propertyPrice');
    const lines: { label: string; pct?: number; amount?: number }[] = [
      { label: 'Transfer / stamp duty', pct: r.opt('dutyPct') },
      { label: 'Taxes', pct: r.opt('taxesPct') },
      { label: 'Agent commission', pct: r.opt('commissionPct') },
    ];
    const other = r.opt('otherCosts');

    out.pkr('Property price', price);
    let extras = 0;
    let missing = 0;
    for (const line of lines) {
      if (line.pct === undefined) {
        missing += 1;
        continue;
      }
      const amount = (price * line.pct) / 100;
      extras += amount;
      out.pkr(`${line.label} (${formatNumber(line.pct)}%)`, amount);
    }
    if (other !== undefined) {
      extras += other;
      out.pkr('Other fixed costs', other);
    }
    out.pkr('Total additional costs', extras);
    out.pkr('Total acquisition cost', price + extras, { emphasis: true });
    if (missing > 0) {
      out.note('Duty, tax and commission lines left blank are not included. These rates change, so none are assumed — enter the current percentages that apply to you.');
    }
    return out.done();
  },
  assumptions: [
    'Each percentage you enter is applied to the property price; other fixed costs are added as entered. Total = price + all entered costs.',
    'No duty, tax or commission rate is supplied or assumed. Blank lines are left out of the total.',
    'Duties and taxes may be charged on an official valuation (DC rate or FBR value) rather than the price you pay, and rates differ by province, authority and filer status. Adjust your percentages accordingly.',
    'Financing costs, renovation, utility connections and ongoing taxes are not included.',
  ],
  caveat:
    'Official duties and taxes change. Confirm the current rates and the value they apply to with the relevant authority, a tax consultant or a property lawyer before you budget.',
  dataBasis: 'user-rates',
  example: {
    values: { propertyPrice: 10000000, commissionPct: 1, otherCosts: 50000 },
    summary: (row) =>
      `As an illustration with duty and tax left blank, a ${row('Property price')} property with a 1% agent commission and Rs. 50,000 of other costs has ${row('Total additional costs')} of added costs, for a total of ${row('Total acquisition cost')}.`,
  },
});

export const landFinanceCalculators: CalculatorDef[] = [
  marla,
  kanal,
  squareFeet,
  squareYard,
  homeLoan,
  installment,
  propertyCost,
];
