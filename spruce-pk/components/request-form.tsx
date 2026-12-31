'use client';
import { useEffect, useId, useState } from 'react';
import { ClipboardCopy, Mail, TriangleAlert } from 'lucide-react';
import type { City } from '@/lib/cities';

export type FormKind = 'quote' | 'listing' | 'contact' | 'partner';

type FieldDef =
  | { id: string; label: string; type: 'text' | 'email' | 'tel'; required?: boolean; hint?: string; full?: boolean; autoComplete?: string }
  | { id: string; label: string; type: 'textarea'; required?: boolean; hint?: string }
  | { id: string; label: string; type: 'select'; options: string[]; required?: boolean }
  | { id: string; label: string; type: 'city' };

const CONTACT: FieldDef[] = [
  { id: 'name', label: 'Your name', type: 'text', required: true, autoComplete: 'name' },
  { id: 'phone', label: 'Phone / WhatsApp', type: 'tel', hint: 'Phone or email is required.', autoComplete: 'tel' },
  { id: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
];

const LISTING_TYPES: Record<string, string> = {
  property: 'Property', company: 'Company / business', product: 'Product', service: 'Service',
  classified: 'Classified ad', job: 'Job', deal: 'Deal / offer',
};

const FORMS: Record<FormKind, { subject: string; submit: string; fields: FieldDef[] }> = {
  quote: {
    subject: 'Quote request',
    submit: 'Prepare quote request',
    fields: [
      { id: 'service', label: 'What do you need?', type: 'select', required: true, options: ['House construction', 'Grey structure', 'Renovation', 'Architecture & design', 'Interior design', 'Solar system', 'Electrical work', 'Plumbing', 'Painting', 'Building materials supply', 'Something else'] },
      { id: 'city', label: 'City', type: 'city' },
      { id: 'scope', label: 'Size or scope', type: 'text', hint: 'e.g. 10 marla double storey, 5 kW solar, 3 rooms.' },
      { id: 'timeline', label: 'When do you want to start?', type: 'select', options: ['Not decided', 'Within 1 month', '1–3 months', '3–6 months', 'Later than 6 months'] },
      { id: 'details', label: 'Project details', type: 'textarea', required: true, hint: 'Location, drawings available, finish level and anything providers should know.' },
      ...CONTACT,
    ],
  },
  listing: {
    subject: 'Listing submission',
    submit: 'Prepare listing',
    fields: [
      { id: 'type', label: 'Listing type', type: 'select', required: true, options: Object.values(LISTING_TYPES) },
      { id: 'city', label: 'City', type: 'city' },
      { id: 'title', label: 'Title', type: 'text', required: true, full: true, hint: 'e.g. 10 marla house for sale, or your business name.' },
      { id: 'details', label: 'Description', type: 'textarea', required: true, hint: 'Size, specification, condition, price expectation and anything a buyer should know.' },
      ...CONTACT,
    ],
  },
  contact: {
    subject: 'Website enquiry',
    submit: 'Prepare message',
    fields: [
      { id: 'topic', label: 'Topic', type: 'select', required: true, options: ['General question', 'Report a problem', 'Report a listing', 'Suggest a category or guide', 'Rates and data', 'Press'] },
      { id: 'details', label: 'Message', type: 'textarea', required: true },
      ...CONTACT,
    ],
  },
  partner: {
    subject: 'Partnership enquiry',
    submit: 'Prepare enquiry',
    fields: [
      { id: 'organisation', label: 'Organisation', type: 'text', required: true },
      { id: 'type', label: 'Partnership type', type: 'select', required: true, options: ['Supplier or manufacturer', 'Builder or developer', 'Service provider', 'Rate data provider', 'Advertising', 'Other'] },
      { id: 'details', label: 'How would you like to work together?', type: 'textarea', required: true },
      ...CONTACT,
    ],
  },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,17}$/;

/**
 * Enquiry form for a build with no backend. It never pretends a request was delivered:
 * it either opens the visitor's own email app (when a contact address is configured) or
 * states that submissions are not connected and lets them copy the prepared text.
 */
export function RequestForm({ kind, cities, contactEmail }: { kind: FormKind; cities: City[]; contactEmail: string }) {
  const def = FORMS[kind];
  const uid = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [prepared, setPrepared] = useState<string | null>(null);
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);

  useEffect(() => {
    if (kind !== 'listing') return;
    const t = new URLSearchParams(window.location.search).get('type');
    if (t && LISTING_TYPES[t]) setValues((v) => ({ ...v, type: LISTING_TYPES[t] }));
  }, [kind]);

  const set = (id: string, value: string) => {
    setValues((v) => ({ ...v, [id]: value }));
    setPrepared(null);
    setCopied(null);
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const val = (id: string) => (values[id] ?? '').trim();
    for (const f of def.fields) {
      if ('required' in f && f.required && !val(f.id)) errs[f.id] = 'This field is required.';
    }
    if (val('email') && !EMAIL_RE.test(val('email'))) errs.email = 'Enter a valid email address.';
    if (val('phone') && !PHONE_RE.test(val('phone'))) errs.phone = 'Enter a valid phone number.';
    if (!val('phone') && !val('email')) errs.phone = 'Enter a phone number or an email address.';
    setErrors(errs);
    if (Object.keys(errs).length) {
      setPrepared(null);
      document.getElementById(`${uid}-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    const text = [
      `${def.subject} — Spruce.pk`,
      '',
      ...def.fields.filter((f) => val(f.id)).map((f) => `${f.label}: ${f.type === 'city' ? cities.find((c) => c.slug === val(f.id))?.name ?? val(f.id) : val(f.id)}`),
    ].join('\n');
    setPrepared(text);
    setCopied(null);
    if (contactEmail) {
      window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(def.subject)}&body=${encodeURIComponent(text)}`;
    }
  }

  async function copy() {
    if (!prepared) return;
    try {
      await navigator.clipboard.writeText(prepared);
      setCopied('ok');
    } catch {
      setCopied('fail');
    }
  }

  return (
    <form className="calc-panel form" onSubmit={submit} noValidate>
      <div className="form-grid">
        {def.fields.map((f) => {
          const id = `${uid}-${f.id}`;
          const err = errors[f.id];
          const common = {
            id,
            value: values[f.id] ?? '',
            'aria-invalid': err ? true : undefined,
            'aria-describedby': err ? `${id}-e` : 'hint' in f && f.hint ? `${id}-h` : undefined,
          } as const;
          const full = f.type === 'textarea' || ('full' in f && f.full);
          return (
            <div className={`field${full ? ' full' : ''}`} key={f.id}>
              <label htmlFor={id}>
                {f.label}
                {'required' in f && f.required ? <span aria-hidden="true"> *</span> : null}
              </label>
              {f.type === 'textarea' ? (
                <textarea {...common} maxLength={2000} required={f.required} onChange={(e) => set(f.id, e.target.value)} />
              ) : f.type === 'select' ? (
                <select {...common} required={f.required} onChange={(e) => set(f.id, e.target.value)}>
                  <option value="">Select…</option>
                  {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.type === 'city' ? (
                <select {...common} onChange={(e) => set(f.id, e.target.value)}>
                  <option value="">Select a city…</option>
                  {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              ) : (
                <input {...common} type={f.type} maxLength={160} required={f.required} autoComplete={f.autoComplete} onChange={(e) => set(f.id, e.target.value)} />
              )}
              {'hint' in f && f.hint && !err && <span className="hint" id={`${id}-h`}>{f.hint}</span>}
              {err && <span className="err" id={`${id}-e`}>{err}</span>}
            </div>
          );
        })}
      </div>
      <div className="calc-actions">
        <button type="submit" className="btn btn-primary">
          {contactEmail ? <Mail size={18} aria-hidden="true" /> : null} {contactEmail ? 'Open in my email app' : def.submit}
        </button>
      </div>
      <div className="status" role="status" aria-live="polite">
        {prepared && contactEmail && (
          <div className="notice">
            <Mail size={20} aria-hidden="true" />
            <div>
              <strong>Your email app should now be open.</strong> The request is only sent when you press send there. If nothing opened, copy the text below and email it to {contactEmail}.
              <div className="calc-actions"><button type="button" className="btn btn-outline" onClick={copy}><ClipboardCopy size={18} aria-hidden="true" /> Copy request text</button></div>
            </div>
          </div>
        )}
        {prepared && !contactEmail && (
          <div className="notice warn">
            <TriangleAlert size={20} aria-hidden="true" />
            <div>
              <strong>Not sent — online submissions are not connected yet.</strong> Nothing has left your device and nothing was stored. Your request is prepared below so you can copy it and send it yourself.
              <pre style={{ whiteSpace: 'pre-wrap', margin: '10px 0 0', font: 'inherit', fontSize: 13.5 }}>{prepared}</pre>
              <div className="calc-actions"><button type="button" className="btn btn-outline" onClick={copy}><ClipboardCopy size={18} aria-hidden="true" /> Copy request text</button></div>
            </div>
          </div>
        )}
        {copied === 'ok' && <p className="calc-meta">Copied to your clipboard.</p>}
        {copied === 'fail' && <p className="calc-meta">Copying is blocked in this browser. Select the text above and copy it manually.</p>}
      </div>
    </form>
  );
}
