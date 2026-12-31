/**
 * Hand-verified numeric tests for the core formulas. Every expected value below was
 * worked out by hand (shown in the comments), independently of the implementation.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calc, close, hasRow, run, throwsCalcError, value } from './helpers.ts';
import { defaultValues, withDefaults } from '../lib/calculators/index.ts';
import { amortizedPayment } from '../lib/calculators/land-finance.ts';
import { mixShares } from '../lib/calculators/shared.ts';

const notes = (result: { notes?: string[] }): string => (result.notes ?? []).join(' | ');

/* ------------------------------------------------------------------ */
/* Construction                                                        */
/* ------------------------------------------------------------------ */

describe('construction-cost', () => {
  const base = { plotSize: 10, plotUnit: 'marla', coveragePct: 70, floors: 2 };

  it('derives covered area under each marla convention', () => {
    // 10 marla × 272.25 = 2,722.5 sq ft; × 70% = 1,905.75 per floor; × 2 floors = 3,811.5
    let result = run('construction-cost', { ...base, convention: '272.25' });
    assert.equal(value(result, 'Plot area'), 2722.5);
    assert.equal(value(result, 'Covered area per floor'), 1905.75);
    assert.equal(value(result, 'Total covered area'), 3811.5);
    // 10 × 225 = 2,250 → 1,575 → 3,150
    result = run('construction-cost', { ...base, convention: '225' });
    assert.equal(value(result, 'Plot area'), 2250);
    assert.equal(value(result, 'Total covered area'), 3150);
    // 10 × 250 = 2,500 → 1,750 → 3,500
    result = run('construction-cost', { ...base, convention: '250' });
    assert.equal(value(result, 'Plot area'), 2500);
    assert.equal(value(result, 'Total covered area'), 3500);
  });

  it('converts kanal and square-foot plot sizes', () => {
    assert.equal(value(run('construction-cost', { ...base, plotSize: 1, plotUnit: 'kanal' }), 'Plot area'), 5445);
    assert.equal(
      value(run('construction-cost', { ...base, plotSize: 1, plotUnit: 'kanal', convention: '225' }), 'Plot area'),
      4500,
    );
    // sq ft input is unaffected by the marla convention
    for (const convention of ['272.25', '225', '250']) {
      const result = run('construction-cost', { ...base, plotSize: 2722.5, plotUnit: 'sqft', convention });
      assert.equal(value(result, 'Plot area'), 2722.5);
      assert.equal(value(result, 'Total covered area'), 3811.5);
    }
  });

  it('adds cost rows only when a rate is entered', () => {
    const blank = run('construction-cost', base);
    assert.ok(!hasRow(blank, 'Base construction cost'));
    assert.ok(!hasRow(blank, 'Estimated total cost'));
    assert.match(notes(blank), /Enter a construction rate per sq ft to see a cost estimate\./);

    // 3,811.5 × 5,000 = 19,057,500; 10% = 1,905,750; total 20,963,250
    const priced = run('construction-cost', { ...base, ratePerSqFt: 5000 });
    assert.equal(value(priced, 'Base construction cost'), 19057500);
    assert.equal(value(priced, 'Contingency (10%)'), 1905750);
    assert.equal(value(priced, 'Estimated total cost'), 20963250);
  });

  it('supports zero contingency', () => {
    const result = run('construction-cost', { ...base, ratePerSqFt: 5000, contingencyPct: 0 });
    assert.equal(value(result, 'Contingency (0%)'), 0);
    assert.equal(value(result, 'Estimated total cost'), 19057500);
  });

  it('accepts a direct covered area instead of a plot size', () => {
    const result = run('construction-cost', { coveredArea: 3000, ratePerSqFt: 1000, contingencyPct: 10 });
    assert.ok(!hasRow(result, 'Plot area'));
    assert.equal(value(result, 'Total covered area'), 3000);
    assert.equal(value(result, 'Estimated total cost'), 3300000);
  });

  it('needs a plot size or a covered area', () => {
    throwsCalcError(() => run('construction-cost', {}), 'plotSize');
  });

  it('limits floors to whole numbers from 1 to 4', () => {
    throwsCalcError(() => run('construction-cost', { ...base, floors: 0 }), 'floors');
    throwsCalcError(() => run('construction-cost', { ...base, floors: 5 }), 'floors');
    throwsCalcError(() => run('construction-cost', { ...base, floors: 1.5 }), 'floors');
    assert.equal(value(run('construction-cost', { ...base, floors: 4 }), 'Total covered area'), 7623);
  });

  it('city and quality never change the maths', () => {
    const reference = run('construction-cost', { ...base, ratePerSqFt: 5000 }).rows;
    for (const city of ['islamabad', 'rawalpindi', 'lahore', 'karachi', 'faisalabad', 'multan', 'peshawar', 'quetta']) {
      for (const quality of ['standard', 'premium', 'luxury']) {
        assert.deepEqual(run('construction-cost', { ...base, ratePerSqFt: 5000, city, quality }).rows, reference);
      }
    }
  });
});

describe('grey-structure', () => {
  it('scales the disclosed per-sq-ft averages with wastage', () => {
    // 2,000 sq ft × 1.05: bricks 28 → 58,800; cement 0.4 → 840; steel 2.25 → 4,725; sand 1.8 → 3,780; crush 0.9 → 1,890
    const result = run('grey-structure', { coveredArea: 2000 });
    assert.equal(value(result, 'Bricks'), 58800);
    assert.equal(value(result, 'Cement'), 840);
    assert.equal(value(result, 'Steel'), 4725);
    assert.equal(value(result, 'Sand'), 3780);
    assert.equal(value(result, 'Crush'), 1890);
    assert.equal(result.rows.filter((r) => r.format === 'pkr').length, 0);
  });

  it('prices only the lines with a rate and says so', () => {
    // cement 840 × 1,500 = 1,260,000; bricks 58.8 thousand × 15,000 = 882,000
    const result = run('grey-structure', { coveredArea: 2000, cementPricePerBag: 1500, brickPricePer1000: 15000 });
    assert.equal(value(result, 'Cement cost'), 1260000);
    assert.equal(value(result, 'Bricks cost'), 882000);
    assert.ok(!hasRow(result, 'Steel cost'));
    assert.equal(value(result, 'Grey structure total (priced lines)'), 2142000);
    assert.match(notes(result), /Enter a price per kg to see the steel cost\./);
    assert.match(notes(result), /only the lines you have priced/);
  });

  it('totals every line when all rates are entered', () => {
    const result = run('grey-structure', {
      coveredArea: 1000,
      wastagePct: 0,
      brickPricePer1000: 10000, // 28,000 bricks → 280,000
      cementPricePerBag: 1000, // 400 bags → 400,000
      steelPricePerKg: 100, // 2,250 kg → 225,000
      sandPricePerCuFt: 50, // 1,800 cu ft → 90,000
      crushPricePerCuFt: 100, // 900 cu ft → 90,000
      labourRatePerSqFt: 200, // 1,000 sq ft → 200,000
    });
    assert.equal(value(result, 'Grey structure total (priced lines)'), 1285000);
    assert.doesNotMatch(notes(result), /only the lines you have priced/);
  });
});

describe('turnkey-cost', () => {
  it('adds finishing and allowances to the grey structure estimate', () => {
    const result = run('turnkey-cost', {
      greyStructureCost: 6000000,
      coveredArea: 2000,
      finishingRatePerSqFt: 1000,
      fixturesAllowance: 500000,
      labourAllowance: 300000,
    });
    assert.equal(value(result, 'Finishing cost'), 2000000);
    assert.equal(value(result, 'Turnkey total (entered items)'), 8800000);
    assert.equal(value(result, 'Total per sq ft of covered area'), 4400);
  });

  it('requires the grey structure estimate and copes with blank rates', () => {
    throwsCalcError(() => run('turnkey-cost', { coveredArea: 2000 }), 'greyStructureCost');
    const result = run('turnkey-cost', { greyStructureCost: 6000000, coveredArea: 2000 });
    assert.ok(!hasRow(result, 'Finishing cost'));
    assert.equal(value(result, 'Turnkey total (entered items)'), 6000000);
    assert.match(notes(result), /Enter a finishing rate per sq ft/);
  });
});

describe('concrete-volume', () => {
  it('slab: 20 × 15 × 0.5 ft at 1:2:4', () => {
    // wet 150 cu ft = 4.2475 cu m; dry 150 × 1.54 = 231; cement 231/7 = 33 cu ft ÷ 1.25 = 26.4 → 27 bags;
    // sand 231 × 2/7 = 66; crush 231 × 4/7 = 132
    const result = run('concrete-volume', { shape: 'slab', length: 20, width: 15, depth: 0.5 });
    assert.equal(value(result, 'Wet concrete volume'), 150);
    assert.equal(value(result, 'Wet concrete volume (metric)'), 4.25);
    assert.equal(value(result, 'Cement'), 27);
    assert.equal(value(result, 'Sand'), 66);
    assert.equal(value(result, 'Crush (aggregate)'), 132);
  });

  it('gives the same answer for the same slab entered in metres', () => {
    const result = run('concrete-volume', { shape: 'slab', unit: 'm', length: 6.096, width: 4.572, depth: 0.1524 });
    assert.equal(value(result, 'Wet concrete volume'), 150);
    assert.equal(value(result, 'Cement'), 27);
    // and 1 cu m is 35.31 cu ft
    const cube = run('concrete-volume', { shape: 'slab', unit: 'm', length: 1, width: 1, depth: 1 });
    assert.equal(value(cube, 'Wet concrete volume'), 35.31);
    assert.equal(value(cube, 'Wet concrete volume (metric)'), 1);
  });

  it('rectangular column: 1 × 1 × 10 ft at 1:3:6', () => {
    // wet 10; dry 15.4; cement 1.54 cu ft = 1.232 bags → 2; sand 4.62; crush 9.24
    const result = run('concrete-volume', { shape: 'column-rect', length: 1, width: 1, depth: 10, mix: '1:3:6' });
    assert.equal(value(result, 'Wet concrete volume'), 10);
    assert.equal(value(result, 'Cement'), 2);
    assert.equal(value(result, 'Sand'), 4.62);
    assert.equal(value(result, 'Crush (aggregate)'), 9.24);
  });

  it('circular columns: 4 × (1.5 ft dia × 10 ft) at 1:1.5:3', () => {
    // π × 1.5² ÷ 4 × 10 × 4 = 70.686 cu ft; dry 108.856; cement ÷5.5 = 19.792 cu ft = 15.83 bags → 16;
    // sand × 1.5/5.5 = 29.69; crush × 3/5.5 = 59.38
    const result = run('concrete-volume', {
      shape: 'column-round',
      diameter: 1.5,
      depth: 10,
      quantity: 4,
      mix: '1:1.5:3',
    });
    assert.equal(value(result, 'Wet concrete volume'), 70.69);
    assert.equal(value(result, 'Cement'), 16);
    assert.equal(value(result, 'Sand'), 29.69);
    assert.equal(value(result, 'Crush (aggregate)'), 59.38);
  });

  it('asks for the dimensions the chosen shape needs', () => {
    throwsCalcError(() => run('concrete-volume', { shape: 'slab', width: 15, depth: 0.5 }), 'length');
    throwsCalcError(() => run('concrete-volume', { shape: 'slab', length: 20, depth: 0.5 }), 'width');
    throwsCalcError(() => run('concrete-volume', { shape: 'slab', length: 20, width: 15 }), 'depth');
    throwsCalcError(() => run('concrete-volume', { shape: 'column-round', depth: 10 }), 'diameter');
    throwsCalcError(() => run('concrete-volume', { shape: 'slab', length: 0, width: 15, depth: 0.5 }), 'length');
    throwsCalcError(
      () => run('concrete-volume', { shape: 'slab', length: 20, width: 15, depth: 0.5, quantity: 1.5 }),
      'quantity',
    );
  });

  it('splits nominal mixes by volume', () => {
    assert.deepEqual(mixShares('1:2:4'), { cement: 1 / 7, sand: 2 / 7, aggregate: 4 / 7, isConcrete: true });
    assert.deepEqual(mixShares('1:4'), { cement: 0.2, sand: 0.8, aggregate: 0, isConcrete: false });
    throwsCalcError(() => mixShares('1:x:4'));
  });
});

describe('brick', () => {
  const wall = { wallLength: 10, wallHeight: 10, wastePct: 0 };

  it('counts bricks by wall face for each thickness', () => {
    // one leaf: 144 ÷ (9.375 × 3.375) = 4.5511 bricks/sq ft; 100 sq ft
    // 9 in (2 across) → 910.2 → 911; 4.5 in → 455.1 → 456; 13.5 in → 1,365.3 → 1,366
    assert.equal(value(run('brick', { ...wall, thickness: '9' }), 'Bricks needed (with wastage)'), 911);
    assert.equal(value(run('brick', { ...wall, thickness: '4.5' }), 'Bricks needed (with wastage)'), 456);
    assert.equal(value(run('brick', { ...wall, thickness: '13.5' }), 'Bricks needed (with wastage)'), 1366);
    assert.equal(value(run('brick', { ...wall, thickness: '9' }), 'Bricks per sq ft of wall'), 9.1);
  });

  it('adds wastage and rounds up', () => {
    // 910.22 × 1.05 = 955.7 → 956
    assert.equal(value(run('brick', { ...wall, wastePct: 5 }), 'Bricks needed (with wastage)'), 956);
  });

  it('uses the brick size and joint entered', () => {
    // 8.625 × 4.125 × 2.75 in brick, 3/8 joint: 144 ÷ (9 × 3.125) = 5.12 per leaf × 2 × 100 = exactly 1,024
    const result = run('brick', { ...wall, brickLength: 8.625, brickWidth: 4.125, brickHeight: 2.75 });
    assert.equal(value(result, 'Bricks needed (with wastage)'), 1024);
    // no mortar joint: 144 ÷ 27 = 5.333 × 2 × 100 = 1,066.7 → 1,067
    assert.equal(value(run('brick', { ...wall, mortarJoint: 0 }), 'Bricks needed (with wastage)'), 1067);
  });

  it('deducts openings, including zero and full-wall openings', () => {
    assert.equal(value(run('brick', { ...wall, openingsArea: 0 }), 'Net wall area'), 100);
    // blank openings are treated as zero
    const blank = calc('brick').compute({ ...withDefaults(calc('brick'), wall), openingsArea: undefined });
    assert.equal(value(blank, 'Net wall area'), 100);
    // 100 − 21 = 79 sq ft × 9.1022 = 719.08 → 720
    const result = run('brick', { ...wall, openingsArea: 21 });
    assert.equal(value(result, 'Net wall area'), 79);
    assert.equal(value(result, 'Bricks needed (with wastage)'), 720);
    assert.equal(value(run('brick', { ...wall, openingsArea: 100 }), 'Bricks needed (with wastage)'), 0);
    throwsCalcError(() => run('brick', { ...wall, openingsArea: 100.5 }), 'openingsArea');
  });

  it('prices bricks per thousand only when a price is entered', () => {
    const blank = run('brick', { ...wall, wastePct: 5 });
    assert.ok(!hasRow(blank, 'Brick cost'));
    assert.match(notes(blank), /Enter a price per 1,000 bricks to see a cost estimate\./);
    // 956 ÷ 1,000 × 15,000 = 14,340
    assert.equal(value(run('brick', { ...wall, wastePct: 5, pricePer1000: 15000 }), 'Brick cost'), 14340);
    // a price of zero is a real entry, not a blank
    assert.equal(value(run('brick', { ...wall, pricePer1000: 0 }), 'Brick cost'), 0);
  });

  it('rejects missing, zero and negative dimensions', () => {
    throwsCalcError(() => run('brick', { wallHeight: 10 }), 'wallLength');
    throwsCalcError(() => run('brick', { wallLength: 0, wallHeight: 10 }), 'wallLength');
    throwsCalcError(() => run('brick', { wallLength: 10, wallHeight: -3 }), 'wallHeight');
    throwsCalcError(() => run('brick', { ...wall, pricePer1000: -5 }), 'pricePer1000');
  });
});

describe('cement', () => {
  it('converts wet volume to bags', () => {
    // 150 cu ft × 1.54 = 231 dry; ÷ 7 = 33 cu ft × 40 kg = 1,320 kg = 26.4 bags → 27
    const result = run('cement', { volume: 150, wastagePct: 0 });
    assert.equal(value(result, 'Dry material volume'), 231);
    assert.equal(value(result, 'Cement weight (with wastage)'), 1320);
    assert.equal(value(result, 'Cement bags'), 27);
    // +5% → 1,386 kg = 27.72 → 28
    assert.equal(value(run('cement', { volume: 150 }), 'Cement bags'), 28);
  });

  it('handles cubic metres, other bag weights and mortar mixes', () => {
    // 1 cu m = 35.3147 cu ft; × 1.54 ÷ 7 × 40 = 310.77 kg = 6.2 bags → 7 (the familiar "about 6.2 bags per cu m" of 1:2:4)
    const metric = run('cement', { volume: 1, volumeUnit: 'cum', wastagePct: 0 });
    assert.equal(value(metric, 'Cement weight (with wastage)'), 310.77);
    assert.equal(value(metric, 'Cement bags'), 7);
    // 1,320 kg in 40 kg bags = exactly 33
    assert.equal(value(run('cement', { volume: 150, wastagePct: 0, bagWeight: 40 }), 'Cement bags'), 33);
    // 100 cu ft of 1:4 mortar at 1.33: 133 ÷ 5 = 26.6 cu ft × 40 = 1,064 kg = 21.28 → 22
    const mortar = run('cement', { volume: 100, mix: '1:4', dryFactor: 1.33, wastagePct: 0 });
    assert.equal(value(mortar, 'Cement bags'), 22);
  });

  it('prices bags only when a price is entered', () => {
    const blank = run('cement', { volume: 150 });
    assert.ok(!hasRow(blank, 'Cement cost'));
    assert.match(notes(blank), /Enter a price per bag to see a cost estimate\./);
    assert.equal(value(run('cement', { volume: 150, pricePerBag: 1500 }), 'Cement cost'), 42000);
  });
});

describe('steel', () => {
  it('uses d² ÷ 162 kg per metre', () => {
    // 12 mm: 144/162 = 0.8889 kg/m; 10 × 40 ft = 400 ft = 121.92 m → 108.37 kg
    const result = run('steel', { barDiameter: 12, barLength: 40, barCount: 10, wastePct: 0 });
    assert.equal(value(result, 'Total bar length'), 400);
    assert.equal(value(result, 'Total bar length (metric)'), 121.92);
    assert.equal(value(result, 'Unit weight'), 0.889);
    assert.equal(value(result, 'Steel weight (with waste)'), 108.37);
    assert.equal(value(result, 'Steel weight in tonnes'), 0.108);
  });

  it('matches the standard unit weights', () => {
    // 10 mm 0.617, 16 mm 1.580, 20 mm 2.469, 25 mm 3.858 kg/m
    const unit = (d: number) => value(run('steel', { barDiameter: d, barCount: 1 }), 'Unit weight');
    assert.equal(unit(10), 0.617);
    assert.equal(unit(16), 1.58);
    assert.equal(unit(20), 2.469);
    assert.equal(unit(25), 3.858);
    // one 40 ft bar of 16 mm = 12.192 m × 1.5802 = 19.27 kg
    const one = run('steel', { barDiameter: 16, barLength: 40, barCount: 1, wastePct: 0 });
    assert.equal(value(one, 'Steel weight (with waste)'), 19.27);
  });

  it('adds cutting waste and prices by the kg', () => {
    // 108.3733 × 1.03 = 111.62 kg
    assert.equal(
      value(run('steel', { barDiameter: 12, barLength: 40, barCount: 10 }), 'Steel weight (with waste)'),
      111.62,
    );
    // 108.3733 kg × 250 = 27,093.33
    const priced = run('steel', { barDiameter: 12, barLength: 40, barCount: 10, wastePct: 0, pricePerKg: 250 });
    close(value(priced, 'Steel cost'), 27093.33, 0.01);
    const blank = run('steel', { barDiameter: 12, barCount: 10 });
    assert.ok(!hasRow(blank, 'Steel cost'));
    assert.match(notes(blank), /Enter a price per kg/);
  });

  it('validates diameter and bar count', () => {
    throwsCalcError(() => run('steel', { barDiameter: 5, barCount: 10 }), 'barDiameter');
    throwsCalcError(() => run('steel', { barDiameter: 12 }), 'barCount');
    throwsCalcError(() => run('steel', { barDiameter: 12, barCount: 2.5 }), 'barCount');
    throwsCalcError(() => run('steel', { barDiameter: 12, barCount: 0 }), 'barCount');
  });
});

describe('sand and gravel', () => {
  it('sand: direct volume, density and unit conversion', () => {
    // 100 cu ft = 2.8317 cu m × 1,600 = 4.53 t
    const direct = run('sand', { volume: 100, allowancePct: 0 });
    assert.equal(value(direct, 'Sand required'), 100);
    assert.equal(value(direct, 'Sand required (metric)'), 2.83);
    assert.equal(value(direct, 'Approximate weight'), 4.53);
    // 1 cu m entered directly = 35.31 cu ft and 1.6 t
    const metric = run('sand', { volume: 1, volumeUnit: 'cum', allowancePct: 0 });
    assert.equal(value(metric, 'Sand required'), 35.31);
    assert.equal(value(metric, 'Sand required (metric)'), 1);
    assert.equal(value(metric, 'Approximate weight'), 1.6);
  });

  it('sand: share of a concrete or mortar mix', () => {
    // 150 cu ft of 1:2:4 → 150 × 1.54 × 2/7 = 66; +10% = 72.6
    assert.equal(value(run('sand', { volume: 150, basis: '1:2:4' }), 'Sand required'), 72.6);
    // 100 cu ft of 1:6 mortar → 100 × 1.33 × 6/7 = 114
    assert.equal(value(run('sand', { volume: 100, basis: '1:6', allowancePct: 0 }), 'Sand required'), 114);
  });

  it('gravel: aggregate share and weight', () => {
    // 150 × 1.54 × 4/7 = 132; +5% = 138.6 cu ft = 3.9247 cu m × 1,500 = 5.89 t
    const result = run('gravel', { volume: 150, basis: '1:2:4' });
    assert.equal(value(result, 'Crush required'), 138.6);
    assert.equal(value(result, 'Crush required (metric)'), 3.92);
    assert.equal(value(result, 'Approximate weight'), 5.89);
    // mortar mixes have no coarse aggregate, so they are not offered
    throwsCalcError(() => run('gravel', { volume: 150, basis: '1:4' }), 'basis');
  });

  it('prices by the cu ft only when a price is entered', () => {
    assert.ok(!hasRow(run('sand', { volume: 100 }), 'Sand cost'));
    assert.match(notes(run('gravel', { volume: 100 })), /Enter a price per cu ft to see a cost estimate\./);
    // 110 cu ft × 60 = 6,600
    assert.equal(value(run('sand', { volume: 100, pricePerCuFt: 60 }), 'Sand cost'), 6600);
    assert.equal(value(run('gravel', { volume: 100, allowancePct: 0, pricePerCuFt: 100 }), 'Crush cost'), 10000);
  });
});

describe('mortar and plaster', () => {
  it('mortar: 1,000 sq ft at 0.5 in', () => {
    // wet 41.667; dry × 1.33 = 55.417; 1:4 → cement 11.083 cu ft = 8.87 bags → 9; sand 44.33
    const result = run('mortar', { wallArea: 1000, thickness: 0.5, mix: '1:4' });
    assert.equal(value(result, 'Wet mortar volume'), 41.67);
    assert.equal(value(result, 'Cement'), 9);
    assert.equal(value(result, 'Sand'), 44.33);
    // 1:6 → cement 55.417/7 = 7.917 cu ft = 6.33 bags → 7; sand 47.5
    const lean = run('mortar', { wallArea: 1000, thickness: 0.5, mix: '1:6' });
    assert.equal(value(lean, 'Cement'), 7);
    assert.equal(value(lean, 'Sand'), 47.5);
  });

  it('plaster: 1,000 sq ft at 12 mm', () => {
    // 12 mm = 0.03937 ft → wet 39.37; dry 52.362; 1:4 → cement 10.472 cu ft = 8.38 bags → 9; sand 41.89
    const result = run('plaster', { wallArea: 1000 });
    assert.equal(value(result, 'Wet plaster volume'), 39.37);
    assert.equal(value(result, 'Wet plaster volume (metric)'), 1.11);
    assert.equal(value(result, 'Cement'), 9);
    assert.equal(value(result, 'Sand'), 41.89);
    // 1:5 → cement 52.362/6 = 8.727 cu ft = 6.98 bags → 7; sand 43.64
    const medium = run('plaster', { wallArea: 1000, mix: '1:5' });
    assert.equal(value(medium, 'Cement'), 7);
    assert.equal(value(medium, 'Sand'), 43.64);
  });

  it('a 304.8 mm plaster layer equals a 12 in mortar layer (mm ↔ in)', () => {
    const plaster = run('plaster', { wallArea: 100, thickness: 25.4 });
    const mortar = run('mortar', { wallArea: 100, thickness: 1 });
    assert.equal(value(plaster, 'Wet plaster volume'), value(mortar, 'Wet mortar volume'));
    assert.equal(value(plaster, 'Sand'), value(mortar, 'Sand'));
  });
});

describe('boundary-wall', () => {
  it('counts bricks and prices bricks and labour', () => {
    // 100 × 7 = 700 sq ft × 9.1022 = 6,371.6 × 1.05 = 6,690.1 → 6,691
    const blank = run('boundary-wall', { length: 100, height: 7 });
    assert.equal(value(blank, 'Wall area (one face)'), 700);
    assert.equal(value(blank, 'Bricks needed (with wastage)'), 6691);
    assert.equal(blank.rows.filter((r) => r.format === 'pkr').length, 0);

    // bricks 6.691 × 15,000 = 100,365; labour 700 × 50 = 35,000; total 135,365
    const priced = run('boundary-wall', { length: 100, height: 7, pricePer1000: 15000, labourRatePerSqFt: 50 });
    assert.equal(value(priced, 'Brick cost'), 100365);
    assert.equal(value(priced, 'Labour cost'), 35000);
    assert.equal(value(priced, 'Total (priced lines)'), 135365);

    const partial = run('boundary-wall', { length: 100, height: 7, labourRatePerSqFt: 50 });
    assert.ok(!hasRow(partial, 'Brick cost'));
    assert.equal(value(partial, 'Total (priced lines)'), 35000);
    assert.match(notes(partial), /Enter a price per 1,000 bricks/);
  });
});

describe('labour', () => {
  const crew = { workers1: 2, days1: 10, rate1: 2000, trade2: 'helper', workers2: 4, days2: 10, rate2: 1000 };

  it('totals man-days and cost by trade', () => {
    const result = run('labour', crew);
    assert.equal(value(result, '1. Mason — man-days'), 20);
    assert.equal(value(result, '1. Mason — amount'), 40000);
    assert.equal(value(result, '2. Helper — amount'), 40000);
    assert.equal(value(result, 'Total man-days'), 60);
    assert.equal(value(result, 'Total labour cost (priced trades)'), 80000);
  });

  it('leaves trades without a rate out of the total', () => {
    const result = run('labour', { ...crew, trade3: 'plumber', workers3: 1, days3: 3 });
    assert.equal(value(result, '3. Plumber — man-days'), 3);
    assert.ok(!hasRow(result, '3. Plumber — amount'));
    assert.equal(value(result, 'Total man-days'), 63);
    assert.equal(value(result, 'Total labour cost (priced trades)'), 80000);
    assert.match(notes(result), /Enter a daily rate for plumber/);
  });

  it('shows man-days only when no rate is entered at all', () => {
    const result = run('labour', { workers1: 2, days1: 10 });
    assert.equal(value(result, 'Total man-days'), 20);
    assert.equal(result.rows.filter((r) => r.format === 'pkr').length, 0);
  });

  it('validates the crew', () => {
    throwsCalcError(() => run('labour', {}), 'workers1');
    throwsCalcError(() => run('labour', { workers1: 2, days1: 10, workers2: 3 }), 'days2');
    throwsCalcError(() => run('labour', { workers1: 2, days1: 10, days2: 3 }), 'workers2');
    throwsCalcError(() => run('labour', { workers1: 1.5, days1: 10 }), 'workers1');
    assert.equal(value(run('labour', { workers1: 1, days1: 0.5 }), 'Total man-days'), 0.5);
  });
});

describe('material-wastage', () => {
  it('adds wastage and rounds countable items up', () => {
    const result = run('material-wastage', { netQuantity: 1210, wastagePct: 5, unitLabel: 'bricks' });
    assert.equal(value(result, 'Wastage quantity'), 60.5);
    assert.equal(value(result, 'Gross quantity'), 1270.5);
    assert.equal(value(result, 'Quantity to order (rounded up)'), 1271);
  });

  it('keeps measured quantities exact and supports 0% wastage', () => {
    const result = run('material-wastage', { netQuantity: 1000, wastagePct: 3, unitLabel: 'kg' });
    assert.equal(value(result, 'Gross quantity'), 1030);
    assert.ok(!hasRow(result, 'Quantity to order (rounded up)'));
    const none = run('material-wastage', { netQuantity: 250, wastagePct: 0, unitLabel: 'bags' });
    assert.equal(value(none, 'Wastage quantity'), 0);
    assert.equal(value(none, 'Quantity to order (rounded up)'), 250);
  });
});

/* ------------------------------------------------------------------ */
/* Finishing                                                           */
/* ------------------------------------------------------------------ */

describe('paint', () => {
  it('works from room dimensions', () => {
    // 2 × (14 + 12) × 10 = 520 − 40 = 480 sq ft; 480 × 2 ÷ 110 = 8.727 × 1.05 = 9.16 L
    const result = run('paint', { roomLength: 14, roomWidth: 12, roomHeight: 10, openingsArea: 40 });
    assert.equal(value(result, 'Paintable area'), 480);
    assert.equal(value(result, 'Paint required'), 9.16);
  });

  it('works from a direct wall area with zero openings', () => {
    const result = run('paint', { wallArea: 480, openingsArea: 0 });
    assert.equal(value(result, 'Paintable area'), 480);
    assert.equal(value(result, 'Paint required'), 9.16);
    // one coat at 100 sq ft per litre with no waste: 500 ÷ 100 = 5 L
    const simple = run('paint', { wallArea: 500, coats: 1, coverage: 100, wastePct: 0 });
    assert.equal(value(simple, 'Paint required'), 5);
  });

  it('prices by the litre only when a price is entered', () => {
    const blank = run('paint', { wallArea: 480 });
    assert.ok(!hasRow(blank, 'Paint cost'));
    assert.match(notes(blank), /Enter a price per litre to see a cost estimate\./);
    // 9.1636 L × 1,000 = 9,163.64
    close(value(run('paint', { wallArea: 480, pricePerLitre: 1000 }), 'Paint cost'), 9163.64, 0.01);
  });

  it('needs a wall area or all three room dimensions', () => {
    throwsCalcError(() => run('paint', {}), 'wallArea');
    throwsCalcError(() => run('paint', { roomLength: 14, roomWidth: 12 }), 'roomHeight');
    throwsCalcError(() => run('paint', { roomWidth: 12, roomHeight: 10 }), 'roomLength');
    throwsCalcError(() => run('paint', { wallArea: 100, openingsArea: 150 }), 'openingsArea');
    throwsCalcError(() => run('paint', { wallArea: 100, coverage: 0 }), 'coverage');
    throwsCalcError(() => run('paint', { wallArea: 100, coats: 1.5 }), 'coats');
  });
});

describe('tiles', () => {
  it('rounds tiles and boxes up', () => {
    // 200 × 1.1 = 220 sq ft ÷ 4 sq ft = 55 tiles (exactly); ÷ 4 per box = 13.75 → 14 boxes covering 224 sq ft
    const result = run('tiles', { floorArea: 200, tileSize: '24x24', tilesPerBox: 4 });
    assert.equal(value(result, 'Tiles needed (with wastage)'), 55);
    assert.equal(value(result, 'Boxes to buy (rounded up)'), 14);
    assert.equal(value(result, 'Area covered by those boxes'), 224);
  });

  it('handles every tile size', () => {
    const count = (tileSize: string) =>
      value(run('tiles', { floorArea: 200, tileSize }), 'Tiles needed (with wastage)');
    assert.equal(count('12x12'), 220); // 220 ÷ 1
    assert.equal(count('16x16'), 124); // 220 ÷ 1.7778 = 123.75
    assert.equal(count('24x24'), 55);
    assert.equal(count('24x48'), 28); // 220 ÷ 8 = 27.5
    assert.equal(count('32x32'), 31); // 220 ÷ 7.1111 = 30.94
  });

  it('does not add a box when the division is exact', () => {
    const result = run('tiles', { floorArea: 100, tileSize: '24x24', wastePct: 0, tilesPerBox: 5 });
    assert.equal(value(result, 'Tiles needed (with wastage)'), 25);
    assert.equal(value(result, 'Boxes to buy (rounded up)'), 5);
    // one tile over needs one more box
    const over = run('tiles', { floorArea: 104, tileSize: '24x24', wastePct: 0, tilesPerBox: 5 });
    assert.equal(value(over, 'Tiles needed (with wastage)'), 26);
    assert.equal(value(over, 'Boxes to buy (rounded up)'), 6);
  });

  it('prices full boxes only when a price is entered', () => {
    const blank = run('tiles', { floorArea: 200, tilesPerBox: 4 });
    assert.ok(!hasRow(blank, 'Tile cost'));
    assert.match(notes(blank), /Enter a price per box to see a cost estimate\./);
    assert.equal(value(run('tiles', { floorArea: 200, tilesPerBox: 4, pricePerBox: 5000 }), 'Tile cost'), 70000);
  });

  it('still counts tiles when tiles per box is blank', () => {
    const result = run('tiles', { floorArea: 200, pricePerBox: 5000 });
    assert.equal(value(result, 'Tiles needed (with wastage)'), 55);
    assert.ok(!hasRow(result, 'Boxes to buy (rounded up)'));
    assert.ok(!hasRow(result, 'Tile cost'));
    assert.match(notes(result), /Enter the number of tiles per box/);
    throwsCalcError(() => run('tiles', { floorArea: 200, tilesPerBox: 4.5 }), 'tilesPerBox');
  });
});

describe('flooring', () => {
  it('rounds packs up', () => {
    // 14 × 12 = 168; × 1.1 = 184.8; ÷ 21.5 = 8.6 → 9 packs
    const result = run('flooring', { roomLength: 14, roomWidth: 12, coveragePerPack: 21.5 });
    assert.equal(value(result, 'Floor area'), 168);
    assert.equal(value(result, 'Area to buy (with wastage)'), 184.8);
    assert.equal(value(result, 'Packs to buy (rounded up)'), 9);
    // exact: 100 sq ft ÷ 20 = 5 packs
    const exact = run('flooring', { roomLength: 10, roomWidth: 10, wastePct: 0, coveragePerPack: 20 });
    assert.equal(value(exact, 'Packs to buy (rounded up)'), 5);
  });

  it('prices packs only when a price is entered; the material is a label only', () => {
    const base = { roomLength: 14, roomWidth: 12, coveragePerPack: 21.5 };
    assert.match(notes(run('flooring', base)), /Enter a price per pack to see a cost estimate\./);
    const vinyl = run('flooring', { ...base, material: 'vinyl', pricePerPack: 4000 });
    const marble = run('flooring', { ...base, material: 'marble', pricePerPack: 4000 });
    assert.equal(value(vinyl, 'Vinyl cost'), 36000);
    assert.equal(value(marble, 'Marble cost'), 36000);
    assert.match(notes(run('flooring', { roomLength: 14, roomWidth: 12 })), /Enter the coverage per pack/);
  });
});

describe('wallpaper', () => {
  it('counts strips and rolls', () => {
    // 144 in ÷ 21 = 6.86 → 7 strips; 33 ft roll ÷ 9 ft = 3.67 → 3 strips per roll; 7 × 1.1 ÷ 3 = 2.57 → 3 rolls
    const result = run('wallpaper', { wallWidth: 12, wallHeight: 9 });
    assert.equal(value(result, 'Wall area'), 108);
    assert.equal(value(result, 'Strips needed'), 7);
    assert.equal(value(result, 'Full strips per roll'), 3);
    assert.equal(value(result, 'Rolls to buy (rounded up)'), 3);
  });

  it('allows for the pattern repeat', () => {
    // 8 ft wall, no repeat: 396 ÷ 96 = 4.1 → 4 strips per roll; 7.7 ÷ 4 = 1.9 → 2 rolls
    const plain = run('wallpaper', { wallWidth: 12, wallHeight: 8, patternRepeat: 0 });
    assert.equal(value(plain, 'Cut length per strip'), 8);
    assert.equal(value(plain, 'Rolls to buy (rounded up)'), 2);
    // 36 in repeat: cut length rounds up to 108 in = 9 ft → 3 strips per roll → 7.7 ÷ 3 = 2.6 → 3 rolls
    const patterned = run('wallpaper', { wallWidth: 12, wallHeight: 8, patternRepeat: 36 });
    assert.equal(value(patterned, 'Cut length per strip'), 9);
    assert.equal(value(patterned, 'Full strips per roll'), 3);
    assert.equal(value(patterned, 'Rolls to buy (rounded up)'), 3);
  });

  it('rejects a roll shorter than one strip', () => {
    throwsCalcError(() => run('wallpaper', { wallWidth: 12, wallHeight: 40 }), 'rollLength');
    throwsCalcError(() => run('wallpaper', { wallWidth: 12, wallHeight: 9, rollWidth: 0 }), 'rollWidth');
  });
});

describe('false-ceiling', () => {
  it('counts panels for each board size and prices the area', () => {
    // 168 × 1.1 = 184.8 sq ft: ÷ 4 = 46.2 → 47; ÷ 8 = 23.1 → 24; ÷ 32 = 5.8 → 6
    assert.equal(value(run('false-ceiling', { ceilingArea: 168, boardSize: '2x2' }), 'Panels needed (with wastage)'), 47);
    assert.equal(value(run('false-ceiling', { ceilingArea: 168, boardSize: '2x4' }), 'Panels needed (with wastage)'), 24);
    assert.equal(value(run('false-ceiling', { ceilingArea: 168, boardSize: '4x8' }), 'Panels needed (with wastage)'), 6);
    const blank = run('false-ceiling', { ceilingArea: 168 });
    assert.ok(!hasRow(blank, 'Ceiling cost'));
    assert.match(notes(blank), /Enter a rate per sq ft to see a cost estimate\./);
    assert.equal(value(run('false-ceiling', { ceilingArea: 168, ratePerSqFt: 200 }), 'Ceiling cost'), 33600);
  });
});

describe('budget calculators', () => {
  it('kitchen-budget itemises and totals', () => {
    const result = run('kitchen-budget', {
      cabinetLength: 20,
      cabinetRate: 10000,
      countertopArea: 30,
      countertopRate: 1000,
      fixturesAllowance: 50000,
      appliancesAllowance: 100000,
    });
    assert.equal(value(result, 'Cabinets'), 200000);
    assert.equal(value(result, 'Countertop'), 30000);
    assert.equal(value(result, 'Kitchen budget (priced lines)'), 380000);

    const noRates = run('kitchen-budget', { cabinetLength: 20, countertopArea: 30 });
    assert.equal(noRates.rows.filter((r) => r.format === 'pkr').length, 0);
    assert.match(notes(noRates), /Enter a cabinet rate per running ft/);
    assert.equal(value(run('kitchen-budget', { appliancesAllowance: 100000 }), 'Kitchen budget (priced lines)'), 100000);
    throwsCalcError(() => run('kitchen-budget', {}), 'cabinetLength');
  });

  it('bathroom-renovation adds contingency to the subtotal', () => {
    // (40 + 180) × 500 = 110,000 + 100,000 + 50,000 = 260,000; +10% = 286,000
    const result = run('bathroom-renovation', {
      floorArea: 40,
      wallTiledArea: 180,
      tileRatePerSqFt: 500,
      fixturesAllowance: 100000,
      labourAllowance: 50000,
    });
    assert.equal(value(result, 'Total tiled area'), 220);
    assert.equal(value(result, 'Tiling'), 110000);
    assert.equal(value(result, 'Subtotal'), 260000);
    assert.equal(value(result, 'Contingency (10%)'), 26000);
    assert.equal(value(result, 'Bathroom budget (priced lines)'), 286000);
    // floor only, no wall tiling
    assert.equal(value(run('bathroom-renovation', { floorArea: 40 }), 'Total tiled area'), 40);
  });

  it('renovation multiplies area by the rates entered', () => {
    const result = run('renovation', { totalArea: 1000, materialRatePerSqFt: 1000, labourRatePerSqFt: 500 });
    assert.equal(value(result, 'Subtotal'), 1500000);
    assert.equal(value(result, 'Renovation budget (priced lines)'), 1650000);
    const noContingency = run('renovation', { totalArea: 1000, materialRatePerSqFt: 1000, contingencyPct: 0 });
    assert.equal(value(noContingency, 'Renovation budget (priced lines)'), 1000000);
    assert.match(notes(noContingency), /Enter a labour rate per sq ft/);
    const blank = run('renovation', { totalArea: 1000 });
    assert.deepEqual(
      blank.rows.map((r) => r.label),
      ['Area to renovate'],
    );
  });
});

/* ------------------------------------------------------------------ */
/* Energy                                                              */
/* ------------------------------------------------------------------ */

describe('solar-size', () => {
  it('sizes a system from monthly units', () => {
    // 600 ÷ 30 = 20 kWh/day; ÷ (5 × 0.8) = 5 kW; 5,000 ÷ 585 = 8.5 → 9 panels = 5.265 kWp; 9 × 28 = 252 sq ft
    const result = run('solar-size', { monthlyUnits: 600 });
    assert.equal(value(result, 'Average daily use'), 20);
    assert.equal(value(result, 'Estimated system size'), 5);
    assert.equal(value(result, 'Panels (rounded up)'), 9);
    assert.equal(value(result, 'Installed capacity with those panels'), 5.27);
    assert.equal(value(result, 'Approximate roof area'), 252);
  });

  it('responds to sun hours, losses and panel size', () => {
    // 900 ÷ 30 = 30; ÷ (4.5 × 0.75 = 3.375) = 8.89 kW; ÷ 550 W = 16.2 → 17 panels
    const result = run('solar-size', { monthlyUnits: 900, sunHours: 4.5, lossesPct: 25, panelWatt: 550 });
    assert.equal(value(result, 'Estimated system size'), 8.89);
    assert.equal(value(result, 'Panels (rounded up)'), 17);
    // exactly 5 kW ÷ 500 W = 10 panels, not 11
    assert.equal(value(run('solar-size', { monthlyUnits: 600, panelWatt: 500 }), 'Panels (rounded up)'), 10);
    // zero losses
    assert.equal(value(run('solar-size', { monthlyUnits: 600, lossesPct: 0 }), 'Estimated system size'), 4);
  });

  it('validates inputs that would divide by zero', () => {
    throwsCalcError(() => run('solar-size', {}), 'monthlyUnits');
    throwsCalcError(() => run('solar-size', { monthlyUnits: 600, sunHours: 0 }), 'sunHours');
    throwsCalcError(() => run('solar-size', { monthlyUnits: 600, lossesPct: 100 }), 'lossesPct');
    throwsCalcError(() => run('solar-size', { monthlyUnits: 600, panelWatt: 0 }), 'panelWatt');
  });
});

describe('solar-savings', () => {
  it('estimates generation without any tariff', () => {
    // 5 × 5 × 0.8 = 20 kWh/day → 600 a month, 7,300 a year; 70% on site = 420, exported 180
    const result = run('solar-savings', { systemKw: 5 });
    assert.equal(value(result, 'Estimated monthly generation'), 600);
    assert.equal(value(result, 'Estimated annual generation'), 7300);
    assert.equal(value(result, 'Used on site per month'), 420);
    assert.equal(value(result, 'Exported per month'), 180);
    assert.equal(result.rows.filter((r) => r.format === 'pkr').length, 0);
    assert.match(notes(result), /Enter your import tariff per kWh/);
  });

  it('values self-consumed and exported units at the rates entered', () => {
    // import 50 only: 0.7 × 50 = 35 per kWh → 21,000 a month, 255,500 a year
    const importOnly = run('solar-savings', { systemKw: 5, importTariff: 50 });
    assert.equal(value(importOnly, 'Monthly saving (scenario)'), 21000);
    assert.equal(value(importOnly, 'Annual saving (scenario)'), 255500);
    assert.ok(!hasRow(importOnly, 'Simple payback (scenario)'));
    assert.match(notes(importOnly), /exported units are valued at zero/);
    // + export 20: 35 + 0.3 × 20 = 41 per kWh → 24,600 a month, 299,300 a year; 1,000,000 ÷ 299,300 = 3.34 years
    const full = run('solar-savings', { systemKw: 5, importTariff: 50, exportCredit: 20, systemCost: 1000000 });
    assert.equal(value(full, 'Monthly saving (scenario)'), 24600);
    assert.equal(value(full, 'Annual saving (scenario)'), 299300);
    assert.equal(value(full, 'Simple payback (scenario)'), 3.34);
    assert.match(notes(full), /not guaranteed/);
  });

  it('does not divide by zero when the saving is zero', () => {
    const result = run('solar-savings', { systemKw: 5, importTariff: 0, systemCost: 1000000 });
    assert.equal(value(result, 'Annual saving (scenario)'), 0);
    assert.ok(!hasRow(result, 'Simple payback (scenario)'));
    // 100% self-consumption exports nothing
    assert.equal(value(run('solar-savings', { systemKw: 5, selfConsumptionPct: 100 }), 'Exported per month'), 0);
  });
});

describe('electricity-bill', () => {
  it('builds an illustrative bill from the user’s own rate', () => {
    // 300 × 50 = 15,000 + 1,000 = 16,000; 20% = 3,200; total 19,200
    const result = run('electricity-bill', { units: 300, tariff: 50, fixedCharges: 1000, taxesPct: 20 });
    assert.equal(value(result, 'Energy charge'), 15000);
    assert.equal(value(result, 'Fixed charges'), 1000);
    assert.equal(value(result, 'Taxes and surcharges (20%)'), 3200);
    assert.equal(value(result, 'Illustrative bill total'), 19200);
  });

  it('assumes no tariff, charge or tax', () => {
    const blank = run('electricity-bill', { units: 300, fixedCharges: 1000, taxesPct: 20 });
    assert.deepEqual(
      blank.rows.map((r) => r.label),
      ['Units consumed'],
    );
    assert.match(notes(blank), /Enter your rate per unit/);
    const noTax = run('electricity-bill', { units: 300, tariff: 50 });
    assert.equal(value(noTax, 'Illustrative bill total'), 15000);
    assert.match(notes(noTax), /taxes and surcharges are not included/);
  });

  it('accepts zero units', () => {
    const result = run('electricity-bill', { units: 0, tariff: 50, fixedCharges: 1000 });
    assert.equal(value(result, 'Energy charge'), 0);
    assert.equal(value(result, 'Illustrative bill total'), 1000);
    throwsCalcError(() => run('electricity-bill', { tariff: 50 }), 'units');
  });
});

describe('battery-backup', () => {
  it('sizes the battery in Wh, kWh and Ah', () => {
    // 500 W × 4 h = 2,000 Wh; ÷ (0.9 × 0.8) = 2,777.78 Wh = 2.78 kWh; ÷ 24 V = 115.74 Ah
    const result = run('battery-backup', { loadW: 500, backupHours: 4, voltage: '24' });
    assert.equal(value(result, 'Energy delivered to the load'), 2000);
    assert.equal(value(result, 'Required battery capacity'), 2777.78);
    assert.equal(value(result, 'Required battery capacity in kWh'), 2.78);
    assert.equal(value(result, 'Battery capacity at 24 V'), 115.74);
  });

  it('gives Ah at each voltage', () => {
    assert.equal(value(run('battery-backup', { loadW: 500, backupHours: 4, voltage: '12' }), 'Battery capacity at 12 V'), 231.48);
    assert.equal(value(run('battery-backup', { loadW: 500, backupHours: 4, voltage: '48' }), 'Battery capacity at 48 V'), 57.87);
  });

  it('needs a bigger battery at 50% depth of discharge (lead-acid)', () => {
    // 2,000 ÷ (0.9 × 0.5) = 4,444.44 Wh; ÷ 12 V = 370.37 Ah
    const result = run('battery-backup', { loadW: 500, backupHours: 4, voltage: '12', dodPct: 50 });
    assert.equal(value(result, 'Required battery capacity'), 4444.44);
    assert.equal(value(result, 'Battery capacity at 12 V'), 370.37);
    // ideal case: 100% efficiency and depth of discharge
    const ideal = run('battery-backup', { loadW: 1200, backupHours: 1, voltage: '12', inverterEfficiencyPct: 100, dodPct: 100 });
    assert.equal(value(ideal, 'Battery capacity at 12 V'), 100);
    throwsCalcError(() => run('battery-backup', { loadW: 500, backupHours: 4, dodPct: 0 }), 'dodPct');
    throwsCalcError(() => run('battery-backup', { loadW: 500, backupHours: 4, inverterEfficiencyPct: 0 }), 'inverterEfficiencyPct');
  });
});

describe('ac-size', () => {
  const room = { roomLength: 14, roomWidth: 12, roomHeight: 10 };

  it('estimates BTU/h and tons', () => {
    // 14 × 12 × 10 = 1,680 cu ft × 9 = 15,120 BTU/h = 1.26 tons → 1.5 ton band
    const result = run('ac-size', room);
    assert.equal(value(result, 'Room floor area'), 168);
    assert.equal(value(result, 'Estimated cooling load'), 15120);
    assert.equal(value(result, 'Equivalent capacity'), 1.26);
    assert.equal(value(result, 'Recommended AC size'), 1.5);
    assert.match(notes(result), /Recommended band: 1\.5 ton\./);
  });

  it('applies the disclosed adjustments', () => {
    // sunny × 1.1, poor × 1.1, top floor × 1.1 = 15,120 × 1.331 = 20,124.72; + 2 extra people × 600 = 21,324.72 → 2 ton
    const hot = run('ac-size', { ...room, sunExposure: 'sunny', insulation: 'poor', topFloor: 'yes', occupants: 4 });
    assert.equal(value(hot, 'Estimated cooling load'), 21324.72);
    assert.equal(value(hot, 'Recommended AC size'), 2);
    // shaded × 0.9, good × 0.9 = 12,247.2 BTU/h = 1.02 tons → still the 1.5 ton band
    const cool = run('ac-size', { ...room, sunExposure: 'shaded', insulation: 'good' });
    assert.equal(value(cool, 'Estimated cooling load'), 12247.2);
    assert.equal(value(cool, 'Recommended AC size'), 1.5);
    // occupants at or below two add nothing
    assert.equal(value(run('ac-size', { ...room, occupants: 0 }), 'Estimated cooling load'), 15120);
  });

  it('picks the band at the boundaries', () => {
    // 10 × 10 × 10 × 9 = 9,000 → 0.75 → 1 ton
    assert.equal(value(run('ac-size', { roomLength: 10, roomWidth: 10, roomHeight: 10 }), 'Recommended AC size'), 1);
    // exactly 12,000 BTU/h (1 ton) stays in the 1 ton band: 10 × 12 × (100/9) ft … use 1,333.33 cu ft
    const oneTon = run('ac-size', { roomLength: 10, roomWidth: 10, roomHeight: 8, occupants: 10 });
    // 800 × 9 = 7,200 + 8 × 600 = 12,000
    assert.equal(value(oneTon, 'Estimated cooling load'), 12000);
    assert.equal(value(oneTon, 'Recommended AC size'), 1);
    // 20 × 20 × 10 × 9 = 36,000 = 3 tons → multiple units
    const big = run('ac-size', { roomLength: 20, roomWidth: 20, roomHeight: 10 });
    assert.equal(value(big, 'Equivalent capacity'), 3);
    assert.ok(!hasRow(big, 'Recommended AC size'));
    assert.equal(value(big, 'Recommended total capacity'), 3);
    assert.match(notes(big), /multiple units/);
  });
});

describe('generator-size', () => {
  it('converts load to kW and kVA', () => {
    // 3,000 + 1,500 = 4,500 W × 1.2 = 5.4 kW ÷ 0.8 = 6.75 kVA → 7.5–10 kVA
    const result = run('generator-size', { runningLoadW: 3000, startingLoadW: 1500 });
    assert.equal(value(result, 'Peak load (running + starting surge)'), 4.5);
    assert.equal(value(result, 'Required capacity'), 5.4);
    assert.equal(value(result, 'Required rating'), 6.75);
    assert.equal(value(result, 'Suggested rating — from'), 7.5);
    assert.equal(value(result, 'Suggested rating — to'), 10);
  });

  it('works with no motor surge, unity power factor and no margin', () => {
    const result = run('generator-size', { runningLoadW: 2000, powerFactor: 1, safetyMarginPct: 0 });
    assert.equal(value(result, 'Required capacity'), 2);
    assert.equal(value(result, 'Required rating'), 2);
    assert.equal(value(result, 'Suggested rating — from'), 2);
    assert.equal(value(result, 'Suggested rating — to'), 2.5);
  });

  it('extends beyond the standard size list for very large loads', () => {
    // 2,000,000 W × 1.2 = 2,400 kW ÷ 0.8 = 3,000 kVA → 3,000 to 3,750
    const result = run('generator-size', { runningLoadW: 2000000 });
    assert.equal(value(result, 'Required rating'), 3000);
    assert.equal(value(result, 'Suggested rating — from'), 3000);
    assert.equal(value(result, 'Suggested rating — to'), 3750);
    throwsCalcError(() => run('generator-size', { runningLoadW: 2000, powerFactor: 0 }), 'powerFactor');
    throwsCalcError(() => run('generator-size', {}), 'runningLoadW');
  });
});

/* ------------------------------------------------------------------ */
/* Land & finance                                                      */
/* ------------------------------------------------------------------ */

describe('marla and kanal converters', () => {
  it('marla: all three conventions', () => {
    // 5 marla: 1,361.25 / 1,125 / 1,250 sq ft; ÷ 9 sq yd; × 0.09290304 sq m; ÷ 20 kanal
    const standard = run('marla', { quantity: 5, convention: '272.25' });
    assert.equal(value(standard, 'Square feet'), 1361.25);
    assert.equal(value(standard, 'Square yards (gaz)'), 151.25);
    assert.equal(value(standard, 'Square metres'), 126.46);
    assert.equal(value(standard, 'Kanal'), 0.25);

    const lahore = run('marla', { quantity: 5, convention: '225' });
    assert.equal(value(lahore, 'Square feet'), 1125);
    assert.equal(value(lahore, 'Square yards (gaz)'), 125);
    assert.equal(value(lahore, 'Square metres'), 104.52);
    assert.equal(value(lahore, 'Kanal'), 0.25);

    const society = run('marla', { quantity: 5, convention: '250' });
    assert.equal(value(society, 'Square feet'), 1250);
    assert.equal(value(society, 'Square yards (gaz)'), 138.89);
    assert.equal(value(society, 'Square metres'), 116.13);
  });

  it('marla: defaults to the 272.25 sq ft convention and discloses it', () => {
    const result = run('marla', { quantity: 1 });
    assert.equal(value(result, 'Square feet'), 272.25);
    assert.match(notes(result), /1 marla = 272\.25 sq ft/);
    assert.match(notes(run('marla', { quantity: 1, convention: '225' })), /1 marla = 225 sq ft/);
    throwsCalcError(() => run('marla', {}), 'quantity');
    throwsCalcError(() => run('marla', { quantity: 0 }), 'quantity');
    throwsCalcError(() => run('marla', { quantity: 5, convention: '300' }), 'convention');
  });

  it('kanal: 20 marla under every convention', () => {
    const expected: Record<string, [sqFt: number, sqYd: number, sqM: number]> = {
      '272.25': [5445, 605, 505.86],
      '225': [4500, 500, 418.06],
      '250': [5000, 555.56, 464.52],
    };
    for (const [convention, [sqFt, sqYd, sqM]] of Object.entries(expected)) {
      const result = run('kanal', { quantity: 1, convention });
      assert.equal(value(result, 'Marla'), 20);
      assert.equal(value(result, 'Square feet'), sqFt);
      assert.equal(value(result, 'Square yards (gaz)'), sqYd);
      assert.equal(value(result, 'Square metres'), sqM);
    }
    assert.equal(value(run('kanal', { quantity: 2.5, convention: '225' }), 'Marla'), 50);
  });

  it('square-feet: converts from any area unit to all the others', () => {
    const fromSqFt = run('square-feet', { area: 5445, fromUnit: 'sqft' });
    assert.deepEqual(
      fromSqFt.rows.map((r) => r.label),
      ['Square yards (gaz)', 'Square metres', 'Marla', 'Kanal'],
    );
    assert.equal(value(fromSqFt, 'Marla'), 20);
    assert.equal(value(fromSqFt, 'Kanal'), 1);
    assert.equal(value(fromSqFt, 'Square yards (gaz)'), 605);

    // the same 4,500 sq ft is 20 marla at 225 but 16.53 marla at 272.25
    assert.equal(value(run('square-feet', { area: 4500, convention: '225' }), 'Marla'), 20);
    assert.equal(value(run('square-feet', { area: 4500, convention: '272.25' }), 'Marla'), 16.5289);

    // 100 sq m = 1,076.39 sq ft = 119.6 sq yd
    const fromSqM = run('square-feet', { area: 100, fromUnit: 'sqm' });
    assert.equal(value(fromSqM, 'Square feet'), 1076.39);
    assert.equal(value(fromSqM, 'Square yards (gaz)'), 119.6);
    assert.ok(!hasRow(fromSqM, 'Square metres'));

    // 10 marla at 225 = 2,250 sq ft = 250 sq yd = 0.5 kanal
    const fromMarla = run('square-feet', { area: 10, fromUnit: 'marla', convention: '225' });
    assert.equal(value(fromMarla, 'Square feet'), 2250);
    assert.equal(value(fromMarla, 'Square yards (gaz)'), 250);
    assert.equal(value(fromMarla, 'Kanal'), 0.5);

    const fromKanal = run('square-feet', { area: 1, fromUnit: 'kanal', convention: '250' });
    assert.equal(value(fromKanal, 'Square feet'), 5000);
    assert.equal(value(fromKanal, 'Marla'), 20);

    const fromSqYd = run('square-feet', { area: 120, fromUnit: 'sqyd' });
    assert.equal(value(fromSqYd, 'Square feet'), 1080);
  });

  it('square-yard: square gaz to other units, and explains linear gaz', () => {
    // 120 sq yd × 9 = 1,080 sq ft = 100.34 sq m; ÷ 272.25 = 3.9669 marla; ÷ 225 = 4.8; ÷ 250 = 4.32
    const result = run('square-yard', { area: 120 });
    assert.equal(value(result, 'Square feet'), 1080);
    assert.equal(value(result, 'Square metres'), 100.34);
    assert.equal(value(result, 'Marla'), 3.9669);
    assert.equal(value(run('square-yard', { area: 120, convention: '225' }), 'Marla'), 4.8);
    assert.equal(value(run('square-yard', { area: 120, convention: '250' }), 'Marla'), 4.32);
    // 500 sq yd at 225 sq ft per marla is exactly 1 kanal
    assert.equal(value(run('square-yard', { area: 500, convention: '225' }), 'Kanal'), 1);
    assert.match(notes(result), /linear gaz is a length of 3 ft/);
    assert.ok(calc('square-yard').assumptions.some((a) => /linear gaz/i.test(a) && /square gaz/i.test(a)));
  });
});

describe('home-loan', () => {
  it('matches reference amortisation payments', () => {
    // Standard references: 100,000 at 12% over 12 months → 8,884.88; 200,000 at 6% over 30 years → 1,199.10
    close(amortizedPayment(100000, 0.01, 12), 8884.88, 0.005);
    close(amortizedPayment(200000, 0.005, 360), 1199.1, 0.005);

    const oneYear = run('home-loan', { principal: 100000, annualRatePct: 12, termYears: 1 });
    close(value(oneYear, 'Monthly payment'), 8884.88, 0.005);
    assert.equal(value(oneYear, 'Number of payments'), 12);
    close(value(oneYear, 'Total paid'), 106618.55, 0.02);
    close(value(oneYear, 'Total markup / interest'), 6618.55, 0.02);

    const thirtyYears = run('home-loan', { principal: 200000, annualRatePct: 6, termYears: 30 });
    close(value(thirtyYears, 'Monthly payment'), 1199.1, 0.005);
    assert.equal(value(thirtyYears, 'Number of payments'), 360);
  });

  it('handles a 0% rate without dividing by zero', () => {
    const result = run('home-loan', { principal: 1200000, annualRatePct: 0, termYears: 10 });
    assert.equal(value(result, 'Monthly payment'), 10000);
    assert.equal(value(result, 'Total paid'), 1200000);
    assert.equal(value(result, 'Total markup / interest'), 0);
  });

  it('supports quarterly payments', () => {
    // 1,000,000 at 12% (3% a quarter) over 20 quarters: annuity factor 14.87747 → 67,215.71
    const result = run('home-loan', { principal: 1000000, annualRatePct: 12, termYears: 5, frequency: 'quarterly' });
    close(value(result, 'Quarterly payment'), 67215.71, 0.01);
    assert.equal(value(result, 'Number of payments'), 20);
  });

  it('requires a principal and a rate — no rate is assumed', () => {
    throwsCalcError(() => run('home-loan', { annualRatePct: 12 }), 'principal');
    throwsCalcError(() => run('home-loan', { principal: 1000000 }), 'annualRatePct');
    throwsCalcError(() => run('home-loan', { principal: 1000000, annualRatePct: -1 }), 'annualRatePct');
    throwsCalcError(() => run('home-loan', { principal: 1000000, annualRatePct: 12, termYears: 0 }), 'termYears');
    assert.equal(defaultValues(calc('home-loan')).annualRatePct, undefined);
    assert.match(notes(run('home-loan', { principal: 1000000, annualRatePct: 12 })), /not an offer from any lender/);
  });

  it('pays back exactly the principal plus interest over the schedule', () => {
    // Walk the schedule: the balance must reach zero after the last payment.
    const principal = 5000000;
    const rate = 0.12 / 12;
    const payment = amortizedPayment(principal, rate, 240);
    let balance = principal;
    for (let i = 0; i < 240; i += 1) balance = balance * (1 + rate) - payment;
    close(balance, 0, 0.01);
  });
});

describe('installment', () => {
  const plan = { price: 1000000, downPayment: 200000, annualRatePct: 12, installments: 24 };

  it('flat rate: markup on the full financed amount', () => {
    // financed 800,000; markup 800,000 × 12% × 2 years = 192,000; (800,000 + 192,000) ÷ 24 = 41,333.33
    const result = run('installment', { ...plan, basis: 'flat' });
    assert.equal(value(result, 'Financed amount'), 800000);
    close(value(result, 'Monthly installment'), 41333.33, 0.005);
    assert.equal(value(result, 'Total of installments'), 992000);
    assert.equal(value(result, 'Total markup'), 192000);
    assert.equal(value(result, 'Total payable including down payment'), 1192000);
    assert.match(notes(result), /Basis used: flat rate/);
  });

  it('reducing balance: amortised on the outstanding amount', () => {
    // 800,000 at 1% a month over 24 months: annuity factor 21.24339 → 37,658.78; markup 103,810.66
    const result = run('installment', { ...plan, basis: 'reducing' });
    close(value(result, 'Monthly installment'), 37658.78, 0.01);
    close(value(result, 'Total markup'), 103810.66, 0.05);
    assert.match(notes(result), /Basis used: reducing balance/);
  });

  it('flat costs more than reducing balance at the same quoted rate', () => {
    const flat = value(run('installment', { ...plan, basis: 'flat' }), 'Total markup');
    const reducing = value(run('installment', { ...plan, basis: 'reducing' }), 'Total markup');
    assert.ok(flat > reducing);
  });

  it('0% plans are the same on both bases', () => {
    for (const basis of ['flat', 'reducing']) {
      const result = run('installment', { ...plan, annualRatePct: 0, basis });
      close(value(result, 'Monthly installment'), 33333.33, 0.005);
      assert.equal(value(result, 'Total markup'), 0);
      assert.equal(value(result, 'Total payable including down payment'), 1000000);
    }
  });

  it('treats a blank down payment as zero and validates the plan', () => {
    const result = run('installment', { price: 1000000, annualRatePct: 0, installments: 10 });
    assert.equal(value(result, 'Financed amount'), 1000000);
    assert.equal(value(result, 'Monthly installment'), 100000);
    throwsCalcError(() => run('installment', { ...plan, downPayment: 1000000 }), 'downPayment');
    throwsCalcError(() => run('installment', { ...plan, installments: 0 }), 'installments');
    throwsCalcError(() => run('installment', { ...plan, installments: 12.5 }), 'installments');
    throwsCalcError(() => run('installment', { price: 1000000, installments: 24 }), 'annualRatePct');
  });
});

describe('property-cost', () => {
  it('adds only the cost lines the user enters', () => {
    // 10,000,000: duty 3% = 300,000; taxes 2% = 200,000; commission 1% = 100,000; other 50,000 → 650,000
    const result = run('property-cost', {
      propertyPrice: 10000000,
      dutyPct: 3,
      taxesPct: 2,
      commissionPct: 1,
      otherCosts: 50000,
    });
    assert.equal(value(result, 'Transfer / stamp duty (3%)'), 300000);
    assert.equal(value(result, 'Taxes (2%)'), 200000);
    assert.equal(value(result, 'Agent commission (1%)'), 100000);
    assert.equal(value(result, 'Other fixed costs'), 50000);
    assert.equal(value(result, 'Total additional costs'), 650000);
    assert.equal(value(result, 'Total acquisition cost'), 10650000);
  });

  it('invents no duty or tax rate', () => {
    const result = run('property-cost', { propertyPrice: 10000000 });
    assert.deepEqual(
      result.rows.map((r) => r.label),
      ['Property price', 'Total additional costs', 'Total acquisition cost'],
    );
    assert.equal(value(result, 'Total acquisition cost'), 10000000);
    assert.match(notes(result), /none are assumed/);
    const defaults = defaultValues(calc('property-cost'));
    for (const id of ['dutyPct', 'taxesPct', 'commissionPct', 'otherCosts']) assert.equal(defaults[id], undefined);
    throwsCalcError(() => run('property-cost', {}), 'propertyPrice');
    throwsCalcError(() => run('property-cost', { propertyPrice: 10000000, taxesPct: 101 }), 'taxesPct');
  });
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

describe('defaults helpers', () => {
  it('pre-fill engineering assumptions but never prices', () => {
    const brick = calc('brick');
    const defaults = defaultValues(brick);
    assert.equal(defaults.brickLength, 9);
    assert.equal(defaults.mortarJoint, 0.375);
    assert.equal(defaults.wastePct, 5);
    assert.equal(defaults.thickness, '9');
    assert.equal(defaults.pricePer1000, undefined);
    assert.deepEqual(withDefaults(brick, { wallLength: 10 }), { ...defaults, wallLength: 10 });
  });

  it('every marla/kanal calculator offers the three conventions, defaulting to 272.25', () => {
    for (const slug of ['construction-cost', 'marla', 'kanal', 'square-feet', 'square-yard']) {
      const field = calc(slug).fields.find((f) => f.id === 'convention');
      assert.ok(field && field.kind === 'select', `${slug} has a convention select`);
      assert.deepEqual(
        field.options.map((o) => o.value),
        ['272.25', '225', '250'],
      );
      assert.equal(field.default, '272.25');
      assert.deepEqual(
        field.options.map((o) => o.label),
        [
          'Standard — 272.25 sq ft',
          '225 sq ft — used by many Lahore societies',
          '250 sq ft — used by some housing societies',
        ],
      );
    }
  });

  it('construction-cost offers the eight cities as lowercase slugs', () => {
    const city = calc('construction-cost').fields.find((f) => f.id === 'city');
    assert.ok(city && city.kind === 'select');
    assert.deepEqual(
      city.options.map((o) => [o.value, o.label]),
      [
        ['islamabad', 'Islamabad'],
        ['rawalpindi', 'Rawalpindi'],
        ['lahore', 'Lahore'],
        ['karachi', 'Karachi'],
        ['faisalabad', 'Faisalabad'],
        ['multan', 'Multan'],
        ['peshawar', 'Peshawar'],
        ['quetta', 'Quetta'],
      ],
    );
    for (const id of ['plotSize', 'plotUnit', 'quality', 'city']) {
      assert.ok(calc('construction-cost').fields.some((f) => f.id === id), `has a ${id} field`);
    }
  });
});
