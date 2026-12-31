/**
 * Construction calculators: budgets, concrete, masonry, steel, bulk materials and labour.
 * Pure formulas only. Prices are never assumed — every rate is typed in by the user.
 */
import { CalcError } from './types.ts';
import type { CalculatorDef, FieldOption } from './types.ts';
import {
  CEMENT_BAG_CUFT,
  CEMENT_BAG_KG,
  CONCRETE_DRY_FACTOR,
  CONCRETE_MIX_OPTIONS,
  MARLA_ASSUMPTION,
  MORTAR_DRY_FACTOR,
  MORTAR_MIX_OPTIONS,
  addCostLines,
  conventionField,
  define,
  formatNumber,
  mixShares,
  numberField,
  percentField,
  priceField,
  resultBuilder,
  selectField,
} from './shared.ts';
import {
  FT_PER_M,
  areaToSqFt,
  ceilCount,
  cuFtToCuM,
  ftToM,
  inToFt,
  marlaSqFt,
  volumeToCuFt,
} from './units.ts';
import type { AreaUnit, VolumeUnit } from './units.ts';

/* ------------------------------------------------------------------ */
/* Shared options                                                      */
/* ------------------------------------------------------------------ */

const PLOT_UNIT_OPTIONS: FieldOption[] = [
  { value: 'marla', label: 'Marla' },
  { value: 'kanal', label: 'Kanal' },
  { value: 'sqft', label: 'Square feet' },
];

const QUALITY_OPTIONS: FieldOption[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'premium', label: 'Premium' },
  { value: 'luxury', label: 'Luxury' },
];

export const CITY_OPTIONS: FieldOption[] = [
  { value: 'islamabad', label: 'Islamabad' },
  { value: 'rawalpindi', label: 'Rawalpindi' },
  { value: 'lahore', label: 'Lahore' },
  { value: 'karachi', label: 'Karachi' },
  { value: 'faisalabad', label: 'Faisalabad' },
  { value: 'multan', label: 'Multan' },
  { value: 'peshawar', label: 'Peshawar' },
  { value: 'quetta', label: 'Quetta' },
];

const VOLUME_UNIT_OPTIONS: FieldOption[] = [
  { value: 'cuft', label: 'Cubic feet (cu ft)' },
  { value: 'cum', label: 'Cubic metres (cu m)' },
];

const WALL_THICKNESS_OPTIONS: FieldOption[] = [
  { value: '4.5', label: '4.5 in — half-brick wall' },
  { value: '9', label: '9 in — full-brick wall' },
  { value: '13.5', label: '13.5 in — one-and-a-half-brick wall' },
];

const BRICK_SIZE_HELP =
  'Measure the actual brick without mortar. Many local bricks are slightly under the nominal 9 × 4.5 × 3 in.';

const brickSizeFields = () => [
  numberField('brickLength', 'Brick length', { unit: 'in', min: 1, max: 24, default: 9, help: BRICK_SIZE_HELP }),
  numberField('brickWidth', 'Brick width', { unit: 'in', min: 1, max: 24, default: 4.5 }),
  numberField('brickHeight', 'Brick height', { unit: 'in', min: 1, max: 24, default: 3 }),
  numberField('mortarJoint', 'Mortar joint thickness', { unit: 'in', min: 0, max: 2, step: 0.125, default: 0.375 }),
];

const BRICK_ASSUMPTIONS = [
  'Bricks per sq ft of wall face = 144 ÷ ((brick length + joint) × (brick height + joint)), multiplied by the number of bricks across the wall thickness.',
  'Bricks across the thickness = wall thickness ÷ (brick width + joint), rounded to the nearest whole brick (minimum 1): 1 for a 4.5 in wall, 2 for 9 in and 3 for 13.5 in with standard bricks.',
  'Default brick size 9 × 4.5 × 3 in with a 3/8 in (0.375 in) mortar joint — edit these to match the bricks actually delivered.',
];

/**
 * Brick count by the wall-face method.
 * perSqFt = 144 / ((L + j)(H + j)) × bricks across the wall thickness.
 */
function brickQuantity(
  netAreaSqFt: number,
  thicknessIn: number,
  brick: { length: number; width: number; height: number; joint: number },
  wastePct: number,
) {
  const across = Math.max(1, Math.round(thicknessIn / (brick.width + brick.joint)));
  const perSqFt = (144 / ((brick.length + brick.joint) * (brick.height + brick.joint))) * across;
  const net = netAreaSqFt * perSqFt;
  return { across, perSqFt, net, total: ceilCount(net * (1 + wastePct / 100)) };
}

/* ------------------------------------------------------------------ */
/* construction-cost                                                   */
/* ------------------------------------------------------------------ */

/*
 * The UI may pre-fill `plotSize`, `plotUnit`, `quality` and `city` (for example from
 * the homepage quick estimator or a query string). `quality` and `city` are labels
 * only: they are echoed in a note but never change the maths, because Spruce.pk does
 * not publish or assume construction rates — the rate per sq ft is always user-entered.
 */
const constructionCost = define({
  slug: 'construction-cost',
  category: 'construction',
  name: 'House construction cost calculator',
  label: 'Construction cost',
  short: 'Covered area and a build budget from your plot size and your own rate per sq ft.',
  description:
    'Work out the covered area of a house from the plot size, then multiply it by the construction rate your contractor has quoted to get a budget with contingency. No rate is assumed for you.',
  fields: [
    numberField('plotSize', 'Plot size', {
      min: 0.01,
      max: 1e7,
      help: 'Not needed if you enter the total covered area below.',
    }),
    selectField('plotUnit', 'Plot size unit', PLOT_UNIT_OPTIONS, 'marla'),
    conventionField(),
    percentField('coveragePct', 'Covered area per floor', {
      min: 1,
      default: 70,
      help: 'Share of the plot built on each floor after setbacks. Check your authority or society by-laws.',
    }),
    numberField('floors', 'Number of floors', { min: 1, max: 4, step: 1, default: 1 }),
    numberField('coveredArea', 'Total covered area (if known)', {
      unit: 'sq ft',
      min: 1,
      max: 1e8,
      optional: true,
      help: 'All floors together, from your drawings. Overrides plot size × covered % × floors.',
    }),
    selectField(
      'quality',
      'Construction quality',
      QUALITY_OPTIONS,
      'standard',
      'A label for your estimate only — it does not set or change any rate.',
    ),
    selectField('city', 'City', CITY_OPTIONS, 'islamabad', 'For your reference only — it does not change the result.'),
    priceField(
      'ratePerSqFt',
      'Construction rate',
      'PKR / sq ft',
      'The rate quoted by your contractor for the quality you want.',
    ),
    percentField('contingencyPct', 'Contingency', { default: 10 }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const unit = r.choice('plotUnit') as AreaUnit;
    const marla = marlaSqFt(r.choice('convention'));
    const quality = r.choiceLabel('quality');
    const city = r.choiceLabel('city');
    const plotSize = r.opt('plotSize');
    const direct = r.opt('coveredArea');
    const contingencyPct = r.num('contingencyPct');
    const rate = r.opt('ratePerSqFt');

    if (plotSize !== undefined) {
      out.add('Plot area', areaToSqFt(plotSize, unit, marla), 'sq ft');
      if (unit !== 'sqft') out.note(`Plot area uses 1 marla = ${formatNumber(marla)} sq ft (1 kanal = 20 marla).`);
    }

    let covered: number;
    if (direct !== undefined) {
      covered = direct;
      out.note('Using the total covered area you entered; covered % and number of floors are ignored.');
    } else {
      if (plotSize === undefined) {
        throw new CalcError('Enter the plot size, or the total covered area if you know it.', 'plotSize');
      }
      const coveragePct = r.num('coveragePct');
      const floors = r.int('floors');
      const perFloor = (areaToSqFt(plotSize, unit, marla) * coveragePct) / 100;
      covered = perFloor * floors;
      out.add('Covered area per floor', perFloor, 'sq ft');
    }
    out.add('Total covered area', covered, 'sq ft', { emphasis: rate === undefined });

    if (rate === undefined) {
      out.note('Enter a construction rate per sq ft to see a cost estimate.');
    } else {
      const base = covered * rate;
      const contingency = (base * contingencyPct) / 100;
      out.pkr('Base construction cost', base);
      out.pkr(`Contingency (${formatNumber(contingencyPct)}%)`, contingency);
      out.pkr('Estimated total cost', base + contingency, { emphasis: true });
      out.note(
        `Estimate for ${quality.toLowerCase()} construction in ${city}, at the rate you entered. Quality and city are labels only and do not change the maths.`,
      );
    }
    return out.done();
  },
  assumptions: [
    MARLA_ASSUMPTION,
    'Covered area = plot area × covered % per floor × number of floors (default 70% per floor). Entering a total covered area overrides this.',
    'Cost = covered area × the rate per sq ft you enter, plus a contingency (default 10%). No rate is supplied by Spruce.pk.',
    'Construction quality and city are labels for your reference; they do not change the calculation.',
    'Excludes land, design and approval fees, utility connections, boundary wall, external works, furniture and taxes unless your rate already includes them.',
  ],
  caveat:
    'This is an estimate only. Have a qualified engineer and your contractor verify the covered area, scope and rate before you commit to a budget.',
  dataBasis: 'user-rates',
  example: {
    values: { plotSize: 10, plotUnit: 'marla', convention: '272.25', coveragePct: 70, floors: 2 },
    summary: (row) =>
      `A 10 marla plot at 272.25 sq ft per marla is ${row('Plot area')} sq ft; at 70% coverage on 2 floors the covered area is ${row('Total covered area')} sq ft, ready to multiply by your own rate per sq ft.`,
  },
});

/* ------------------------------------------------------------------ */
/* grey-structure                                                      */
/* ------------------------------------------------------------------ */

const greyStructure = define({
  slug: 'grey-structure',
  category: 'construction',
  name: 'Grey structure cost calculator',
  label: 'Grey structure',
  short: 'Rough brick, cement, steel, sand and crush quantities, priced at your own rates.',
  description:
    'Estimate the main grey-structure materials from the covered area using editable per-sq-ft planning averages, then price each line with the rates you are actually being quoted.',
  fields: [
    numberField('coveredArea', 'Covered area', { unit: 'sq ft', min: 1, max: 1e8 }),
    numberField('bricksPerSqFt', 'Bricks per sq ft', { unit: 'bricks / sq ft', min: 0, max: 200, default: 28 }),
    numberField('cementBagsPerSqFt', 'Cement per sq ft', {
      unit: 'bags / sq ft',
      min: 0,
      max: 10,
      step: 0.01,
      default: 0.4,
    }),
    numberField('steelKgPerSqFt', 'Steel per sq ft', { unit: 'kg / sq ft', min: 0, max: 50, step: 0.05, default: 2.25 }),
    numberField('sandCuFtPerSqFt', 'Sand per sq ft', { unit: 'cu ft / sq ft', min: 0, max: 50, step: 0.1, default: 1.8 }),
    numberField('crushCuFtPerSqFt', 'Crush per sq ft', {
      unit: 'cu ft / sq ft',
      min: 0,
      max: 50,
      step: 0.1,
      default: 0.9,
    }),
    percentField('wastagePct', 'Wastage allowance', { default: 5 }),
    priceField('brickPricePer1000', 'Brick price', 'PKR / 1,000 bricks'),
    priceField('cementPricePerBag', 'Cement price', 'PKR / bag'),
    priceField('steelPricePerKg', 'Steel price', 'PKR / kg'),
    priceField('sandPricePerCuFt', 'Sand price', 'PKR / cu ft'),
    priceField('crushPricePerCuFt', 'Crush price', 'PKR / cu ft'),
    priceField('labourRatePerSqFt', 'Labour rate', 'PKR / sq ft'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const area = r.num('coveredArea');
    const waste = 1 + r.num('wastagePct') / 100;

    const bricks = ceilCount(area * r.num('bricksPerSqFt') * waste);
    const bags = ceilCount(area * r.num('cementBagsPerSqFt') * waste);
    const steelKg = area * r.num('steelKgPerSqFt') * waste;
    const sand = area * r.num('sandCuFtPerSqFt') * waste;
    const crush = area * r.num('crushCuFtPerSqFt') * waste;

    const price = (id: string, quantity: number) => {
      const rate = r.opt(id);
      return rate === undefined ? undefined : quantity * rate;
    };
    const labourCost = price('labourRatePerSqFt', area);
    const brickCost = price('brickPricePer1000', bricks / 1000);
    const cementCost = price('cementPricePerBag', bags);
    const steelCost = price('steelPricePerKg', steelKg);
    const sandCost = price('sandPricePerCuFt', sand);
    const crushCost = price('crushPricePerCuFt', crush);
    // Without any rate the quantities are the headline; with rates the total is.
    const emphasis = [labourCost, brickCost, cementCost, steelCost, sandCost, crushCost].every((c) => c === undefined);

    out.count('Bricks', bricks, 'bricks', { emphasis });
    out.count('Cement', bags, 'bags', { emphasis });
    out.add('Steel', steelKg, 'kg', { emphasis });
    out.add('Sand', sand, 'cu ft', { emphasis });
    out.add('Crush', crush, 'cu ft', { emphasis });
    addCostLines(
      out,
      [
        {
          label: 'Bricks cost',
          amount: brickCost,
          missing: 'Enter a price per 1,000 bricks to see the brick cost.',
        },
        {
          label: 'Cement cost',
          amount: cementCost,
          missing: 'Enter a price per bag to see the cement cost.',
        },
        {
          label: 'Steel cost',
          amount: steelCost,
          missing: 'Enter a price per kg to see the steel cost.',
        },
        {
          label: 'Sand cost',
          amount: sandCost,
          missing: 'Enter a price per cu ft to see the sand cost.',
        },
        {
          label: 'Crush cost',
          amount: crushCost,
          missing: 'Enter a price per cu ft to see the crush cost.',
        },
        {
          label: 'Labour cost',
          amount: labourCost,
          missing: 'Enter a labour rate per sq ft to see the labour cost.',
        },
      ],
      'Grey structure total (priced lines)',
    );
    return out.done();
  },
  assumptions: [
    'Quantities are rough planning averages per sq ft of covered area for a typical brick-masonry house with RCC slabs — not a take-off from your drawings.',
    'Defaults: 28 bricks, 0.4 cement bags (50 kg), 2.25 kg steel, 1.8 cu ft sand and 0.9 cu ft crush per sq ft. Typical ranges are roughly 25–32 bricks, 0.35–0.5 bags, 2–3 kg steel, 1.5–2.5 cu ft sand and 0.75–1.2 cu ft crush; edit them to match your design.',
    'A wastage allowance (default 5%) is added to every material. Bricks and cement bags are rounded up.',
    'Costs use only the rates you enter; lines without a rate are left out of the total. Labour cost = covered area × your labour rate.',
    'Excludes excavation and filling beyond normal, waterproofing, termite treatment, conduits and pipes, doors and windows, and all finishing.',
  ],
  caveat:
    'The per-sq-ft quantity assumptions are disclosed planning averages, not a design. Ask your engineer or contractor for a bill of quantities from the structural drawings before buying materials.',
  dataBasis: 'user-rates',
  example: {
    values: { coveredArea: 2000 },
    summary: (row) =>
      `For 2,000 sq ft of covered area with the default averages and 5% wastage, the estimate is ${row('Bricks')} bricks, ${row('Cement')} cement bags, ${row('Steel')} kg of steel, ${row('Sand')} cu ft of sand and ${row('Crush')} cu ft of crush.`,
  },
});

/* ------------------------------------------------------------------ */
/* turnkey-cost                                                        */
/* ------------------------------------------------------------------ */

const turnkeyCost = define({
  slug: 'turnkey-cost',
  category: 'construction',
  name: 'Turnkey construction cost calculator',
  label: 'Turnkey cost',
  short: 'Add finishing, fixtures and labour to your grey structure estimate for a turnkey total.',
  description:
    'Start from your grey structure estimate and add finishing at your rate per sq ft plus allowances for fixtures and labour to see a turnkey budget.',
  fields: [
    numberField('greyStructureCost', 'Grey structure estimate', {
      unit: 'PKR',
      min: 1,
      max: 1e12,
      help: 'Your own figure, for example from the grey structure calculator or a contractor quotation.',
    }),
    numberField('coveredArea', 'Covered area', { unit: 'sq ft', min: 1, max: 1e8 }),
    priceField('finishingRatePerSqFt', 'Finishing rate', 'PKR / sq ft'),
    priceField('fixturesAllowance', 'Fixtures allowance', 'PKR', 'Sanitary ware, lights, fans, kitchen and wardrobes.'),
    priceField('labourAllowance', 'Labour allowance', 'PKR', 'Finishing labour not already inside your rates.'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const grey = r.num('greyStructureCost');
    const area = r.num('coveredArea');
    const rate = r.opt('finishingRatePerSqFt');
    const fixtures = r.opt('fixturesAllowance');
    const labour = r.opt('labourAllowance');

    out.pkr('Grey structure (your estimate)', grey);
    let total = grey;
    if (rate === undefined) {
      out.note('Enter a finishing rate per sq ft to see the finishing cost.');
    } else {
      out.pkr('Finishing cost', area * rate);
      total += area * rate;
    }
    if (fixtures !== undefined) {
      out.pkr('Fixtures allowance', fixtures);
      total += fixtures;
    }
    if (labour !== undefined) {
      out.pkr('Labour allowance', labour);
      total += labour;
    }
    out.pkr('Turnkey total (entered items)', total, { emphasis: true });
    out.add('Total per sq ft of covered area', total / area, 'PKR / sq ft');
    if (rate === undefined || fixtures === undefined || labour === undefined) {
      out.note('The total includes only the items you have entered.');
    }
    return out.done();
  },
  assumptions: [
    'Turnkey total = your grey structure estimate + (covered area × your finishing rate) + fixtures allowance + labour allowance.',
    'Every amount is entered by you; nothing is priced by Spruce.pk.',
    'Scope exclusions: land, design and approval fees, utility connections, boundary wall and external development, furniture, appliances, solar, landscaping and taxes are not included unless you add them to an allowance.',
  ],
  caveat:
    'A turnkey figure depends on what is in scope. Confirm the inclusions and exclusions in writing with your contractor, and treat this total as an estimate.',
  dataBasis: 'user-rates',
  example: {
    values: {
      greyStructureCost: 6000000,
      coveredArea: 2000,
      finishingRatePerSqFt: 1000,
      fixturesAllowance: 500000,
      labourAllowance: 300000,
    },
    summary: (row) =>
      `With illustrative round figures (not market rates) — a ${row('Grey structure (your estimate)')} grey structure, 2,000 sq ft finished at Rs. 1,000 per sq ft, and allowances of Rs. 500,000 for fixtures and Rs. 300,000 for labour — the turnkey total is ${row('Turnkey total (entered items)')}.`,
  },
});

/* ------------------------------------------------------------------ */
/* concrete-volume                                                     */
/* ------------------------------------------------------------------ */

const concreteVolume = define({
  slug: 'concrete-volume',
  category: 'construction',
  name: 'Concrete volume calculator',
  label: 'Concrete volume',
  short: 'Concrete volume for slabs, footings and columns, with cement bags, sand and crush.',
  description:
    'Calculate the wet volume of a slab, footing or column and break it into cement bags, sand and crush for a nominal mix.',
  fields: [
    selectField(
      'shape',
      'Element',
      [
        { value: 'slab', label: 'Slab or footing (rectangular)' },
        { value: 'column-rect', label: 'Column (rectangular)' },
        { value: 'column-round', label: 'Column (circular)' },
      ],
      'slab',
    ),
    selectField(
      'unit',
      'Dimension unit',
      [
        { value: 'ft', label: 'Feet (ft)' },
        { value: 'm', label: 'Metres (m)' },
      ],
      'ft',
      'All dimensions use this unit. In feet, enter inches as a decimal: 6 in = 0.5 ft.',
    ),
    numberField('length', 'Length (or column side A)', {
      min: 0.01,
      max: 1e5,
      optional: true,
      help: 'Slab, footing and rectangular column only.',
    }),
    numberField('width', 'Width (or column side B)', {
      min: 0.01,
      max: 1e5,
      optional: true,
      help: 'Slab, footing and rectangular column only.',
    }),
    numberField('diameter', 'Diameter', { min: 0.01, max: 1e5, optional: true, help: 'Circular column only.' }),
    numberField('depth', 'Thickness / depth (or column height)', { min: 0.01, max: 1e5 }),
    numberField('quantity', 'Number of identical elements', { min: 1, max: 1e5, step: 1, default: 1 }),
    selectField('mix', 'Mix ratio', CONCRETE_MIX_OPTIONS, '1:2:4'),
    numberField('dryFactor', 'Dry volume factor', { min: 1, max: 2, step: 0.01, default: CONCRETE_DRY_FACTOR }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const shape = r.choice('shape');
    const toFt = r.choice('unit') === 'm' ? FT_PER_M : 1;
    // Read every dimension up front so an invalid value is reported even when the shape ignores it.
    const dims = { length: r.opt('length'), width: r.opt('width'), diameter: r.opt('diameter') };
    const need = (id: keyof typeof dims, message: string): number => {
      const value = dims[id];
      if (value === undefined) throw new CalcError(message, id);
      return value * toFt;
    };

    let section: number;
    if (shape === 'column-round') {
      const diameter = need('diameter', 'Enter the column diameter.');
      section = (Math.PI * diameter * diameter) / 4;
    } else {
      const isSlab = shape === 'slab';
      const length = need('length', isSlab ? 'Enter the slab or footing length.' : 'Enter column side A.');
      const width = need('width', isSlab ? 'Enter the slab or footing width.' : 'Enter column side B.');
      section = length * width;
    }
    const depth = r.num('depth') * toFt;
    const quantity = r.int('quantity');
    const shares = mixShares(r.choice('mix'));
    const dryFactor = r.num('dryFactor');

    const wet = section * depth * quantity;
    const dry = wet * dryFactor;
    out.add('Wet concrete volume', wet, 'cu ft', { emphasis: true });
    out.add('Wet concrete volume (metric)', cuFtToCuM(wet), 'cu m');
    out.count('Cement', (dry * shares.cement) / CEMENT_BAG_CUFT, 'bags (50 kg)', { emphasis: true });
    out.add('Sand', dry * shares.sand, 'cu ft');
    out.add('Crush (aggregate)', dry * shares.aggregate, 'cu ft');
    return out.done();
  },
  assumptions: [
    'Wet volume = length × width × thickness (or π × diameter² ÷ 4 × height for a circular column) × number of elements.',
    'Dry material volume = wet volume × 1.54 (editable) to allow for voids and shrinkage.',
    'Materials are split by the nominal volumetric mix ratio (cement : sand : crush).',
    'One 50 kg cement bag ≈ 1.25 cu ft. Bags are rounded up.',
    'No wastage is added and steel reinforcement volume is not deducted.',
  ],
  caveat:
    'This does not replace the structural specification. The mix, grade and dimensions must come from your structural engineer’s drawings.',
  dataBasis: 'local-formula',
  example: {
    values: { shape: 'slab', unit: 'ft', length: 20, width: 15, depth: 0.5, quantity: 1, mix: '1:2:4' },
    summary: (row) =>
      `A 20 × 15 ft slab 0.5 ft (6 in) thick is ${row('Wet concrete volume')} cu ft (${row('Wet concrete volume (metric)')} cu m) of concrete; at 1:2:4 that needs ${row('Cement')} cement bags, ${row('Sand')} cu ft of sand and ${row('Crush (aggregate)')} cu ft of crush.`,
  },
});

/* ------------------------------------------------------------------ */
/* brick                                                               */
/* ------------------------------------------------------------------ */

const brick = define({
  slug: 'brick',
  category: 'construction',
  name: 'Brick calculator',
  label: 'Brick',
  short: 'Bricks needed for a wall from its length, height and thickness, less openings.',
  description:
    'Count the bricks for a wall after deducting doors and windows, using your brick size, mortar joint and a wastage allowance.',
  fields: [
    numberField('wallLength', 'Wall length', { unit: 'ft', min: 0.01, max: 1e6 }),
    numberField('wallHeight', 'Wall height', { unit: 'ft', min: 0.01, max: 1e4 }),
    selectField('thickness', 'Wall thickness', WALL_THICKNESS_OPTIONS, '9'),
    numberField('openingsArea', 'Openings (doors and windows)', {
      unit: 'sq ft',
      min: 0,
      max: 1e9,
      optional: true,
      default: 0,
    }),
    ...brickSizeFields(),
    percentField('wastePct', 'Wastage allowance', { default: 5 }),
    priceField('pricePer1000', 'Brick price', 'PKR / 1,000 bricks'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const gross = r.num('wallLength') * r.num('wallHeight');
    const openings = r.num('openingsArea');
    if (openings > gross) {
      throw new CalcError('Openings cannot be larger than the wall area.', 'openingsArea');
    }
    const net = gross - openings;
    const quantity = brickQuantity(
      net,
      Number(r.choice('thickness')),
      {
        length: r.num('brickLength'),
        width: r.num('brickWidth'),
        height: r.num('brickHeight'),
        joint: r.num('mortarJoint'),
      },
      r.num('wastePct'),
    );
    const price = r.opt('pricePer1000');

    out.add('Net wall area', net, 'sq ft');
    out.add('Bricks per sq ft of wall', quantity.perSqFt, 'bricks / sq ft');
    out.count('Bricks needed (with wastage)', quantity.total, 'bricks', { emphasis: true });
    if (price === undefined) {
      out.note('Enter a price per 1,000 bricks to see a cost estimate.');
    } else {
      out.pkr('Brick cost', (quantity.total / 1000) * price, { emphasis: true });
    }
    return out.done();
  },
  assumptions: [
    'Net wall area = length × height − openings.',
    ...BRICK_ASSUMPTIONS,
    'A wastage allowance (default 5%) covers breakage and cutting; the count is rounded up to a whole brick.',
    'Cost = bricks ÷ 1,000 × the price you enter. Mortar, labour and transport are not included.',
  ],
  caveat:
    'Actual brick dimensions vary between kilns and batches. Measure the bricks you are buying and confirm the count with your mason or contractor.',
  dataBasis: 'user-rates',
  example: {
    values: { wallLength: 20, wallHeight: 10, thickness: '9', openingsArea: 21 },
    summary: (row) =>
      `A 20 × 10 ft, 9 in wall with 21 sq ft of openings has ${row('Net wall area')} sq ft of brickwork and needs about ${row('Bricks needed (with wastage)')} bricks including 5% wastage.`,
  },
});

/* ------------------------------------------------------------------ */
/* cement                                                              */
/* ------------------------------------------------------------------ */

const cement = define({
  slug: 'cement',
  category: 'construction',
  name: 'Cement calculator',
  label: 'Cement',
  short: 'Cement bags for a volume of concrete, mortar or plaster at a chosen mix.',
  description:
    'Convert a wet volume of concrete or mortar into cement bags for a nominal mix, with an editable dry-volume factor and wastage.',
  fields: [
    numberField('volume', 'Wet volume', { min: 0.01, max: 1e9 }),
    selectField('volumeUnit', 'Volume unit', VOLUME_UNIT_OPTIONS, 'cuft'),
    selectField('mix', 'Mix ratio', [...CONCRETE_MIX_OPTIONS, ...MORTAR_MIX_OPTIONS], '1:2:4'),
    numberField('dryFactor', 'Dry volume factor', {
      min: 1,
      max: 2,
      step: 0.01,
      default: CONCRETE_DRY_FACTOR,
      help: 'Use about 1.54 for concrete and about 1.33 for mortar or plaster.',
    }),
    numberField('bagWeight', 'Bag weight', { unit: 'kg', min: 1, max: 100, default: CEMENT_BAG_KG }),
    percentField('wastagePct', 'Wastage allowance', { default: 5 }),
    priceField('pricePerBag', 'Cement price', 'PKR / bag'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const wet = volumeToCuFt(r.num('volume'), r.choice('volumeUnit') as VolumeUnit);
    const shares = mixShares(r.choice('mix'));
    const dry = wet * r.num('dryFactor');
    const bagWeight = r.num('bagWeight');
    const kgPerCuFt = CEMENT_BAG_KG / CEMENT_BAG_CUFT;
    const cementKg = dry * shares.cement * kgPerCuFt * (1 + r.num('wastagePct') / 100);
    const bags = ceilCount(cementKg / bagWeight);
    const price = r.opt('pricePerBag');

    out.add('Dry material volume', dry, 'cu ft');
    out.add('Cement weight (with wastage)', cementKg, 'kg');
    out.count('Cement bags', bags, `bags (${formatNumber(bagWeight)} kg)`, { emphasis: true });
    if (price === undefined) {
      out.note('Enter a price per bag to see a cost estimate.');
    } else {
      out.pkr('Cement cost', bags * price, { emphasis: true });
    }
    return out.done();
  },
  assumptions: [
    'Dry volume = wet volume × dry factor (default 1.54 for concrete; use about 1.33 for mortar or plaster).',
    'Cement volume = dry volume × cement share of the nominal mix (for 1:2:4, 1 part in 7).',
    'Loose cement is taken as 40 kg per cu ft, i.e. a 50 kg bag ≈ 1.25 cu ft.',
    'A wastage allowance (default 5%) is added and bags are rounded up.',
  ],
  caveat:
    'The mix must be professionally specified. Use the ratio or grade given by your structural engineer, not a mix chosen to reduce the bag count.',
  dataBasis: 'user-rates',
  example: {
    values: { volume: 150, volumeUnit: 'cuft', mix: '1:2:4' },
    summary: (row) =>
      `150 cu ft of 1:2:4 concrete has ${row('Dry material volume')} cu ft of dry material and needs ${row('Cement bags')} bags of 50 kg cement including 5% wastage.`,
  },
});

/* ------------------------------------------------------------------ */
/* steel                                                               */
/* ------------------------------------------------------------------ */

const steel = define({
  slug: 'steel',
  category: 'construction',
  name: 'Steel weight calculator',
  label: 'Steel',
  short: 'Weight of reinforcement bars from diameter, length and count (d² ÷ 162).',
  description:
    'Convert a number of steel bars of a given diameter and length into kilograms and tonnes, with a cutting-waste allowance.',
  fields: [
    numberField('barDiameter', 'Bar diameter', { unit: 'mm', min: 6, max: 50 }),
    numberField('barLength', 'Length of each bar', { unit: 'ft', min: 0.1, max: 1000, default: 40 }),
    numberField('barCount', 'Number of bars', { min: 1, max: 1e7, step: 1 }),
    percentField('wastePct', 'Cutting waste', { default: 3 }),
    priceField('pricePerKg', 'Steel price', 'PKR / kg'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const diameter = r.num('barDiameter');
    const lengthFt = r.num('barLength') * r.int('barCount');
    const kgPerMetre = (diameter * diameter) / 162;
    const kg = ftToM(lengthFt) * kgPerMetre * (1 + r.num('wastePct') / 100);
    const price = r.opt('pricePerKg');

    out.add('Total bar length', lengthFt, 'ft');
    out.add('Total bar length (metric)', ftToM(lengthFt), 'm');
    out.add('Unit weight', kgPerMetre, 'kg / m', { dp: 3 });
    out.add('Steel weight (with waste)', kg, 'kg', { emphasis: true });
    out.add('Steel weight in tonnes', kg / 1000, 'tonnes', { dp: 3 });
    if (price === undefined) {
      out.note('Enter a price per kg to see a cost estimate.');
    } else {
      out.pkr('Steel cost', kg * price, { emphasis: true });
    }
    return out.done();
  },
  assumptions: [
    'Unit weight of a round steel bar = d² ÷ 162 kg per metre, with d in mm (steel density 7,850 kg per cu m).',
    'Weight = total length in metres × unit weight, plus a cutting-waste allowance (default 3%).',
    'Standard bar length is taken as 40 ft by default; 1 tonne = 1,000 kg.',
    'Rolling tolerance means delivered bars can weigh slightly more or less than the theoretical figure.',
  ],
  caveat:
    'This tool does no structural reinforcement design. Bar sizes, spacing and quantities must come from your structural engineer’s drawings and bar bending schedule.',
  dataBasis: 'user-rates',
  example: {
    values: { barDiameter: 12, barLength: 40, barCount: 100 },
    summary: (row) =>
      `100 bars of 12 mm steel, 40 ft each, total ${row('Total bar length')} ft and weigh about ${row('Steel weight (with waste)')} kg (${row('Steel weight in tonnes')} tonnes) including 3% cutting waste.`,
  },
});

/* ------------------------------------------------------------------ */
/* sand & gravel                                                       */
/* ------------------------------------------------------------------ */

type BulkConfig = {
  slug: string;
  name: string;
  label: string;
  short: string;
  description: string;
  material: string;
  share: 'sand' | 'aggregate';
  basisOptions: FieldOption[];
  allowanceLabel: string;
  allowanceDefault: number;
  densityDefault: number;
  densityNote: string;
  caveat: string;
  exampleSummary: (row: (label: string) => string) => string;
};

function bulkMaterial(cfg: BulkConfig): CalculatorDef {
  const title = cfg.material.charAt(0).toUpperCase() + cfg.material.slice(1);
  return define({
    slug: cfg.slug,
    category: 'construction',
    name: cfg.name,
    label: cfg.label,
    short: cfg.short,
    description: cfg.description,
    fields: [
      numberField('volume', 'Volume', { min: 0.01, max: 1e9 }),
      selectField('volumeUnit', 'Volume unit', VOLUME_UNIT_OPTIONS, 'cuft'),
      selectField(
        'basis',
        'What is this volume?',
        [{ value: 'direct', label: `The ${cfg.material} itself` }, ...cfg.basisOptions],
        'direct',
        `Choose a mix to work out the ${cfg.material} share of a wet concrete or mortar volume.`,
      ),
      percentField('allowancePct', cfg.allowanceLabel, { default: cfg.allowanceDefault }),
      numberField('density', 'Bulk density', { unit: 'kg / cu m', min: 500, max: 3000, default: cfg.densityDefault }),
      priceField('pricePerCuFt', `${title} price`, 'PKR / cu ft'),
    ],
    compute: (r) => {
      const out = resultBuilder();
      const entered = volumeToCuFt(r.num('volume'), r.choice('volumeUnit') as VolumeUnit);
      const basis = r.choice('basis');
      let net = entered;
      if (basis !== 'direct') {
        const shares = mixShares(basis, 'basis');
        const dryFactor = shares.isConcrete ? CONCRETE_DRY_FACTOR : MORTAR_DRY_FACTOR;
        net = entered * dryFactor * shares[cfg.share];
        out.note(
          `${title} share of ${basis} ${shares.isConcrete ? 'concrete' : 'mortar'}: wet volume × ${dryFactor} × ${cfg.share === 'sand' ? 'sand' : 'crush'} share of the mix.`,
        );
      }
      const cuFt = net * (1 + r.num('allowancePct') / 100);
      const cuM = cuFtToCuM(cuFt);
      const price = r.opt('pricePerCuFt');

      out.add(`${title} required`, cuFt, 'cu ft', { emphasis: true });
      out.add(`${title} required (metric)`, cuM, 'cu m');
      out.add('Approximate weight', (cuM * r.num('density')) / 1000, 'tonnes');
      if (price === undefined) {
        out.note('Enter a price per cu ft to see a cost estimate.');
      } else {
        out.pkr(`${title} cost`, cuFt * price, { emphasis: true });
      }
      return out.done();
    },
    assumptions: [
      `Entered directly, the volume is treated as the ${cfg.material} quantity. With a mix selected, ${cfg.material} = wet volume × dry factor (1.54 for concrete, 1.33 for mortar) × its share of the mix.`,
      `${cfg.allowanceLabel} (default ${cfg.allowanceDefault}%) is added on top.`,
      cfg.densityNote,
      'Weight in tonnes = volume in cu m × density ÷ 1,000. 1 cu m = 35.31 cu ft.',
    ],
    caveat: cfg.caveat,
    dataBasis: 'user-rates',
    example: {
      values: { volume: 150, volumeUnit: 'cuft', basis: '1:2:4' },
      summary: cfg.exampleSummary,
    },
  });
}

const sand = bulkMaterial({
  slug: 'sand',
  name: 'Sand calculator',
  label: 'Sand',
  short: 'Sand volume and approximate weight for concrete, mortar or a direct quantity.',
  description:
    'Work out how much sand to order, either directly or as the sand share of a concrete or mortar volume, with a bulking and wastage allowance.',
  material: 'sand',
  share: 'sand',
  basisOptions: [
    { value: '1:2:4', label: 'Wet concrete, 1:2:4 mix' },
    { value: '1:1.5:3', label: 'Wet concrete, 1:1.5:3 mix' },
    { value: '1:3:6', label: 'Wet concrete, 1:3:6 mix' },
    { value: '1:4', label: 'Wet mortar, 1:4 mix' },
    { value: '1:5', label: 'Wet mortar, 1:5 mix' },
    { value: '1:6', label: 'Wet mortar, 1:6 mix' },
  ],
  allowanceLabel: 'Bulking and wastage allowance',
  allowanceDefault: 10,
  densityDefault: 1600,
  densityNote:
    'Bulk density defaults to 1,600 kg per cu m for dry sand; damp sand bulks up and weighs differently, so edit it for your source.',
  caveat:
    'Verify the density and moisture of the sand on site. Damp sand can bulk by 20–30%, so confirm the order quantity with your supplier or site engineer.',
  exampleSummary: (row) =>
    `150 cu ft of 1:2:4 concrete needs about ${row('Sand required')} cu ft (${row('Sand required (metric)')} cu m) of sand including a 10% allowance — roughly ${row('Approximate weight')} tonnes at 1,600 kg per cu m.`,
});

const gravel = bulkMaterial({
  slug: 'gravel',
  name: 'Gravel and crush calculator',
  label: 'Gravel',
  short: 'Crush or gravel volume and approximate weight for concrete or a direct quantity.',
  description:
    'Work out how much crush (coarse aggregate) or gravel to order, either directly or as the aggregate share of a concrete volume.',
  material: 'crush',
  share: 'aggregate',
  basisOptions: [
    { value: '1:2:4', label: 'Wet concrete, 1:2:4 mix' },
    { value: '1:1.5:3', label: 'Wet concrete, 1:1.5:3 mix' },
    { value: '1:3:6', label: 'Wet concrete, 1:3:6 mix' },
  ],
  allowanceLabel: 'Wastage allowance',
  allowanceDefault: 5,
  densityDefault: 1500,
  densityNote:
    'Bulk density defaults to 1,500 kg per cu m for crushed stone; it varies with stone type, grading and compaction.',
  caveat:
    'Verify the materials on site. Aggregate size, grading and density differ between quarries, so confirm the quantity with your supplier or site engineer.',
  exampleSummary: (row) =>
    `150 cu ft of 1:2:4 concrete needs about ${row('Crush required')} cu ft (${row('Crush required (metric)')} cu m) of crush including 5% wastage — roughly ${row('Approximate weight')} tonnes at 1,500 kg per cu m.`,
});

/* ------------------------------------------------------------------ */
/* mortar                                                              */
/* ------------------------------------------------------------------ */

const mortar = define({
  slug: 'mortar',
  category: 'construction',
  name: 'Mortar calculator',
  label: 'Mortar',
  short: 'Cement bags and sand for a layer of cement–sand mortar over a wall area.',
  description:
    'Estimate the mortar volume for a given area and thickness, and split it into cement bags and sand for a 1:4, 1:5 or 1:6 mix.',
  fields: [
    numberField('wallArea', 'Wall area', { unit: 'sq ft', min: 0.01, max: 1e9 }),
    numberField('thickness', 'Mortar thickness', { unit: 'in', min: 0.05, max: 6, step: 0.125, default: 0.5 }),
    selectField('mix', 'Mix ratio', MORTAR_MIX_OPTIONS, '1:4'),
    numberField('dryFactor', 'Dry volume factor', { min: 1, max: 2, step: 0.01, default: MORTAR_DRY_FACTOR }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const wet = r.num('wallArea') * inToFt(r.num('thickness'));
    const shares = mixShares(r.choice('mix'));
    const dry = wet * r.num('dryFactor');

    out.add('Wet mortar volume', wet, 'cu ft');
    out.add('Wet mortar volume (metric)', cuFtToCuM(wet), 'cu m');
    out.count('Cement', (dry * shares.cement) / CEMENT_BAG_CUFT, 'bags (50 kg)', { emphasis: true });
    out.add('Sand', dry * shares.sand, 'cu ft', { emphasis: true });
    return out.done();
  },
  assumptions: [
    'Wet mortar volume = area × thickness (default 0.5 in).',
    'Dry volume = wet volume × 1.33 (editable) to allow for voids in sand and shrinkage.',
    'Cement and sand are split by the volumetric mix ratio; one 50 kg cement bag ≈ 1.25 cu ft. Bags are rounded up.',
    'No wastage is added. For the joints inside brickwork, the mortar volume depends on brick size and bond and should be measured by your mason.',
  ],
  caveat:
    'These quantities rest on the disclosed assumptions above. Confirm the mix and thickness with your site engineer or mason before ordering.',
  dataBasis: 'local-formula',
  example: {
    values: { wallArea: 1000, thickness: 0.5, mix: '1:4' },
    summary: (row) =>
      `A 0.5 in layer of 1:4 mortar over 1,000 sq ft is ${row('Wet mortar volume')} cu ft wet and needs ${row('Cement')} cement bags and ${row('Sand')} cu ft of sand.`,
  },
});

/* ------------------------------------------------------------------ */
/* boundary-wall                                                       */
/* ------------------------------------------------------------------ */

const boundaryWall = define({
  slug: 'boundary-wall',
  category: 'construction',
  name: 'Boundary wall calculator',
  label: 'Boundary wall',
  short: 'Bricks and cost for a boundary wall from its length, height and thickness.',
  description:
    'Count the bricks for a boundary wall and price the bricks and labour with your own rates.',
  fields: [
    numberField('length', 'Wall length', { unit: 'ft', min: 0.01, max: 1e6 }),
    numberField('height', 'Wall height', { unit: 'ft', min: 0.01, max: 100 }),
    selectField('thickness', 'Wall thickness', WALL_THICKNESS_OPTIONS, '9'),
    ...brickSizeFields(),
    percentField('wastePct', 'Wastage allowance', { default: 5 }),
    priceField('pricePer1000', 'Brick price', 'PKR / 1,000 bricks'),
    priceField('labourRatePerSqFt', 'Labour rate', 'PKR / sq ft of wall'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const area = r.num('length') * r.num('height');
    const quantity = brickQuantity(
      area,
      Number(r.choice('thickness')),
      {
        length: r.num('brickLength'),
        width: r.num('brickWidth'),
        height: r.num('brickHeight'),
        joint: r.num('mortarJoint'),
      },
      r.num('wastePct'),
    );
    const price = r.opt('pricePer1000');
    const labourRate = r.opt('labourRatePerSqFt');

    out.add('Wall area (one face)', area, 'sq ft');
    out.count('Bricks needed (with wastage)', quantity.total, 'bricks', { emphasis: true });
    addCostLines(
      out,
      [
        {
          label: 'Brick cost',
          amount: price === undefined ? undefined : (quantity.total / 1000) * price,
          missing: 'Enter a price per 1,000 bricks to see the brick cost.',
        },
        {
          label: 'Labour cost',
          amount: labourRate === undefined ? undefined : area * labourRate,
          missing: 'Enter a labour rate per sq ft to see the labour cost.',
        },
      ],
      'Total (priced lines)',
    );
    return out.done();
  },
  assumptions: [
    'Wall area = length × height, measured on one face, with no deduction for gates or pillars.',
    ...BRICK_ASSUMPTIONS,
    'A wastage allowance (default 5%) is added and the brick count is rounded up.',
    'Labour cost = wall area × your labour rate per sq ft. Foundation, DPC, pillars, coping, plaster, gates and mortar materials are not included.',
  ],
  caveat:
    'This covers the brickwork above ground only and includes no foundation design. Have an engineer size the foundation and pillars for your soil and wall height.',
  dataBasis: 'user-rates',
  example: {
    values: { length: 100, height: 7, thickness: '9' },
    summary: (row) =>
      `A 100 ft boundary wall, 7 ft high and 9 in thick, has ${row('Wall area (one face)')} sq ft of wall and needs about ${row('Bricks needed (with wastage)')} bricks including 5% wastage.`,
  },
});

/* ------------------------------------------------------------------ */
/* labour                                                              */
/* ------------------------------------------------------------------ */

const TRADE_OPTIONS: FieldOption[] = [
  { value: 'mason', label: 'Mason' },
  { value: 'helper', label: 'Helper' },
  { value: 'electrician', label: 'Electrician' },
  { value: 'plumber', label: 'Plumber' },
  { value: 'painter', label: 'Painter' },
  { value: 'carpenter', label: 'Carpenter' },
];

const LABOUR_ROWS = [1, 2, 3, 4] as const;
const LABOUR_DEFAULT_TRADES = ['mason', 'helper', 'electrician', 'plumber'];

const labour = define({
  slug: 'labour',
  category: 'construction',
  name: 'Labour cost calculator',
  label: 'Labour',
  short: 'Man-days and labour cost for up to four trades at your own daily rates.',
  description:
    'Add up workers × days for up to four trades and price each one with the daily wage you are actually paying.',
  fields: LABOUR_ROWS.flatMap((n) => [
    selectField(`trade${n}`, `Trade ${n}`, TRADE_OPTIONS, LABOUR_DEFAULT_TRADES[n - 1]),
    numberField(`workers${n}`, `Trade ${n} — workers`, { min: 1, max: 10000, step: 1, optional: n > 1 }),
    numberField(`days${n}`, `Trade ${n} — days`, { unit: 'days', min: 0.25, max: 3650, optional: n > 1 }),
    priceField(`rate${n}`, `Trade ${n} — daily rate`, 'PKR / worker / day'),
  ]),
  compute: (r) => {
    const out = resultBuilder();
    let totalManDays = 0;
    let totalCost = 0;
    let active = 0;
    let priced = 0;

    for (const n of LABOUR_ROWS) {
      const trade = r.choiceLabel(`trade${n}`);
      const workers = r.opt(`workers${n}`);
      const days = r.opt(`days${n}`);
      const rate = r.opt(`rate${n}`);
      if (workers === undefined && days === undefined) continue;
      if (workers === undefined) throw new CalcError(`Enter the number of workers for trade ${n}.`, `workers${n}`);
      if (days === undefined) throw new CalcError(`Enter the number of days for trade ${n}.`, `days${n}`);
      if (!Number.isInteger(workers)) {
        throw new CalcError(`Trade ${n} — workers must be a whole number.`, `workers${n}`);
      }
      const manDays = workers * days;
      const label = `${n}. ${trade}`;
      active += 1;
      totalManDays += manDays;
      out.add(`${label} — man-days`, manDays, 'man-days');
      if (rate === undefined) {
        out.note(`Enter a daily rate for ${trade.toLowerCase()} (trade ${n}) to see its cost.`);
      } else {
        priced += 1;
        totalCost += manDays * rate;
        out.pkr(`${label} — amount`, manDays * rate);
      }
    }

    if (active === 0) throw new CalcError('Enter workers and days for at least one trade.', 'workers1');
    out.add('Total man-days', totalManDays, 'man-days', { emphasis: priced === 0 });
    if (priced > 0) {
      out.pkr('Total labour cost (priced trades)', totalCost, { emphasis: true });
      if (priced < active) out.note('The total covers only the trades with a daily rate entered.');
    }
    return out.done();
  },
  assumptions: [
    'Man-days = workers × days for each trade; amount = man-days × the daily rate you enter.',
    'Only trades with a daily rate are included in the total. No wage is assumed for any trade.',
    'Overtime, food, transport, tools, contractor margin and idle days are not included unless they are inside your daily rate.',
  ],
  caveat:
    'Wages are set on a different basis in each region and season (daily, per sq ft or lump sum). Confirm rates and the payment basis with your contractor or thekedar.',
  dataBasis: 'user-rates',
  example: {
    values: {
      trade1: 'mason',
      workers1: 2,
      days1: 10,
      rate1: 2000,
      trade2: 'helper',
      workers2: 4,
      days2: 10,
      rate2: 1000,
    },
    summary: (row) =>
      `With illustrative round wages (not market rates), 2 masons at Rs. 2,000 a day and 4 helpers at Rs. 1,000 a day for 10 days is ${row('Total man-days')} man-days and ${row('Total labour cost (priced trades)')} in total.`,
  },
});

/* ------------------------------------------------------------------ */
/* material-wastage                                                    */
/* ------------------------------------------------------------------ */

const WASTAGE_UNITS: { value: string; label: string; unit: string; discrete: boolean }[] = [
  { value: 'bags', label: 'Bags', unit: 'bags', discrete: true },
  { value: 'bricks', label: 'Bricks', unit: 'bricks', discrete: true },
  { value: 'tiles', label: 'Tiles', unit: 'tiles', discrete: true },
  { value: 'pieces', label: 'Pieces', unit: 'pieces', discrete: true },
  { value: 'kg', label: 'Kilograms (kg)', unit: 'kg', discrete: false },
  { value: 'cuft', label: 'Cubic feet (cu ft)', unit: 'cu ft', discrete: false },
  { value: 'sqft', label: 'Square feet (sq ft)', unit: 'sq ft', discrete: false },
  { value: 'litres', label: 'Litres', unit: 'litres', discrete: false },
];

const materialWastage = define({
  slug: 'material-wastage',
  category: 'construction',
  name: 'Material wastage calculator',
  label: 'Material wastage',
  short: 'Add a wastage percentage to any net quantity to get the amount to order.',
  description:
    'Turn a net quantity from your drawings or take-off into an order quantity by adding a wastage percentage you control.',
  fields: [
    numberField('netQuantity', 'Net quantity', { min: 0.01, max: 1e10 }),
    percentField('wastagePct', 'Wastage', { default: 5 }),
    selectField(
      'unitLabel',
      'Unit',
      WASTAGE_UNITS.map(({ value, label }) => ({ value, label })),
      'bags',
    ),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const net = r.num('netQuantity');
    const pct = r.num('wastagePct');
    const unit = WASTAGE_UNITS.find((u) => u.value === r.choice('unitLabel')) ?? WASTAGE_UNITS[0];
    const wastage = (net * pct) / 100;
    const gross = net + wastage;

    out.add('Wastage quantity', wastage, unit.unit);
    out.add('Gross quantity', gross, unit.unit, { emphasis: !unit.discrete });
    if (unit.discrete) out.count('Quantity to order (rounded up)', gross, unit.unit, { emphasis: true });
    return out.done();
  },
  assumptions: [
    'Wastage quantity = net quantity × wastage %; gross quantity = net + wastage.',
    'The wastage percentage is yours to set (default 5%). Typical allowances are about 3–5% for steel and cement, 5–10% for bricks and tiles, and more for patterned or diagonal tiling.',
    'Countable items (bags, bricks, tiles, pieces) are also rounded up to a whole number to order.',
  ],
  caveat:
    'The wastage percentage is editable and depends on site handling, cutting and workmanship. Agree a realistic figure with your contractor or site engineer.',
  dataBasis: 'local-formula',
  example: {
    values: { netQuantity: 1210, wastagePct: 5, unitLabel: 'bricks' },
    summary: (row) =>
      `1,210 bricks with 5% wastage adds ${row('Wastage quantity')} bricks, so order ${row('Quantity to order (rounded up)')} bricks.`,
  },
});

export const constructionCalculators: CalculatorDef[] = [
  constructionCost,
  greyStructure,
  turnkeyCost,
  concreteVolume,
  brick,
  cement,
  steel,
  sand,
  gravel,
  mortar,
  boundaryWall,
  labour,
  materialWastage,
];
