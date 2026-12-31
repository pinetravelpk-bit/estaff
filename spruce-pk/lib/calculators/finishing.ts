/**
 * Finishing calculators: paint, tiles, flooring, plaster, wallpaper, ceilings and
 * renovation budgets. Pure formulas only; every price is typed in by the user.
 */
import { CalcError } from './types.ts';
import type { CalculatorDef, FieldOption } from './types.ts';
import {
  CEMENT_BAG_CUFT,
  MORTAR_DRY_FACTOR,
  MORTAR_MIX_OPTIONS,
  addCostLines,
  define,
  formatNumber,
  mixShares,
  numberField,
  percentField,
  priceField,
  resultBuilder,
  selectField,
} from './shared.ts';
import type { ResultBuilder } from './shared.ts';
import { ceilCount, cuFtToCuM, mmToFt } from './units.ts';

type CostLine = { label: string; amount: number | undefined; missing: string };

/**
 * Itemised budget with a contingency on top: priced lines, subtotal, contingency, total.
 * Lines the user has not priced are skipped and explained with a note.
 */
function addBudget(out: ResultBuilder, lines: CostLine[], contingencyPct: number, totalLabel: string): void {
  let subtotal = 0;
  let priced = 0;
  for (const line of lines) {
    if (line.amount === undefined) {
      out.note(line.missing);
    } else {
      out.pkr(line.label, line.amount);
      subtotal += line.amount;
      priced += 1;
    }
  }
  if (priced === 0) return;
  const contingency = (subtotal * contingencyPct) / 100;
  out.pkr('Subtotal', subtotal);
  out.pkr(`Contingency (${formatNumber(contingencyPct)}%)`, contingency);
  out.pkr(totalLabel, subtotal + contingency, { emphasis: true });
  if (priced < lines.length) out.note('The total covers only the lines you have priced.');
}

/* ------------------------------------------------------------------ */
/* paint                                                               */
/* ------------------------------------------------------------------ */

const paint = define({
  slug: 'paint',
  category: 'finishing',
  name: 'Paint calculator',
  label: 'Paint',
  short: 'Litres of paint for your walls from area, coats and coverage per litre.',
  description:
    'Estimate the litres of paint for a room or a known wall area, after deducting doors and windows, for the number of coats you plan.',
  fields: [
    numberField('wallArea', 'Wall area (if known)', {
      unit: 'sq ft',
      min: 0.01,
      max: 1e9,
      optional: true,
      help: 'Leave blank to calculate the four walls from the room size below.',
    }),
    numberField('roomLength', 'Room length', { unit: 'ft', min: 0.01, max: 1e4, optional: true }),
    numberField('roomWidth', 'Room width', { unit: 'ft', min: 0.01, max: 1e4, optional: true }),
    numberField('roomHeight', 'Room height', { unit: 'ft', min: 0.01, max: 1e3, optional: true }),
    numberField('openingsArea', 'Openings (doors and windows)', {
      unit: 'sq ft',
      min: 0,
      max: 1e9,
      optional: true,
      default: 0,
    }),
    numberField('coats', 'Number of coats', { min: 1, max: 10, step: 1, default: 2 }),
    numberField('coverage', 'Coverage per litre per coat', {
      unit: 'sq ft / litre',
      min: 1,
      max: 1000,
      default: 110,
      help: 'Use the spreading rate printed on the paint you are buying.',
    }),
    percentField('wastePct', 'Wastage allowance', { default: 5 }),
    priceField('pricePerLitre', 'Paint price', 'PKR / litre'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const direct = r.opt('wallArea');
    const length = r.opt('roomLength');
    const width = r.opt('roomWidth');
    const height = r.opt('roomHeight');

    let gross: number;
    if (direct !== undefined) {
      gross = direct;
      if (length !== undefined || width !== undefined || height !== undefined) {
        out.note('Using the wall area you entered; the room dimensions are ignored.');
      }
    } else {
      if (length === undefined && width === undefined && height === undefined) {
        throw new CalcError('Enter the wall area, or the room length, width and height.', 'wallArea');
      }
      if (length === undefined) throw new CalcError('Room length is required.', 'roomLength');
      if (width === undefined) throw new CalcError('Room width is required.', 'roomWidth');
      if (height === undefined) throw new CalcError('Room height is required.', 'roomHeight');
      gross = 2 * (length + width) * height;
    }
    const openings = r.num('openingsArea');
    if (openings > gross) throw new CalcError('Openings cannot be larger than the wall area.', 'openingsArea');

    const paintable = gross - openings;
    const coats = r.int('coats');
    const litres = ((paintable * coats) / r.num('coverage')) * (1 + r.num('wastePct') / 100);
    const price = r.opt('pricePerLitre');

    out.add('Paintable area', paintable, 'sq ft');
    out.add('Paint required', litres, 'litres', { emphasis: true });
    if (price === undefined) {
      out.note('Enter a price per litre to see a cost estimate.');
    } else {
      out.pkr('Paint cost', litres * price, { emphasis: true });
    }
    return out.done();
  },
  assumptions: [
    'Wall area from room size = 2 × (length + width) × height (four walls, ceiling not included). A wall area you enter directly overrides this.',
    'Paintable area = wall area − openings.',
    'Litres = paintable area × coats ÷ coverage per litre per coat, plus a wastage allowance (default 5%).',
    'Defaults: 2 coats and 110 sq ft per litre per coat, a typical figure for emulsion on a smooth primed wall. Rough or unprimed surfaces take more.',
    'Primer, putty and labour are not included. Paint is sold in fixed pack sizes, so round up to the next pack.',
  ],
  caveat:
    'Use the manufacturer’s coverage figure for the exact product and surface, and confirm the quantity with your painter before buying.',
  dataBasis: 'user-rates',
  example: {
    values: { roomLength: 14, roomWidth: 12, roomHeight: 10, openingsArea: 40 },
    summary: (row) =>
      `A 14 × 12 ft room with 10 ft walls and 40 sq ft of openings has ${row('Paintable area')} sq ft to paint; two coats at 110 sq ft per litre need about ${row('Paint required')} litres including 5% wastage.`,
  },
});

/* ------------------------------------------------------------------ */
/* tiles                                                               */
/* ------------------------------------------------------------------ */

const TILE_SIZE_OPTIONS: FieldOption[] = [
  { value: '12x12', label: '12 × 12 in' },
  { value: '16x16', label: '16 × 16 in' },
  { value: '24x24', label: '24 × 24 in' },
  { value: '24x48', label: '24 × 48 in' },
  { value: '32x32', label: '32 × 32 in' },
];

const tiles = define({
  slug: 'tiles',
  category: 'finishing',
  name: 'Tile calculator',
  label: 'Tiles',
  short: 'Tiles and boxes for a floor area, with wastage and boxes rounded up.',
  description:
    'Work out how many tiles and full boxes to buy for a floor, including a wastage allowance for cuts and breakage.',
  fields: [
    numberField('floorArea', 'Floor area', { unit: 'sq ft', min: 0.01, max: 1e9 }),
    selectField('tileSize', 'Tile size', TILE_SIZE_OPTIONS, '24x24'),
    numberField('tilesPerBox', 'Tiles per box', {
      min: 1,
      max: 1000,
      step: 1,
      optional: true,
      help: 'Printed on the box; it changes with tile size and brand.',
    }),
    percentField('wastePct', 'Wastage allowance', { default: 10 }),
    priceField('pricePerBox', 'Tile price', 'PKR / box'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const area = r.num('floorArea');
    const [w, h] = r.choice('tileSize').split('x').map(Number);
    const tileArea = (w * h) / 144;
    const tileCount = ceilCount((area * (1 + r.num('wastePct') / 100)) / tileArea);
    const perBox = r.opt('tilesPerBox');
    const price = r.opt('pricePerBox');

    out.add('Area of one tile', tileArea, 'sq ft');
    out.count('Tiles needed (with wastage)', tileCount, 'tiles', { emphasis: true });
    if (perBox === undefined) {
      out.note('Enter the number of tiles per box to see how many boxes to buy.');
      if (price !== undefined) out.note('A cost estimate needs the tiles per box as well as the price per box.');
      return out.done();
    }
    if (!Number.isInteger(perBox)) throw new CalcError('Tiles per box must be a whole number.', 'tilesPerBox');
    const boxes = ceilCount(tileCount / perBox);
    out.count('Boxes to buy (rounded up)', boxes, 'boxes', { emphasis: true });
    out.add('Area covered by those boxes', boxes * perBox * tileArea, 'sq ft');
    if (price === undefined) {
      out.note('Enter a price per box to see a cost estimate.');
    } else {
      out.pkr('Tile cost', boxes * price, { emphasis: true });
    }
    return out.done();
  },
  assumptions: [
    'Tiles = floor area × (1 + wastage %) ÷ area of one tile, rounded up. Joint (grout) width is ignored.',
    'Default wastage is 10% for straight laying; allow about 15% for diagonal or patterned layouts.',
    'Boxes = tiles ÷ tiles per box, rounded up to full boxes, because tiles are sold by the box.',
    'Cost = boxes × the price per box you enter. Adhesive, grout, skirting and labour are not included.',
  ],
  caveat:
    'Always round packs up and buy from one batch (shade and calibre). Ask your tile fixer to confirm the quantity for your layout before ordering.',
  dataBasis: 'user-rates',
  example: {
    values: { floorArea: 200, tileSize: '24x24', tilesPerBox: 4 },
    summary: (row) =>
      `A 200 sq ft floor in 24 × 24 in tiles needs ${row('Tiles needed (with wastage)')} tiles with 10% wastage — ${row('Boxes to buy (rounded up)')} boxes at 4 tiles per box.`,
  },
});

/* ------------------------------------------------------------------ */
/* flooring                                                            */
/* ------------------------------------------------------------------ */

const flooring = define({
  slug: 'flooring',
  category: 'finishing',
  name: 'Flooring calculator',
  label: 'Flooring',
  short: 'Floor area and packs of tile, marble, laminate or vinyl for a room.',
  description:
    'Measure a room, add wastage, and convert the area into packs of your chosen flooring using the coverage printed on the pack.',
  fields: [
    numberField('roomLength', 'Room length', { unit: 'ft', min: 0.01, max: 1e4 }),
    numberField('roomWidth', 'Room width', { unit: 'ft', min: 0.01, max: 1e4 }),
    selectField(
      'material',
      'Flooring material',
      [
        { value: 'tiles', label: 'Tiles' },
        { value: 'marble', label: 'Marble' },
        { value: 'wooden-laminate', label: 'Wooden laminate' },
        { value: 'vinyl', label: 'Vinyl' },
      ],
      'tiles',
      'A label for your estimate only — it does not change the calculation.',
    ),
    numberField('coveragePerPack', 'Coverage per pack', {
      unit: 'sq ft / pack',
      min: 0.1,
      max: 1e5,
      optional: true,
      help: 'Printed on the pack or quoted by the supplier.',
    }),
    percentField('wastePct', 'Wastage allowance', { default: 10 }),
    priceField('pricePerPack', 'Price', 'PKR / pack'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const area = r.num('roomLength') * r.num('roomWidth');
    const material = r.choiceLabel('material');
    const withWaste = area * (1 + r.num('wastePct') / 100);
    const coverage = r.opt('coveragePerPack');
    const price = r.opt('pricePerPack');

    out.add('Floor area', area, 'sq ft');
    out.add('Area to buy (with wastage)', withWaste, 'sq ft', { emphasis: coverage === undefined });
    if (coverage === undefined) {
      out.note('Enter the coverage per pack to see how many packs to buy.');
      if (price !== undefined) out.note('A cost estimate needs the coverage per pack as well as the price per pack.');
      return out.done();
    }
    const packs = ceilCount(withWaste / coverage);
    out.count('Packs to buy (rounded up)', packs, 'packs', { emphasis: true });
    if (price === undefined) {
      out.note('Enter a price per pack to see a cost estimate.');
    } else {
      out.pkr(`${material} cost`, packs * price, { emphasis: true });
    }
    return out.done();
  },
  assumptions: [
    'Floor area = room length × width, treated as a simple rectangle. Split L-shaped rooms into rectangles and add them.',
    'Area to buy = floor area × (1 + wastage %), default 10%.',
    'Packs = area to buy ÷ coverage per pack, rounded up to full packs. Coverage per pack is product-specific, so no value is assumed.',
    'The material choice is a label only. Underlay, adhesive, skirting, polishing and labour are not included.',
  ],
  caveat:
    'The area and pack assumptions are approximate. Confirm pack coverage with the supplier and have your installer measure the room before ordering.',
  dataBasis: 'user-rates',
  example: {
    values: { roomLength: 14, roomWidth: 12, material: 'wooden-laminate', coveragePerPack: 21.5 },
    summary: (row) =>
      `A 14 × 12 ft room is ${row('Floor area')} sq ft; with 10% wastage you need ${row('Area to buy (with wastage)')} sq ft, which is ${row('Packs to buy (rounded up)')} packs of laminate at 21.5 sq ft per pack.`,
  },
});

/* ------------------------------------------------------------------ */
/* plaster                                                             */
/* ------------------------------------------------------------------ */

const plaster = define({
  slug: 'plaster',
  category: 'finishing',
  name: 'Plaster calculator',
  label: 'Plaster',
  short: 'Cement bags and sand for plastering a wall area at a chosen thickness and mix.',
  description:
    'Estimate the plaster volume for a wall area and split it into cement bags and sand for a 1:4, 1:5 or 1:6 mix.',
  fields: [
    numberField('wallArea', 'Wall area', { unit: 'sq ft', min: 0.01, max: 1e9 }),
    numberField('thickness', 'Plaster thickness', { unit: 'mm', min: 1, max: 100, default: 12 }),
    selectField('mix', 'Mix ratio', MORTAR_MIX_OPTIONS, '1:4'),
    numberField('dryFactor', 'Dry volume factor', { min: 1, max: 2, step: 0.01, default: MORTAR_DRY_FACTOR }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const wet = r.num('wallArea') * mmToFt(r.num('thickness'));
    const shares = mixShares(r.choice('mix'));
    const dry = wet * r.num('dryFactor');

    out.add('Wet plaster volume', wet, 'cu ft');
    out.add('Wet plaster volume (metric)', cuFtToCuM(wet), 'cu m');
    out.count('Cement', (dry * shares.cement) / CEMENT_BAG_CUFT, 'bags (50 kg)', { emphasis: true });
    out.add('Sand', dry * shares.sand, 'cu ft', { emphasis: true });
    return out.done();
  },
  assumptions: [
    'Wet plaster volume = wall area × thickness (default 12 mm, a common internal coat; external plaster is often thicker).',
    'Dry volume = wet volume × 1.33 (editable) to allow for voids in sand and shrinkage.',
    'Cement and sand are split by the volumetric mix ratio; one 50 kg cement bag ≈ 1.25 cu ft. Bags are rounded up.',
    'No wastage is added and openings are not deducted — enter the net area to be plastered. Uneven brickwork takes more plaster.',
  ],
  caveat:
    'Verify on site: wall evenness, thickness and mix change the quantity. Confirm with your site engineer or plaster mason before ordering.',
  dataBasis: 'local-formula',
  example: {
    values: { wallArea: 1000, thickness: 12, mix: '1:4' },
    summary: (row) =>
      `Plastering 1,000 sq ft at 12 mm in a 1:4 mix is ${row('Wet plaster volume')} cu ft of wet plaster and needs ${row('Cement')} cement bags and ${row('Sand')} cu ft of sand.`,
  },
});

/* ------------------------------------------------------------------ */
/* wallpaper                                                           */
/* ------------------------------------------------------------------ */

const wallpaper = define({
  slug: 'wallpaper',
  category: 'finishing',
  name: 'Wallpaper calculator',
  label: 'Wallpaper',
  short: 'Rolls of wallpaper for a wall, allowing for roll size and pattern repeat.',
  description:
    'Count the wallpaper rolls for a wall from its width and height, the roll size and the pattern repeat, rounded up to full rolls.',
  fields: [
    numberField('wallWidth', 'Wall width', { unit: 'ft', min: 0.01, max: 1e4, help: 'Total width of all walls to cover.' }),
    numberField('wallHeight', 'Wall height', { unit: 'ft', min: 0.01, max: 100 }),
    numberField('rollWidth', 'Roll width', { unit: 'in', min: 1, max: 120, default: 21 }),
    numberField('rollLength', 'Roll length', { unit: 'ft', min: 1, max: 500, default: 33 }),
    numberField('patternRepeat', 'Pattern repeat', {
      unit: 'in',
      min: 0,
      max: 120,
      optional: true,
      default: 0,
      help: 'Printed on the roll label. Enter 0 for plain or free-match paper.',
    }),
    percentField('wastePct', 'Wastage allowance', { default: 10 }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const widthFt = r.num('wallWidth');
    const heightIn = r.num('wallHeight') * 12;
    const repeat = r.num('patternRepeat');
    const strips = ceilCount((widthFt * 12) / r.num('rollWidth'));
    const dropIn = repeat > 0 ? ceilCount(heightIn / repeat) * repeat : heightIn;
    const stripsPerRoll = Math.floor((r.num('rollLength') * 12) / dropIn + 1e-9);
    if (stripsPerRoll < 1) {
      throw new CalcError('The roll is shorter than one full-height strip. Check the roll length.', 'rollLength');
    }
    const rolls = ceilCount((strips * (1 + r.num('wastePct') / 100)) / stripsPerRoll);

    out.add('Wall area', widthFt * r.num('wallHeight'), 'sq ft');
    out.count('Strips needed', strips, 'strips');
    out.add('Cut length per strip', dropIn / 12, 'ft');
    out.whole('Full strips per roll', stripsPerRoll, 'strips');
    out.count('Rolls to buy (rounded up)', rolls, 'rolls', { emphasis: true });
    return out.done();
  },
  assumptions: [
    'Strips = wall width ÷ roll width, rounded up. Each strip is cut to the wall height, rounded up to the next full pattern repeat when a repeat is entered.',
    'Full strips per roll = roll length ÷ cut length, rounded down; rolls = strips × (1 + wastage %) ÷ strips per roll, rounded up.',
    'Defaults: roll 21 in wide × 33 ft long (a common standard roll), no pattern repeat, 10% wastage for trimming.',
    'Doors and windows are not deducted, which leaves a small safety margin.',
  ],
  caveat:
    'Account for the pattern match: large repeats and drop-match designs need more paper. Have your installer confirm the roll count and buy rolls from one batch.',
  dataBasis: 'local-formula',
  example: {
    values: { wallWidth: 12, wallHeight: 9 },
    summary: (row) =>
      `A wall 12 ft wide and 9 ft high needs ${row('Strips needed')} strips of 21 in paper; a 33 ft roll gives ${row('Full strips per roll')} strips, so buy ${row('Rolls to buy (rounded up)')} rolls including 10% wastage.`,
  },
});

/* ------------------------------------------------------------------ */
/* false-ceiling                                                       */
/* ------------------------------------------------------------------ */

const BOARD_SIZE_OPTIONS: FieldOption[] = [
  { value: '2x2', label: '2 × 2 ft tile' },
  { value: '2x4', label: '2 × 4 ft panel' },
  { value: '4x8', label: '4 × 8 ft board' },
];

const falseCeiling = define({
  slug: 'false-ceiling',
  category: 'finishing',
  name: 'False ceiling calculator',
  label: 'False ceiling',
  short: 'Ceiling panels or boards for an area, plus cost at your rate per sq ft.',
  description:
    'Count the ceiling tiles or boards for an area with wastage, and price the ceiling with the per-sq-ft rate you have been quoted.',
  fields: [
    numberField('ceilingArea', 'Ceiling area', { unit: 'sq ft', min: 0.01, max: 1e9 }),
    selectField('boardSize', 'Board or panel size', BOARD_SIZE_OPTIONS, '2x2'),
    percentField('wastePct', 'Wastage allowance', { default: 10 }),
    priceField('ratePerSqFt', 'Ceiling rate', 'PKR / sq ft', 'Your installer’s quoted rate for material and fixing.'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const area = r.num('ceilingArea');
    const [w, h] = r.choice('boardSize').split('x').map(Number);
    const panelArea = w * h;
    const rate = r.opt('ratePerSqFt');

    out.add('Ceiling area', area, 'sq ft');
    out.count('Panels needed (with wastage)', (area * (1 + r.num('wastePct') / 100)) / panelArea, 'panels', {
      emphasis: true,
    });
    if (rate === undefined) {
      out.note('Enter a rate per sq ft to see a cost estimate.');
    } else {
      out.pkr('Ceiling cost', area * rate, { emphasis: true });
    }
    return out.done();
  },
  assumptions: [
    'Panels = ceiling area × (1 + wastage %) ÷ panel area, rounded up (default 10% wastage for cuts at the edges).',
    'Cost = ceiling area × the rate per sq ft you enter; the rate is assumed to be measured on the net ceiling area.',
    'Framing, hangers, cornices, light cut-outs, paint and multi-level designs are not counted separately.',
  ],
  caveat:
    'Installers must verify the layout, framing and levels on site. Treat the panel count and cost as an estimate until they have measured the ceiling.',
  dataBasis: 'user-rates',
  example: {
    values: { ceilingArea: 168, boardSize: '2x2' },
    summary: (row) =>
      `A 168 sq ft ceiling in 2 × 2 ft tiles needs ${row('Panels needed (with wastage)')} panels including 10% wastage.`,
  },
});

/* ------------------------------------------------------------------ */
/* kitchen-budget                                                      */
/* ------------------------------------------------------------------ */

const kitchenBudget = define({
  slug: 'kitchen-budget',
  category: 'finishing',
  name: 'Kitchen budget calculator',
  label: 'Kitchen budget',
  short: 'Itemised kitchen budget for cabinets, countertop, fixtures and appliances.',
  description:
    'Build an itemised kitchen budget from cabinet running feet and countertop area at your quoted rates, plus allowances for fixtures and appliances.',
  fields: [
    numberField('cabinetLength', 'Cabinet running length', { unit: 'ft', min: 0, max: 1e4, optional: true }),
    priceField('cabinetRate', 'Cabinet rate', 'PKR / running ft'),
    numberField('countertopArea', 'Countertop area', { unit: 'sq ft', min: 0, max: 1e5, optional: true }),
    priceField('countertopRate', 'Countertop rate', 'PKR / sq ft'),
    priceField('fixturesAllowance', 'Fixtures allowance', 'PKR', 'Sink, mixer, hardware and accessories.'),
    priceField('appliancesAllowance', 'Appliances allowance', 'PKR', 'Hob, hood, oven and other appliances.'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const cabinetLength = r.opt('cabinetLength');
    const cabinetRate = r.opt('cabinetRate');
    const countertopArea = r.opt('countertopArea');
    const countertopRate = r.opt('countertopRate');
    const fixtures = r.opt('fixturesAllowance');
    const appliances = r.opt('appliancesAllowance');

    if (
      cabinetLength === undefined &&
      countertopArea === undefined &&
      fixtures === undefined &&
      appliances === undefined
    ) {
      throw new CalcError('Enter the cabinet length, the countertop area or an allowance.', 'cabinetLength');
    }

    const lines: CostLine[] = [];
    if (cabinetLength !== undefined) {
      out.add('Cabinet running length', cabinetLength, 'ft');
      lines.push({
        label: 'Cabinets',
        amount: cabinetRate === undefined ? undefined : cabinetLength * cabinetRate,
        missing: 'Enter a cabinet rate per running ft to see the cabinet cost.',
      });
    } else if (cabinetRate !== undefined) {
      out.note('Enter the cabinet running length to use your cabinet rate.');
    }
    if (countertopArea !== undefined) {
      out.add('Countertop area', countertopArea, 'sq ft');
      lines.push({
        label: 'Countertop',
        amount: countertopRate === undefined ? undefined : countertopArea * countertopRate,
        missing: 'Enter a countertop rate per sq ft to see the countertop cost.',
      });
    } else if (countertopRate !== undefined) {
      out.note('Enter the countertop area to use your countertop rate.');
    }
    if (fixtures !== undefined) lines.push({ label: 'Fixtures allowance', amount: fixtures, missing: '' });
    if (appliances !== undefined) lines.push({ label: 'Appliances allowance', amount: appliances, missing: '' });

    addCostLines(out, lines, 'Kitchen budget (priced lines)');
    return out.done();
  },
  assumptions: [
    'Cabinets = running length × your rate per running ft; countertop = area × your rate per sq ft; allowances are added as entered.',
    'Running feet are measured along the wall. If your quotation prices base and wall cabinets separately, add their lengths or use a combined rate.',
    'Exclusions: civil work, plumbing and gas relocation, electrical changes, wall and floor tiles, paint, delivery, installation and taxes, unless they are inside your rates or allowances.',
  ],
  caveat:
    'The exclusions above are not in this budget. Get a written, itemised quotation from your kitchen fabricator and check what it covers.',
  dataBasis: 'user-rates',
  example: {
    values: {
      cabinetLength: 20,
      cabinetRate: 10000,
      countertopArea: 30,
      countertopRate: 1000,
      fixturesAllowance: 50000,
      appliancesAllowance: 100000,
    },
    summary: (row) =>
      `With illustrative round figures (not market rates) — 20 running ft of cabinets at Rs. 10,000, 30 sq ft of countertop at Rs. 1,000, and allowances of Rs. 50,000 and Rs. 100,000 — the kitchen budget is ${row('Kitchen budget (priced lines)')}.`,
  },
});

/* ------------------------------------------------------------------ */
/* bathroom-renovation                                                 */
/* ------------------------------------------------------------------ */

const bathroomRenovation = define({
  slug: 'bathroom-renovation',
  category: 'finishing',
  name: 'Bathroom renovation calculator',
  label: 'Bathroom renovation',
  short: 'Itemised bathroom budget for tiling, fixtures and labour with contingency.',
  description:
    'Add up the tiled floor and wall area at your tile rate, then add allowances for fixtures and labour and a contingency.',
  fields: [
    numberField('floorArea', 'Floor area', { unit: 'sq ft', min: 0.01, max: 1e5 }),
    numberField('wallTiledArea', 'Tiled wall area', { unit: 'sq ft', min: 0, max: 1e6, optional: true, default: 0 }),
    priceField('tileRatePerSqFt', 'Tile rate', 'PKR / sq ft', 'Your rate for tiles, with or without fixing.'),
    priceField('fixturesAllowance', 'Fixtures allowance', 'PKR', 'WC, basin, vanity, shower, mixers and accessories.'),
    priceField('labourAllowance', 'Labour allowance', 'PKR'),
    percentField('contingencyPct', 'Contingency', { default: 10 }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const tiled = r.num('floorArea') + r.num('wallTiledArea');
    const tileRate = r.opt('tileRatePerSqFt');
    const fixtures = r.opt('fixturesAllowance');
    const labourAllowance = r.opt('labourAllowance');
    const contingencyPct = r.num('contingencyPct');

    out.add('Total tiled area', tiled, 'sq ft', {
      emphasis: tileRate === undefined && fixtures === undefined && labourAllowance === undefined,
    });
    addBudget(
      out,
      [
        {
          label: 'Tiling',
          amount: tileRate === undefined ? undefined : tiled * tileRate,
          missing: 'Enter a tile rate per sq ft to see the tiling cost.',
        },
        {
          label: 'Fixtures allowance',
          amount: fixtures,
          missing: 'Enter a fixtures allowance to include fixtures.',
        },
        {
          label: 'Labour allowance',
          amount: labourAllowance,
          missing: 'Enter a labour allowance to include labour.',
        },
      ],
      contingencyPct,
      'Bathroom budget (priced lines)',
    );
    return out.done();
  },
  assumptions: [
    'Total tiled area = floor area + tiled wall area; tiling = tiled area × your rate per sq ft. Tile wastage is not added — include it in your rate or use the tile calculator.',
    'Fixtures and labour are allowances you enter. A contingency (default 10%) is added to the subtotal.',
    'Waterproofing, new pipework, drainage changes, electrical work, doors, ventilation and debris removal are not included unless they are inside your allowances.',
  ],
  caveat:
    'This is a budget tool and does no plumbing engineering. Have a qualified plumber check pipe sizes, slopes, pressure and waterproofing before work starts.',
  dataBasis: 'user-rates',
  example: {
    values: {
      floorArea: 40,
      wallTiledArea: 180,
      tileRatePerSqFt: 500,
      fixturesAllowance: 100000,
      labourAllowance: 50000,
    },
    summary: (row) =>
      `With illustrative round figures (not market rates), ${row('Total tiled area')} sq ft of tiling at Rs. 500 per sq ft plus Rs. 100,000 for fixtures and Rs. 50,000 for labour comes to ${row('Subtotal')}, or ${row('Bathroom budget (priced lines)')} with 10% contingency.`,
  },
});

/* ------------------------------------------------------------------ */
/* renovation                                                          */
/* ------------------------------------------------------------------ */

const renovation = define({
  slug: 'renovation',
  category: 'finishing',
  name: 'Renovation cost calculator',
  label: 'Renovation',
  short: 'Renovation budget from area, your material and labour rates, and contingency.',
  description:
    'Multiply the area being renovated by your material and labour rates per sq ft and add a contingency for surprises.',
  fields: [
    numberField('totalArea', 'Area to renovate', { unit: 'sq ft', min: 0.01, max: 1e8 }),
    priceField('materialRatePerSqFt', 'Material rate', 'PKR / sq ft'),
    priceField('labourRatePerSqFt', 'Labour rate', 'PKR / sq ft'),
    percentField('contingencyPct', 'Contingency', { default: 10 }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const area = r.num('totalArea');
    const materialRate = r.opt('materialRatePerSqFt');
    const labourRate = r.opt('labourRatePerSqFt');
    const contingencyPct = r.num('contingencyPct');

    out.add('Area to renovate', area, 'sq ft', { emphasis: materialRate === undefined && labourRate === undefined });
    addBudget(
      out,
      [
        {
          label: 'Materials',
          amount: materialRate === undefined ? undefined : area * materialRate,
          missing: 'Enter a material rate per sq ft to see the material cost.',
        },
        {
          label: 'Labour',
          amount: labourRate === undefined ? undefined : area * labourRate,
          missing: 'Enter a labour rate per sq ft to see the labour cost.',
        },
      ],
      contingencyPct,
      'Renovation budget (priced lines)',
    );
    return out.done();
  },
  assumptions: [
    'Materials = area × your material rate; labour = area × your labour rate; a contingency (default 10%) is added to the subtotal.',
    'Rates are yours and must reflect the scope — cosmetic repainting and a full strip-out cost very different amounts per sq ft.',
    'Structural changes, approvals, temporary accommodation, furniture and appliances are not included.',
  ],
  caveat:
    'Renovation scope varies widely and hidden defects are common in older buildings. Get a site inspection and a written scope from your contractor before relying on this figure.',
  dataBasis: 'user-rates',
  example: {
    values: { totalArea: 1000, materialRatePerSqFt: 1000, labourRatePerSqFt: 500 },
    summary: (row) =>
      `With illustrative round rates (not market rates) of Rs. 1,000 per sq ft for materials and Rs. 500 for labour, renovating 1,000 sq ft comes to ${row('Subtotal')}, or ${row('Renovation budget (priced lines)')} with 10% contingency.`,
  },
});

export const finishingCalculators: CalculatorDef[] = [
  paint,
  tiles,
  flooring,
  plaster,
  wallpaper,
  falseCeiling,
  kitchenBudget,
  bathroomRenovation,
  renovation,
];
