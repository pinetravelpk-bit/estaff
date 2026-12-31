'use client';
import Link from 'next/link';
import { Bookmark, Trash2 } from 'lucide-react';
import { useSaved } from './saved';

export function SavedList() {
  const { items, remove, clear } = useSaved();
  if (!items.length) {
    return (
      <div className="empty">
        <Bookmark size={38} strokeWidth={1.6} aria-hidden="true" />
        <h3>Nothing saved yet</h3>
        <p>Use the Save button on a calculator, rate, city or category page and it will be listed here.</p>
        <div className="actions">
          <Link className="btn btn-primary" href="/calculators">Browse calculators</Link>
          <Link className="btn btn-outline" href="/rates">Market rates</Link>
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="saved-list">
        {items.map((s) => (
          <div className="result-item" key={s.href}>
            <Bookmark size={18} aria-hidden="true" />
            <span>
              <Link className="t" href={s.href}>{s.title}</Link>
              <span className="d" style={{ display: 'block' }}>{s.kind}</span>
            </span>
            <button type="button" className="btn btn-outline" style={{ minHeight: 38 }} onClick={() => remove(s.href)} aria-label={`Remove ${s.title}`}>
              <Trash2 size={16} aria-hidden="true" /> Remove
            </button>
          </div>
        ))}
      </div>
      <p style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-outline" onClick={clear}>Clear all saved pages</button>
      </p>
    </>
  );
}
