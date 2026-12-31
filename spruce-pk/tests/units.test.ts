/** Unit-conversion, rounding and input-reader tests for lib/calculators/units.ts. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CalcError } from '../lib/calculators/types.ts';
import {
  CUFT_PER_CUM,
  DEFAULT_MARLA_CONVENTION,
  MARLA_CONVENTIONS,
  MARLAS_PER_KANAL,
  SQFT_PER_SQM,
  areaToSqFt,
  ceilCount,
  ceilToStep,
  choice,
  cuFtToCuM,
  cuMToCuFt,
  ftToLength,
  ftToM,
  inToFt,
  lengthToFt,
  mToFt,
  marlaSqFt,
  mmToFt,
  num,
  optNum,
  roundTo,
  sqFtToArea,
  sqFtToSqM,
  sqFtToSqYd,
  sqMToSqFt,
  sqYdToSqFt,
  volumeToCuFt,
} from '../lib/calculators/units.ts';
import { close, throwsCalcError } from './helpers.ts';

describe('length conversions', () => {
  it('converts between ft, in, m and mm', () => {
    assert.equal(lengthToFt(12, 'in'), 1);
    assert.equal(lengthToFt(304.8, 'mm'), 1);
    close(lengthToFt(1, 'm'), 3.28084, 1e-5);
    close(ftToM(10), 3.048, 1e-12);
    close(mToFt(3.048), 10, 1e-12);
    assert.equal(inToFt(6), 0.5);
    close(mmToFt(12), 0.0393701, 1e-7);
    close(ftToLength(1, 'mm'), 304.8, 1e-9);
    close(ftToLength(lengthToFt(7.25, 'm'), 'm'), 7.25, 1e-12);
  });
});

describe('area conversions', () => {
  it('converts sq ft, sq yd and sq m', () => {
    assert.equal(sqYdToSqFt(1), 9);
    assert.equal(sqFtToSqYd(1080), 120);
    close(SQFT_PER_SQM, 10.7639104, 1e-6);
    close(sqFtToSqM(1000), 92.90304, 1e-9);
    close(sqMToSqFt(100), 1076.39104, 1e-4);
  });

  it('never assumes one marla size: three conventions, 20 marla per kanal', () => {
    assert.deepEqual(
      MARLA_CONVENTIONS.map((c) => [c.value, c.sqFt]),
      [
        ['272.25', 272.25],
        ['225', 225],
        ['250', 250],
      ],
    );
    assert.equal(DEFAULT_MARLA_CONVENTION, '272.25');
    assert.equal(MARLAS_PER_KANAL, 20);
    assert.equal(marlaSqFt('272.25'), 272.25);
    assert.equal(marlaSqFt('225'), 225);
    assert.equal(marlaSqFt('250'), 250);
    throwsCalcError(() => marlaSqFt('300'), 'convention');
  });

  it('converts marla and kanal under each convention', () => {
    assert.equal(areaToSqFt(5, 'marla', 272.25), 1361.25);
    assert.equal(areaToSqFt(5, 'marla', 225), 1125);
    assert.equal(areaToSqFt(5, 'marla', 250), 1250);
    assert.equal(areaToSqFt(1, 'kanal', 272.25), 5445);
    assert.equal(areaToSqFt(1, 'kanal', 225), 4500);
    assert.equal(areaToSqFt(1, 'kanal', 250), 5000);
    assert.equal(sqFtToArea(5445, 'marla', 272.25), 20);
    assert.equal(sqFtToArea(4500, 'kanal', 225), 1);
    close(sqFtToArea(272.25, 'sqyd', 272.25), 30.25, 1e-12);
    close(sqFtToArea(areaToSqFt(7.5, 'sqm', 250), 'sqm', 250), 7.5, 1e-12);
  });
});

describe('volume conversions', () => {
  it('converts cu ft and cu m', () => {
    close(CUFT_PER_CUM, 35.3146667, 1e-6);
    close(cuFtToCuM(35.3146667), 1, 1e-8);
    close(cuMToCuFt(2), 70.6293334, 1e-6);
    assert.equal(volumeToCuFt(10, 'cuft'), 10);
    close(volumeToCuFt(1, 'cum'), 35.3146667, 1e-6);
  });
});

describe('rounding', () => {
  it('rounds to decimals', () => {
    assert.equal(roundTo(1.234567, 2), 1.23);
    assert.equal(roundTo(2.345, 2), 2.35);
    assert.equal(roundTo(1.005, 2), 1.01);
    assert.equal(roundTo(-2.5, 0), -3);
    assert.equal(roundTo(1234.5678, 0), 1235);
    assert.equal(roundTo(0, 2), 0);
  });

  it('rounds physical counts up, ignoring floating-point dust', () => {
    assert.equal(ceilCount(55), 55);
    assert.equal(ceilCount(55.00000000000001), 55);
    assert.equal(ceilCount((200 * 1.1) / 4), 55); // 220.00000000000003 / 4 in floating point
    assert.equal(ceilCount(55.001), 56);
    assert.equal(ceilCount(0.2), 1);
    assert.equal(ceilCount(0), 0);
  });

  it('rounds up to a step', () => {
    assert.equal(ceilToStep(2.1, 0.5), 2.5);
    assert.equal(ceilToStep(2.5, 0.5), 2.5);
    assert.equal(ceilToStep(3000, 50), 3000);
    assert.equal(ceilToStep(3001, 50), 3050);
  });
});

describe('num()', () => {
  it('reads numbers and numeric strings', () => {
    assert.equal(num({ a: 12.5 }, 'a'), 12.5);
    assert.equal(num({ a: ' 12.5 ' }, 'a'), 12.5);
    assert.equal(num({ a: '1,200,000' }, 'a'), 1200000);
    assert.equal(num({ a: 0 }, 'a'), 0);
  });

  it('throws CalcError with the field id for a missing required value', () => {
    for (const values of [{}, { a: undefined }, { a: '' }, { a: '   ' }]) {
      assert.throws(
        () => num(values, 'a', { label: 'Wall length' }),
        (error: unknown) =>
          error instanceof CalcError && error.field === 'a' && error.message === 'Wall length is required.',
      );
    }
  });

  it('returns undefined for a blank optional value', () => {
    assert.equal(num({}, 'a', { required: false }), undefined);
    assert.equal(optNum({ a: '' }, 'a'), undefined);
    assert.equal(optNum({ a: 3 }, 'a'), 3);
  });

  it('rejects non-finite and non-numeric values', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 'abc', '12ft']) {
      throwsCalcError(() => num({ a: bad }, 'a'), 'a');
      throwsCalcError(() => optNum({ a: bad }, 'a'), 'a');
    }
  });

  it('rejects negatives by default', () => {
    assert.throws(() => num({ a: -1 }, 'a', { label: 'Height' }), /Height cannot be negative/);
    throwsCalcError(() => optNum({ a: -0.01 }, 'a'), 'a');
  });

  it('enforces min and max (boundaries are inclusive)', () => {
    assert.equal(num({ a: 1 }, 'a', { min: 1, max: 4 }), 1);
    assert.equal(num({ a: 4 }, 'a', { min: 1, max: 4 }), 4);
    throwsCalcError(() => num({ a: 0.99 }, 'a', { min: 1, max: 4 }), 'a');
    throwsCalcError(() => num({ a: 4.01 }, 'a', { min: 1, max: 4 }), 'a');
    assert.throws(() => num({ a: 0 }, 'a', { label: 'Length', min: 0.01 }), /Length must be greater than 0/);
    assert.throws(() => num({ a: 0 }, 'a', { label: 'Floors', min: 1 }), /Floors must be at least 1/);
    assert.throws(() => num({ a: 5 }, 'a', { label: 'Floors', max: 4 }), /Floors must be at most 4/);
  });

  it('caps every input so results cannot overflow', () => {
    throwsCalcError(() => num({ a: 1e13 }, 'a'), 'a');
    throwsCalcError(() => num({ a: Number.MAX_VALUE }, 'a', { max: Number.MAX_VALUE }), 'a');
  });

  it('can require whole numbers', () => {
    assert.equal(num({ a: 3 }, 'a', { integer: true }), 3);
    throwsCalcError(() => num({ a: 2.5 }, 'a', { integer: true }), 'a');
  });
});

describe('choice()', () => {
  it('returns the value, falls back when blank and rejects unknown options', () => {
    assert.equal(choice({ u: 'm' }, 'u', ['ft', 'm'], 'ft'), 'm');
    assert.equal(choice({}, 'u', ['ft', 'm'], 'ft'), 'ft');
    assert.equal(choice({ u: '' }, 'u', ['ft', 'm'], 'ft'), 'ft');
    assert.equal(choice({ u: 225 }, 'u', ['225', '250'], '250'), '225');
    throwsCalcError(() => choice({ u: 'yd' }, 'u', ['ft', 'm'], 'ft'), 'u');
  });
});
