/**
 * Contract tests that run against EVERY calculator definition:
 * registry shape, metadata, examples, price rules and input validation.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CalcError,
  FORMULA_VERSION,
  calculatorCategories,
  calculators,
  calculatorsByCategory,
  defaultValues,
  getCalculator,
} from '../lib/calculators/index.ts';
import type { CalculatorDef, NumberField, Values } from '../lib/calculators/index.ts';
import { assertFinite, throwsCalcError } from './helpers.ts';

/** slug → menu label, in menu order, exactly as the UI links expect. */
const EXPECTED: Record<string, [slug: string, label: string][]> = {
  construction: [
    ['construction-cost', 'Construction cost'],
    ['grey-structure', 'Grey structure'],
    ['turnkey-cost', 'Turnkey cost'],
    ['concrete-volume', 'Concrete volume'],
    ['brick', 'Brick'],
    ['cement', 'Cement'],
    ['steel', 'Steel'],
    ['sand', 'Sand'],
    ['gravel', 'Gravel'],
    ['mortar', 'Mortar'],
    ['boundary-wall', 'Boundary wall'],
    ['labour', 'Labour'],
    ['material-wastage', 'Material wastage'],
  ],
  finishing: [
    ['paint', 'Paint'],
    ['tiles', 'Tiles'],
    ['flooring', 'Flooring'],
    ['plaster', 'Plaster'],
    ['wallpaper', 'Wallpaper'],
    ['false-ceiling', 'False ceiling'],
    ['kitchen-budget', 'Kitchen budget'],
    ['bathroom-renovation', 'Bathroom renovation'],
    ['renovation', 'Renovation'],
  ],
  energy: [
    ['solar-size', 'Solar size'],
    ['solar-savings', 'Solar savings'],
    ['electricity-bill', 'Electricity bill'],
    ['battery-backup', 'Battery backup'],
    ['ac-size', 'AC size'],
    ['generator-size', 'Generator size'],
  ],
  'land-finance': [
    ['marla', 'Marla'],
    ['kanal', 'Kanal'],
    ['square-feet', 'Square feet'],
    ['square-yard', 'Square yard'],
    ['home-loan', 'Home loan'],
    ['installment', 'Installment'],
    ['property-cost', 'Property cost'],
  ],
};

/** Calculators whose required, user-entered PKR amounts produce money rows even with every price blank. */
const HAS_REQUIRED_MONEY_INPUT = new Set(['turnkey-cost', 'property-cost', 'home-loan', 'installment']);

const numberFields = (def: CalculatorDef): NumberField[] =>
  def.fields.filter((f): f is NumberField => f.kind === 'number');

const without = (values: Values, ...ids: string[]): Values => {
  const copy: Values = { ...values };
  for (const id of ids) delete copy[id];
  return copy;
};

describe('registry', () => {
  it('exposes all 35 calculators in menu order with the agreed slugs and labels', () => {
    const expected = Object.values(EXPECTED).flat();
    assert.equal(calculators.length, 35);
    assert.deepEqual(
      calculators.map((c) => [c.slug, c.label]),
      expected,
    );
  });

  it('has unique slugs', () => {
    assert.equal(new Set(calculators.map((c) => c.slug)).size, calculators.length);
  });

  it('lists the four categories', () => {
    assert.deepEqual(
      calculatorCategories.map((c) => [c.slug, c.name]),
      [
        ['construction', 'Construction'],
        ['finishing', 'Finishing'],
        ['energy', 'Energy'],
        ['land-finance', 'Land & finance'],
      ],
    );
    for (const category of calculatorCategories) assert.ok(category.blurb.length > 10);
  });

  it('groups calculators by category', () => {
    for (const category of calculatorCategories) {
      assert.deepEqual(
        calculatorsByCategory(category.slug).map((c) => c.slug),
        EXPECTED[category.slug].map(([slug]) => slug),
      );
    }
  });

  it('looks calculators up by slug', () => {
    assert.equal(getCalculator('brick')?.slug, 'brick');
    assert.equal(getCalculator('does-not-exist'), undefined);
  });
});

for (const def of calculators) {
  describe(`calculator: ${def.slug}`, () => {
    it('has complete metadata', () => {
      for (const key of ['slug', 'name', 'label', 'short', 'description', 'caveat'] as const) {
        assert.ok(def[key].trim().length > 0, `${key} is non-empty`);
      }
      assert.ok(def.short.length <= 90, `short blurb is at most 90 characters (${def.short.length})`);
      assert.equal(def.formulaVersion, '2026.12-1');
      assert.equal(def.formulaVersion, FORMULA_VERSION);
      assert.ok(['local-formula', 'user-rates'].includes(def.dataBasis));
      assert.ok(def.assumptions.length >= 2, 'discloses assumptions');
      for (const assumption of def.assumptions) assert.ok(assumption.trim().length > 10);
      assert.match(def.caveat, /[.!]$/, 'caveat is a full sentence');
      assert.ok(def.caveat.length >= 60, 'caveat tells the user what to verify');
      assert.ok(def.fields.length > 0);
      for (const item of def.faq ?? []) {
        assert.ok(item.q.trim().length > 0 && item.a.trim().length > 0);
      }
    });

    it('has well-formed fields', () => {
      const ids = def.fields.map((f) => f.id);
      assert.equal(new Set(ids).size, ids.length, 'field ids are unique');
      for (const field of def.fields) {
        assert.ok(field.label.trim().length > 0);
        if (field.kind === 'select') {
          assert.ok(field.options.length >= 2);
          assert.ok(
            field.options.some((o) => o.value === field.default),
            `${field.id}: default is one of the options`,
          );
          assert.equal(new Set(field.options.map((o) => o.value)).size, field.options.length);
        } else {
          assert.ok(field.min !== undefined && field.min >= 0, `${field.id}: never accepts negatives`);
          assert.ok(field.max !== undefined, `${field.id}: has an upper bound`);
          if (field.default !== undefined) {
            assert.ok(field.default >= field.min && field.default <= field.max, `${field.id}: default in range`);
          }
        }
      }
    });

    it('never pre-fills a price, rate or tariff', () => {
      for (const field of numberFields(def)) {
        if (field.price) {
          assert.equal(field.optional, true, `${field.id}: price fields are optional`);
          assert.equal(field.default, undefined, `${field.id}: price fields have no default`);
        }
        if (field.unit?.includes('PKR')) {
          assert.equal(field.default, undefined, `${field.id}: PKR inputs have no default`);
        }
      }
      const defaults = defaultValues(def);
      for (const field of numberFields(def)) {
        if (field.price) assert.equal(defaults[field.id], undefined);
      }
    });

    it('declares user-rates when it takes prices', () => {
      if (numberFields(def).some((f) => f.price)) assert.equal(def.dataBasis, 'user-rates');
    });

    it('computes its worked example', () => {
      const result = def.compute(def.example.values);
      assertFinite(result, def.slug);
      assert.ok(def.example.summary.trim().length > 20);
      assert.doesNotMatch(def.example.summary, /NaN|undefined|Infinity/);
      assert.match(def.example.summary, /\d/, 'summary quotes computed numbers');
      assert.ok(
        result.rows.some((r) => r.emphasis),
        'has a headline row',
      );
      for (const row of result.rows) {
        if (row.format === 'integer') assert.ok(Number.isInteger(row.value), `${row.label} is a whole number`);
      }
      // compute() is pure: the same input gives the same output and the input is not mutated.
      const before = JSON.stringify(def.example.values);
      assert.deepEqual(def.compute(def.example.values), result);
      assert.equal(JSON.stringify(def.example.values), before);
    });

    it('accepts numeric strings exactly like numbers', () => {
      const asStrings: Values = {};
      for (const [id, raw] of Object.entries(def.example.values)) asStrings[id] = String(raw);
      assert.deepEqual(def.compute(asStrings), def.compute(def.example.values));
    });

    it('with every price blank: does not throw, shows no cost row, and explains what to enter', () => {
      const priceIds = numberFields(def)
        .filter((f) => f.price)
        .map((f) => f.id);
      if (priceIds.length === 0) return;
      const result = def.compute(without(def.example.values, ...priceIds));
      assertFinite(result, `${def.slug} (no prices)`);
      assert.ok((result.notes ?? []).length > 0, 'adds a note');
      assert.ok(
        (result.notes ?? []).some((note) => /enter/i.test(note)),
        'the note tells the user what to enter',
      );
      if (!HAS_REQUIRED_MONEY_INPUT.has(def.slug)) {
        assert.deepEqual(
          result.rows.filter((r) => r.format === 'pkr').map((r) => r.label),
          [],
          'no cost rows without a price',
        );
      }
    });

    it('treats blank strings and null as missing', () => {
      const priceIds = numberFields(def)
        .filter((f) => f.price)
        .map((f) => f.id);
      if (priceIds.length === 0) return;
      const blanks: Values = { ...def.example.values };
      for (const id of priceIds) blanks[id] = '   ';
      assert.deepEqual(def.compute(blanks), def.compute(without(def.example.values, ...priceIds)));
    });

    it('throws CalcError when a required number is missing', () => {
      for (const field of numberFields(def)) {
        if (field.optional) continue;
        throwsCalcError(() => def.compute(without(def.example.values, field.id)), field.id);
      }
    });

    it('rejects negative numbers in every number field', () => {
      for (const field of numberFields(def)) {
        throwsCalcError(() => def.compute({ ...def.example.values, [field.id]: -1 }), field.id);
      }
    });

    it('rejects NaN, Infinity and non-numeric text', () => {
      for (const field of numberFields(def)) {
        for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, 'abc']) {
          throwsCalcError(() => def.compute({ ...def.example.values, [field.id]: bad }), field.id);
        }
      }
    });

    it('rejects values above the field maximum', () => {
      for (const field of numberFields(def)) {
        if (field.max === undefined) continue;
        const tooBig = field.max * 10 + 1;
        throwsCalcError(() => def.compute({ ...def.example.values, [field.id]: tooBig }), field.id);
      }
    });

    it('rejects unknown select options', () => {
      for (const field of def.fields) {
        if (field.kind !== 'select') continue;
        throwsCalcError(() => def.compute({ ...def.example.values, [field.id]: '__nope__' }), field.id);
      }
    });

    it('falls back to the default when a select is blank', () => {
      const selects = def.fields.filter((f) => f.kind === 'select');
      if (selects.length === 0) return;
      const explicit: Values = { ...def.example.values };
      for (const field of selects) explicit[field.id] = field.default;
      assert.deepEqual(def.compute(without(explicit, ...selects.map((f) => f.id))), def.compute(explicit));
    });

    it('never returns NaN or Infinity at the boundaries of each field', () => {
      // Each number field at its minimum and maximum in turn, then all at once.
      const attempts: Values[] = [];
      for (const field of numberFields(def)) {
        if (field.min !== undefined) attempts.push({ ...def.example.values, [field.id]: field.min });
        if (field.max !== undefined) attempts.push({ ...def.example.values, [field.id]: field.max });
      }
      const allMin: Values = { ...def.example.values };
      const allMax: Values = { ...def.example.values };
      for (const field of numberFields(def)) {
        if (field.min !== undefined) allMin[field.id] = field.min;
        if (field.max !== undefined) allMax[field.id] = field.max;
      }
      attempts.push(allMin, allMax);

      for (const values of attempts) {
        try {
          assertFinite(def.compute(values), def.slug);
        } catch (error) {
          // A CalcError is an acceptable answer (e.g. openings larger than the wall); anything else is a bug.
          if (!(error instanceof CalcError)) throw error;
        }
      }
    });

    it('with field defaults only: computes or raises CalcError, never another error', () => {
      try {
        assertFinite(def.compute(defaultValues(def)), def.slug);
      } catch (error) {
        assert.ok(error instanceof CalcError, `expected CalcError, got ${String(error)}`);
        assert.ok(error.message.length > 0);
      }
    });
  });
}
