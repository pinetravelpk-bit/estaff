import assert from 'node:assert/strict';
import { CalcError, getCalculator, withDefaults } from '../lib/calculators/index.ts';
import type { CalcResult, CalculatorDef, Values } from '../lib/calculators/index.ts';

export function calc(slug: string): CalculatorDef {
  const found = getCalculator(slug);
  assert.ok(found, `calculator "${slug}" exists`);
  return found;
}

/** Run a calculator with its field defaults overlaid by `values`. */
export function run(slug: string, values: Values = {}): CalcResult {
  const def = calc(slug);
  return def.compute(withDefaults(def, values));
}

/** Value of the row with this exact label. */
export function value(result: CalcResult, label: string): number {
  const found = result.rows.find((r) => r.label === label);
  assert.ok(found, `row "${label}" exists (have: ${result.rows.map((r) => r.label).join(' | ')})`);
  return found.value;
}

export function hasRow(result: CalcResult, label: string): boolean {
  return result.rows.some((r) => r.label === label);
}

export function close(actual: number, expected: number, tolerance = 0.01, message?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    message ?? `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

/** Asserts that fn throws a CalcError, optionally for a specific field id. */
export function throwsCalcError(fn: () => unknown, field?: string): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof CalcError, `expected CalcError, got ${String(error)}`);
    if (field !== undefined) assert.equal(error.field, field);
    return true;
  });
}

export function assertFinite(result: CalcResult, context: string): void {
  assert.ok(result.rows.length > 0, `${context}: has at least one row`);
  for (const row of result.rows) {
    assert.equal(typeof row.value, 'number', `${context}: "${row.label}" is a number`);
    assert.ok(Number.isFinite(row.value), `${context}: "${row.label}" is finite (got ${row.value})`);
    assert.ok(row.label.trim().length > 0, `${context}: row has a label`);
  }
}
