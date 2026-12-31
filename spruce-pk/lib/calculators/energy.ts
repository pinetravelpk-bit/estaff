/**
 * Energy calculators: solar sizing and savings, electricity bill, battery backup,
 * AC and generator sizing. All results are planning estimates, never guarantees.
 * Tariffs and system prices are always typed in by the user.
 */
import type { CalculatorDef, FieldOption } from './types.ts';
import {
  define,
  formatNumber,
  numberField,
  percentField,
  priceField,
  resultBuilder,
  selectField,
} from './shared.ts';
import { ceilCount, ceilToStep } from './units.ts';

/** Days per month used to convert monthly units to a daily figure (a typical billing cycle). */
const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = 365;
/** Approximate roof area taken up by one ~585 W panel including access gaps, sq ft. */
const ROOF_SQFT_PER_PANEL = 28;
const BTU_PER_TON = 12000;

/* ------------------------------------------------------------------ */
/* solar-size                                                          */
/* ------------------------------------------------------------------ */

const solarSize = define({
  slug: 'solar-size',
  category: 'energy',
  name: 'Solar system size calculator',
  label: 'Solar size',
  short: 'Estimate the solar system size, panel count and roof area for your monthly units.',
  description:
    'Turn the monthly units on your electricity bill into an estimated solar system size in kW, a panel count and the roof area the panels would need.',
  fields: [
    numberField('monthlyUnits', 'Monthly electricity use', {
      unit: 'kWh (units)',
      min: 1,
      max: 1e7,
      help: 'Average monthly units from your bills. Use a summer month to size for peak demand.',
    }),
    numberField('sunHours', 'Peak sun hours per day', { unit: 'hours', min: 1, max: 10, step: 0.1, default: 5 }),
    percentField('lossesPct', 'System losses', { max: 60, default: 20 }),
    numberField('panelWatt', 'Panel wattage', { unit: 'W', min: 50, max: 1000, default: 585 }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const dailyKwh = r.num('monthlyUnits') / DAYS_PER_MONTH;
    const yieldPerKw = r.num('sunHours') * (1 - r.num('lossesPct') / 100);
    const systemKw = dailyKwh / yieldPerKw;
    const panelWatt = r.num('panelWatt');
    const panels = ceilCount((systemKw * 1000) / panelWatt);

    out.add('Average daily use', dailyKwh, 'kWh / day');
    out.add('Estimated system size', systemKw, 'kW', { emphasis: true });
    out.count('Panels (rounded up)', panels, `panels of ${formatNumber(panelWatt)} W`, { emphasis: true });
    out.add('Installed capacity with those panels', (panels * panelWatt) / 1000, 'kWp');
    out.add('Approximate roof area', panels * ROOF_SQFT_PER_PANEL, 'sq ft');
    out.note('This is an estimate to start a conversation with installers — not a system design or a generation guarantee.');
    return out.done();
  },
  assumptions: [
    'Daily use = monthly units ÷ 30. System size (kW) = daily use ÷ (peak sun hours × (1 − losses)).',
    'Defaults: 5 peak sun hours per day (a typical annual average for much of Pakistan; it varies by city and season) and 20% losses for inverter, wiring, heat, dust and shading.',
    'Panels = system size ÷ panel wattage (default 585 W), rounded up.',
    'Roof area assumes about 28 sq ft per panel including spacing for access; tilt, row spacing and shading can increase it.',
    'Sized to offset all of the entered units over a year; it does not check sanctioned load, net-metering limits, inverter size or batteries.',
  ],
  caveat:
    'This is an estimate, not a guarantee of generation. A qualified solar installer must validate your loads, roof space, shading and structure before you buy a system.',
  dataBasis: 'local-formula',
  example: {
    values: { monthlyUnits: 600 },
    summary: (row) =>
      `A home using 600 units a month averages ${row('Average daily use')} kWh a day; at 5 sun hours and 20% losses that suggests about a ${row('Estimated system size')} kW system — ${row('Panels (rounded up)')} panels of 585 W on roughly ${row('Approximate roof area')} sq ft of roof.`,
  },
});

/* ------------------------------------------------------------------ */
/* solar-savings                                                       */
/* ------------------------------------------------------------------ */

const solarSavings = define({
  slug: 'solar-savings',
  category: 'energy',
  name: 'Solar savings calculator',
  label: 'Solar savings',
  short: 'Estimate solar generation and a savings scenario at your own tariff.',
  description:
    'Estimate how many units a solar system could generate and, with the tariff and export credit you enter, a savings and payback scenario.',
  fields: [
    numberField('systemKw', 'System size', { unit: 'kW', min: 0.1, max: 1e5 }),
    numberField('sunHours', 'Peak sun hours per day', { unit: 'hours', min: 1, max: 10, step: 0.1, default: 5 }),
    percentField('lossesPct', 'System losses', { max: 60, default: 20 }),
    percentField('selfConsumptionPct', 'Self-consumption', {
      default: 70,
      help: 'Share of solar units you use directly instead of exporting to the grid.',
    }),
    priceField('importTariff', 'Import tariff', 'PKR / kWh', 'What you pay per unit, from your own bill.'),
    priceField('exportCredit', 'Export credit', 'PKR / kWh', 'What you are credited per exported unit, if any.'),
    priceField('systemCost', 'System cost', 'PKR', 'Your quoted installed price, for a simple payback estimate.'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const dailyKwh = r.num('systemKw') * r.num('sunHours') * (1 - r.num('lossesPct') / 100);
    const monthlyKwh = dailyKwh * DAYS_PER_MONTH;
    const annualKwh = dailyKwh * DAYS_PER_YEAR;
    const selfShare = r.num('selfConsumptionPct') / 100;
    const importTariff = r.opt('importTariff');
    const exportCredit = r.opt('exportCredit');
    const systemCost = r.opt('systemCost');

    out.add('Estimated monthly generation', monthlyKwh, 'kWh', { emphasis: importTariff === undefined });
    out.add('Estimated annual generation', annualKwh, 'kWh');
    out.add('Used on site per month', monthlyKwh * selfShare, 'kWh');
    out.add('Exported per month', monthlyKwh * (1 - selfShare), 'kWh');

    if (importTariff === undefined) {
      out.note('Enter your import tariff per kWh to see a savings scenario.');
      if (systemCost !== undefined) out.note('A payback estimate needs your import tariff as well as the system cost.');
      return out.done();
    }

    const valuePerKwh = selfShare * importTariff + (1 - selfShare) * (exportCredit ?? 0);
    const annualSaving = annualKwh * valuePerKwh;
    out.pkr('Monthly saving (scenario)', monthlyKwh * valuePerKwh, { emphasis: true });
    out.pkr('Annual saving (scenario)', annualSaving);
    if (exportCredit === undefined) {
      out.note('No export credit entered, so exported units are valued at zero. Enter an export credit per kWh to include them.');
    }
    if (systemCost === undefined) {
      out.note('Enter the system cost to see a simple payback estimate.');
    } else if (annualSaving > 0) {
      out.add('Simple payback (scenario)', systemCost / annualSaving, 'years');
    } else {
      out.note('The saving is zero at these rates, so a payback period cannot be calculated.');
    }
    out.note('Scenario only: tariffs, export rules, usage and weather change, so actual savings are not guaranteed.');
    return out.done();
  },
  assumptions: [
    'Daily generation = system kW × peak sun hours × (1 − losses). Monthly = daily × 30; annual = daily × 365.',
    'Defaults: 5 peak sun hours, 20% losses and 70% self-consumption. Panel degradation (roughly 0.5% a year) is ignored.',
    'Saving = units used on site × your import tariff + exported units × your export credit. With no export credit entered, exports are valued at zero.',
    'Simple payback = system cost ÷ annual saving, with no financing cost, maintenance, inverter or battery replacement, inflation or tariff change.',
    'Fixed charges, taxes, slab effects and net-metering or net-billing settlement rules on your bill are not modelled.',
  ],
  caveat:
    'Tariffs and export (net-metering or net-billing) rules keep changing, so this is a scenario estimate and not a guarantee. Confirm current rules with your distribution company and a licensed installer.',
  dataBasis: 'user-rates',
  example: {
    values: { systemKw: 5 },
    summary: (row) =>
      `A 5 kW system at 5 sun hours and 20% losses generates about ${row('Estimated monthly generation')} kWh a month (${row('Estimated annual generation')} kWh a year), of which ${row('Used on site per month')} kWh a month is used on site at 70% self-consumption.`,
  },
});

/* ------------------------------------------------------------------ */
/* electricity-bill                                                    */
/* ------------------------------------------------------------------ */

const electricityBill = define({
  slug: 'electricity-bill',
  category: 'energy',
  name: 'Electricity bill calculator',
  label: 'Electricity bill',
  short: 'Illustrative electricity bill from your units and your own rate per unit.',
  description:
    'Multiply your units by the per-unit rate that applies to you, then add fixed charges and taxes to see an illustrative bill total.',
  fields: [
    numberField('units', 'Units consumed', { unit: 'kWh (units)', min: 0, max: 1e8 }),
    priceField(
      'tariff',
      'Rate per unit',
      'PKR / kWh',
      'The slab or average rate that applies to you, from your bill or your distribution company.',
    ),
    priceField('fixedCharges', 'Fixed charges', 'PKR', 'Meter rent, fixed or minimum charges, if any.'),
    percentField('taxesPct', 'Taxes and surcharges', {
      optional: true,
      max: 200,
      help: 'Combined percentage applied on top of the charges, from your own bill.',
    }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const units = r.num('units');
    const tariff = r.opt('tariff');
    const fixed = r.opt('fixedCharges');
    const taxesPct = r.opt('taxesPct');

    out.add('Units consumed', units, 'kWh', { emphasis: tariff === undefined });
    if (tariff === undefined) {
      out.note('Enter your rate per unit to see an illustrative bill.');
      return out.done();
    }
    const energy = units * tariff;
    const subtotal = energy + (fixed ?? 0);
    out.pkr('Energy charge', energy);
    if (fixed !== undefined) out.pkr('Fixed charges', fixed);
    let total = subtotal;
    if (taxesPct === undefined) {
      out.note('No tax percentage entered, so taxes and surcharges are not included.');
    } else {
      const taxes = (subtotal * taxesPct) / 100;
      out.pkr(`Taxes and surcharges (${formatNumber(taxesPct)}%)`, taxes);
      total += taxes;
    }
    out.pkr('Illustrative bill total', total, { emphasis: true });
    return out.done();
  },
  assumptions: [
    'Energy charge = units × the single rate per unit you enter. Slab-wise, peak/off-peak and protected-category billing is not modelled.',
    'Taxes and surcharges = (energy charge + fixed charges) × the percentage you enter. No tariff, charge or tax rate is supplied by Spruce.pk.',
    'Fuel price adjustments, quarterly adjustments, TV fee, arrears and late-payment surcharges are not included unless you add them to the fixed charges.',
  ],
  caveat:
    'This total is illustrative and your official bill may differ. Tariffs, slabs, adjustments and taxes are set by the regulator and your distribution company — check your actual bill.',
  dataBasis: 'user-rates',
  example: {
    values: { units: 300, tariff: 50, fixedCharges: 1000, taxesPct: 20 },
    summary: (row) =>
      `With illustrative round inputs (not actual tariffs) — 300 units at Rs. 50 per unit, Rs. 1,000 fixed charges and 20% taxes — the energy charge is ${row('Energy charge')} and the illustrative total is ${row('Illustrative bill total')}.`,
  },
});

/* ------------------------------------------------------------------ */
/* battery-backup                                                      */
/* ------------------------------------------------------------------ */

const batteryBackup = define({
  slug: 'battery-backup',
  category: 'energy',
  name: 'Battery backup calculator',
  label: 'Battery backup',
  short: 'Battery capacity in kWh and Ah for a load and the backup hours you need.',
  description:
    'Size a battery bank for a load and backup time, allowing for inverter efficiency and the usable depth of discharge of the battery.',
  fields: [
    numberField('loadW', 'Load to back up', { unit: 'W', min: 1, max: 1e7 }),
    numberField('backupHours', 'Backup time', { unit: 'hours', min: 0.1, max: 240, step: 0.5 }),
    selectField(
      'voltage',
      'Battery bank voltage',
      [
        { value: '12', label: '12 V' },
        { value: '24', label: '24 V' },
        { value: '48', label: '48 V' },
      ],
      '24',
    ),
    percentField('inverterEfficiencyPct', 'Inverter efficiency', { min: 50, default: 90 }),
    percentField('dodPct', 'Usable depth of discharge', {
      min: 10,
      default: 80,
      help: 'About 80% for lithium (LiFePO4); use about 50% for lead-acid or tubular batteries.',
    }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const loadWh = r.num('loadW') * r.num('backupHours');
    const voltage = Number(r.choice('voltage'));
    const batteryWh = loadWh / ((r.num('inverterEfficiencyPct') / 100) * (r.num('dodPct') / 100));

    out.add('Energy delivered to the load', loadWh, 'Wh');
    out.add('Required battery capacity', batteryWh, 'Wh');
    out.add('Required battery capacity in kWh', batteryWh / 1000, 'kWh', { emphasis: true });
    out.add(`Battery capacity at ${voltage} V`, batteryWh / voltage, 'Ah', { emphasis: true });
    out.note('Estimate only: battery age, temperature and high discharge rates reduce real backup time.');
    return out.done();
  },
  assumptions: [
    'Energy to the load = load (W) × backup hours. Required battery capacity = that energy ÷ (inverter efficiency × usable depth of discharge).',
    'Defaults: 90% inverter efficiency and 80% usable depth of discharge, typical of lithium (LiFePO4) batteries. For lead-acid or tubular batteries use about 50%.',
    'Amp-hours = required Wh ÷ battery bank voltage (12, 24 or 48 V).',
    'The load is assumed constant; motor starting surges, battery ageing, temperature and discharge-rate (Peukert) effects are not modelled.',
  ],
  caveat:
    'This is an estimate, not a guarantee of backup time. A qualified electrical professional must verify the load, battery bank, inverter, cable sizes and protection.',
  dataBasis: 'local-formula',
  example: {
    values: { loadW: 500, backupHours: 4, voltage: '24' },
    summary: (row) =>
      `Backing up a 500 W load for 4 hours takes ${row('Energy delivered to the load')} Wh at the load, which needs about ${row('Required battery capacity in kWh')} kWh of battery — ${row('Battery capacity at 24 V')} Ah at 24 V with 90% inverter efficiency and 80% depth of discharge.`,
  },
});

/* ------------------------------------------------------------------ */
/* ac-size                                                             */
/* ------------------------------------------------------------------ */

/** Base cooling load per cubic foot of room volume, BTU/h (≈ 90 BTU/h per sq ft at a 10 ft ceiling). */
const AC_BTU_PER_CUFT = 9;
const AC_BTU_PER_EXTRA_OCCUPANT = 600;
const AC_INCLUDED_OCCUPANTS = 2;

const SUN_FACTORS: Record<string, number> = { shaded: 0.9, normal: 1, sunny: 1.1 };
const INSULATION_FACTORS: Record<string, number> = { good: 0.9, average: 1, poor: 1.1 };
const TOP_FLOOR_FACTORS: Record<string, number> = { no: 1, yes: 1.1 };

const yesNo: FieldOption[] = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Yes — directly under the roof' },
];

const acSize = define({
  slug: 'ac-size',
  category: 'energy',
  name: 'AC size calculator',
  label: 'AC size',
  short: 'Estimate the AC tonnage for a room from its size, sun, insulation and occupants.',
  description:
    'Estimate the cooling load of a room in BTU per hour and tons from its dimensions, sun exposure, insulation, floor level and occupancy.',
  fields: [
    numberField('roomLength', 'Room length', { unit: 'ft', min: 1, max: 500 }),
    numberField('roomWidth', 'Room width', { unit: 'ft', min: 1, max: 500 }),
    numberField('roomHeight', 'Ceiling height', { unit: 'ft', min: 6, max: 40, default: 10 }),
    selectField(
      'sunExposure',
      'Sun exposure',
      [
        { value: 'shaded', label: 'Shaded' },
        { value: 'normal', label: 'Normal' },
        { value: 'sunny', label: 'Sunny (west or south facing, large windows)' },
      ],
      'normal',
    ),
    numberField('occupants', 'Usual number of occupants', { min: 0, max: 200, step: 1, default: 2 }),
    selectField(
      'insulation',
      'Insulation',
      [
        { value: 'good', label: 'Good' },
        { value: 'average', label: 'Average' },
        { value: 'poor', label: 'Poor' },
      ],
      'average',
    ),
    selectField('topFloor', 'Top floor room?', yesNo, 'no'),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const area = r.num('roomLength') * r.num('roomWidth');
    const volume = area * r.num('roomHeight');
    const occupants = r.int('occupants');
    const base = volume * AC_BTU_PER_CUFT;
    const adjusted =
      base *
      SUN_FACTORS[r.choice('sunExposure')] *
      INSULATION_FACTORS[r.choice('insulation')] *
      TOP_FLOOR_FACTORS[r.choice('topFloor')];
    const btu = adjusted + Math.max(0, occupants - AC_INCLUDED_OCCUPANTS) * AC_BTU_PER_EXTRA_OCCUPANT;
    const tons = btu / BTU_PER_TON;

    out.add('Room floor area', area, 'sq ft');
    out.add('Estimated cooling load', btu, 'BTU/h', { emphasis: true });
    out.add('Equivalent capacity', tons, 'tons');
    if (tons <= 1) {
      out.add('Recommended AC size', 1, 'ton', { emphasis: true });
      out.note('Recommended band: 1 ton.');
    } else if (tons <= 1.5) {
      out.add('Recommended AC size', 1.5, 'ton', { emphasis: true });
      out.note('Recommended band: 1.5 ton.');
    } else if (tons <= 2) {
      out.add('Recommended AC size', 2, 'ton', { emphasis: true });
      out.note('Recommended band: 2 ton.');
    } else {
      out.add('Recommended total capacity', ceilToStep(tons, 0.5), 'tons across multiple units', { emphasis: true });
      out.note('Recommended band: multiple units — the load is above 2 tons, so split it across two or more ACs or consider a larger system.');
    }
    out.note('Rule-of-thumb estimate only; it is not a heat-load calculation.');
    return out.done();
  },
  assumptions: [
    'Base load = room volume × 9 BTU/h per cu ft (about 90 BTU/h per sq ft at a 10 ft ceiling), a rule of thumb for hot-climate rooms.',
    'Adjustments: shaded −10%, sunny +10%; good insulation −10%, poor +10%; top-floor room +10%; plus 600 BTU/h for each occupant beyond two.',
    '12,000 BTU/h = 1 ton. Bands: up to 1 ton → 1 ton, up to 1.5 → 1.5 ton, up to 2 → 2 ton, above 2 tons → multiple units.',
    'Kitchens, large glazed areas, server or equipment heat, open doorways and inverter-AC behaviour are not modelled.',
  ],
  caveat:
    'This is a rule-of-thumb estimate. An HVAC professional should perform a proper heat-load calculation before you choose a unit.',
  dataBasis: 'local-formula',
  example: {
    values: { roomLength: 14, roomWidth: 12, roomHeight: 10 },
    summary: (row) =>
      `A 14 × 12 ft room with a 10 ft ceiling, normal sun and average insulation has an estimated load of ${row('Estimated cooling load')} BTU/h (${row('Equivalent capacity')} tons), which falls in the ${row('Recommended AC size')} ton band.`,
  },
});

/* ------------------------------------------------------------------ */
/* generator-size                                                      */
/* ------------------------------------------------------------------ */

/** Common generator ratings, kVA. */
const GENERATOR_KVA_SIZES = [
  1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500,
  625, 750, 1000,
];

const generatorSize = define({
  slug: 'generator-size',
  category: 'energy',
  name: 'Generator size calculator',
  label: 'Generator size',
  short: 'Estimate generator kW and kVA from your running load and motor starting surge.',
  description:
    'Add the running load and the starting surge of your largest motor, apply a safety margin and power factor, and get an estimated generator rating in kVA.',
  fields: [
    numberField('runningLoadW', 'Total running load', {
      unit: 'W',
      min: 1,
      max: 1e8,
      help: 'Everything that will run at the same time.',
    }),
    numberField('startingLoadW', 'Largest motor starting surge', {
      unit: 'W',
      min: 0,
      max: 1e8,
      optional: true,
      default: 0,
      help: 'Extra watts the largest motor (AC, pump, fridge) draws while starting, above its running watts. Enter 0 if none.',
    }),
    numberField('powerFactor', 'Power factor', { min: 0.5, max: 1, step: 0.05, default: 0.8 }),
    percentField('safetyMarginPct', 'Safety margin', { default: 20 }),
  ],
  compute: (r) => {
    const out = resultBuilder();
    const peakW = r.num('runningLoadW') + r.num('startingLoadW');
    const kw = (peakW * (1 + r.num('safetyMarginPct') / 100)) / 1000;
    const kva = kw / r.num('powerFactor');
    const index = GENERATOR_KVA_SIZES.findIndex((size) => size >= kva - 1e-9);

    out.add('Peak load (running + starting surge)', peakW / 1000, 'kW');
    out.add('Required capacity', kw, 'kW');
    out.add('Required rating', kva, 'kVA', { emphasis: true });
    if (index === -1) {
      out.add('Suggested rating — from', ceilToStep(kva, 50), 'kVA');
      out.add('Suggested rating — to', ceilToStep(kva * 1.25, 50), 'kVA');
    } else {
      out.add('Suggested rating — from', GENERATOR_KVA_SIZES[index], 'kVA');
      out.add(
        'Suggested rating — to',
        GENERATOR_KVA_SIZES[Math.min(index + 1, GENERATOR_KVA_SIZES.length - 1)],
        'kVA',
      );
    }
    out.note('Estimate only: the suggested range is the nearest common generator ratings at or above the requirement.');
    return out.done();
  },
  assumptions: [
    'Peak load = total running load + the extra starting surge of the largest motor (motors typically draw 2–3 times their running watts for a few seconds when starting).',
    'Required kW = peak load × (1 + safety margin, default 20%); kVA = kW ÷ power factor (default 0.8).',
    'The suggested range runs from the nearest common generator rating at or above the requirement to the next size up.',
    'Altitude and temperature derating, prime versus standby rating, harmonics and three-phase load balance are not modelled.',
  ],
  caveat:
    'This is an estimate, not a specification. A qualified electrician must confirm the starting surge, load list, changeover and installation before you buy a generator.',
  dataBasis: 'local-formula',
  example: {
    values: { runningLoadW: 3000, startingLoadW: 1500 },
    summary: (row) =>
      `A 3,000 W running load plus a 1,500 W motor starting surge, with a 20% margin, needs about ${row('Required capacity')} kW or ${row('Required rating')} kVA at 0.8 power factor — look at generators of roughly ${row('Suggested rating — from')}–${row('Suggested rating — to')} kVA.`,
  },
});

export const energyCalculators: CalculatorDef[] = [
  solarSize,
  solarSavings,
  electricityBill,
  batteryBackup,
  acSize,
  generatorSize,
];
