'use client';
import { useEffect, useId, useMemo, useState } from 'react';
import { Check, ClipboardCopy, FlaskConical, Printer, RotateCcw } from 'lucide-react';
import {
  CalcError, defaultValues, getCalculator,
  type CalcResult, type Field, type ResultRow, type Values,
} from '@/lib/calculators/index.ts';

type FormState = Record<string, string>;

const toForm = (values: Values): FormState =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]));

function formatValue(row: ResultRow): string {
  if (row.format === 'pkr') return `Rs. ${Math.round(row.value).toLocaleString('en-PK')}`;
  if (row.format === 'integer') return Math.round(row.value).toLocaleString('en-PK');
  return row.value.toLocaleString('en-PK', { maximumFractionDigits: 2 });
}

/** Keeps only values that are valid for the field, so a hand-edited link cannot break the form. */
function fromQuery(fields: Field[], params: URLSearchParams): FormState {
  const out: FormState = {};
  for (const f of fields) {
    const raw = params.get(f.id);
    if (raw === null || raw === '') continue;
    if (f.kind === 'select') {
      if (f.options.some((o) => o.value === raw)) out[f.id] = raw;
    } else if (/^\d{1,12}(\.\d{1,6})?$/.test(raw)) {
      out[f.id] = raw;
    }
  }
  return out;
}

/**
 * Generic calculator form. Everything runs in the browser from the visitor's own inputs:
 * nothing is sent to a server, and no price is ever pre-filled.
 */
export function CalculatorForm({ slug }: { slug: string }) {
  const def = getCalculator(slug)!;
  const uid = useId();
  const initial = useMemo(() => toForm(defaultValues(def)), [def]);
  const [form, setForm] = useState<FormState>(initial);
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);

  // Pre-fill from the link (e.g. the homepage estimator) once, after hydration.
  useEffect(() => {
    const picked = fromQuery(def.fields, new URLSearchParams(window.location.search));
    if (Object.keys(picked).length) setForm((f) => ({ ...f, ...picked }));
  }, [def]);

  const outcome = useMemo<{ result?: CalcResult; error?: string; field?: string }>(() => {
    try {
      return { result: def.compute(form) };
    } catch (e) {
      if (e instanceof CalcError) return { error: e.message, field: e.field };
      return { error: 'These inputs could not be calculated. Please check the values and try again.' };
    }
  }, [def, form]);

  const set = (id: string, value: string) => {
    setCopied(null);
    setForm((f) => ({ ...f, [id]: value }));
  };

  async function copy() {
    if (!outcome.result) return;
    const lines = [
      def.name,
      ...def.fields.filter((f) => form[f.id]).map((f) => {
        const v = f.kind === 'select' ? f.options.find((o) => o.value === form[f.id])?.label ?? form[f.id] : form[f.id];
        return `${f.label}: ${v}${f.kind === 'number' && f.unit ? ` ${f.unit}` : ''}`;
      }),
      '',
      ...outcome.result.rows.map((r) => `${r.label}: ${formatValue(r)}${r.unit ? ` ${r.unit}` : ''}`),
      '',
      `Planning estimate only. Formula version ${def.formulaVersion}. ${window.location.origin}${window.location.pathname}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied('ok');
    } catch {
      setCopied('fail');
    }
  }

  return (
    <div className="calc">
      <form className="calc-panel" onSubmit={(e) => e.preventDefault()} noValidate aria-label={`${def.name} inputs`}>
        <h2>Your inputs</h2>
        <div className="form-grid">
          {def.fields.map((f) => {
            const id = `${uid}-${f.id}`;
            const invalid = outcome.field === f.id;
            return (
              <div className="field" key={f.id}>
                <label htmlFor={id}>
                  {f.label}
                  {f.kind === 'number' && (f.optional || f.price) ? <span className="hint"> (optional)</span> : null}
                </label>
                {f.kind === 'select' ? (
                  <select id={id} value={form[f.id] ?? f.default} onChange={(e) => set(f.id, e.target.value)} aria-describedby={f.help ? `${id}-h` : undefined}>
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                ) : (
                  <div className={f.unit ? 'input-unit' : undefined}>
                    <input
                      id={id}
                      type="number"
                      inputMode="decimal"
                      min={f.min}
                      max={f.max}
                      step={f.step ?? 'any'}
                      value={form[f.id] ?? ''}
                      placeholder={f.price ? 'Enter your quoted rate' : undefined}
                      onChange={(e) => set(f.id, e.target.value)}
                      aria-invalid={invalid || undefined}
                      aria-describedby={[f.help ? `${id}-h` : '', invalid ? `${id}-e` : ''].filter(Boolean).join(' ') || undefined}
                    />
                    {f.unit && <span>{f.unit}</span>}
                  </div>
                )}
                {f.help && <span className="hint" id={`${id}-h`}>{f.help}</span>}
                {invalid && <span className="err" id={`${id}-e`}>{outcome.error}</span>}
              </div>
            );
          })}
        </div>
        <div className="calc-actions no-print">
          <button type="button" className="btn btn-outline" onClick={() => { setCopied(null); setForm(toForm(def.example.values)); }}>
            <FlaskConical size={18} aria-hidden="true" /> Load worked example
          </button>
          <button type="button" className="btn btn-outline" onClick={() => { setCopied(null); setForm(initial); }}>
            <RotateCcw size={18} aria-hidden="true" /> Reset
          </button>
        </div>
        <p className="calc-meta">The worked example uses round, illustrative figures — they are not market rates.</p>
      </form>

      <section className="calc-panel calc-result" aria-live="polite" aria-label="Result">
        <h2>Result</h2>
        {outcome.result ? (
          <>
            <div className="result-rows">
              {outcome.result.rows.map((r) => (
                <div className={`result-row${r.emphasis ? ' em' : ''}`} key={r.label}>
                  <span>
                    {r.label}
                    {r.note && <span className="rn">{r.note}</span>}
                  </span>
                  <span className="v">
                    {formatValue(r)}
                    {r.unit && <small> {r.unit}</small>}
                  </span>
                </div>
              ))}
            </div>
            {!!outcome.result.notes?.length && (
              <ul className="result-notes">
                {outcome.result.notes.map((n) => (
                  <li key={n}><Check size={16} aria-hidden="true" /> <span>{n}</span></li>
                ))}
              </ul>
            )}
            <div className="calc-actions no-print">
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={18} aria-hidden="true" /> Print / save PDF
              </button>
              <button type="button" className="btn btn-outline" onClick={copy}>
                <ClipboardCopy size={18} aria-hidden="true" /> Copy result
              </button>
            </div>
            {copied === 'ok' && <p className="calc-meta" role="status">Result copied to your clipboard.</p>}
            {copied === 'fail' && <p className="calc-meta" role="status">Copying is blocked in this browser. Use Print / save PDF instead.</p>}
          </>
        ) : (
          <p role="status">{outcome.error}</p>
        )}
        <p className="calc-meta">
          Planning estimate only — calculated in your browser, nothing is sent or stored.
          {def.dataBasis === 'user-rates' ? ' Costs use only the rates you enter.' : ''} Formula version {def.formulaVersion}.
        </p>
      </section>
    </div>
  );
}
