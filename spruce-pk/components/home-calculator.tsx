'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Calculator, ChevronDown, HardHat, Layers, MapPin } from 'lucide-react';
import type { Dictionary } from '@/lib/i18n';
import type { City } from '@/lib/cities';

const PLOTS = [
  { value: '3-marla', label: '3 Marla', size: 3, unit: 'marla' },
  { value: '5-marla', label: '5 Marla', size: 5, unit: 'marla' },
  { value: '7-marla', label: '7 Marla', size: 7, unit: 'marla' },
  { value: '10-marla', label: '10 Marla', size: 10, unit: 'marla' },
  { value: '1-kanal', label: '1 Kanal', size: 1, unit: 'kanal' },
  { value: '2-kanal', label: '2 Kanal', size: 2, unit: 'kanal' },
];

/**
 * Homepage entry to the construction cost calculator. It collects the three choices in the
 * design and opens the full browser calculator with them pre-filled; the estimate itself is
 * produced there from the visitor's own per-square-foot rate (no rate is invented here).
 */
export function HomeCalculator({ t, cities }: { t: Dictionary['dream']; cities: City[] }) {
  const router = useRouter();
  const [plot, setPlot] = useState('');
  const [quality, setQuality] = useState('');
  const [city, setCity] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    const p = PLOTS.find((x) => x.value === plot);
    if (p) {
      params.set('plotSize', String(p.size));
      params.set('plotUnit', p.unit);
    }
    if (quality) params.set('quality', quality);
    if (city) params.set('city', city);
    const qs = params.toString();
    router.push(`/calculators/construction/construction-cost${qs ? `?${qs}` : ''}`);
  }

  return (
    <form className="calc-card" onSubmit={submit}>
      <div className="calc-card-head">
        <Calculator size={58} strokeWidth={1.6} aria-hidden="true" />
        <div>
          <h3>{t.calcTitle1}<br />{t.calcTitle2}</h3>
          <p>{t.calcSub}</p>
        </div>
      </div>
      <label className="select-row">
        <Layers className="lead" size={26} aria-hidden="true" />
        <select value={plot} onChange={(e) => setPlot(e.target.value)} aria-label={t.plot}>
          <option value="">{t.plot}</option>
          {PLOTS.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
        <ChevronDown className="chev" size={22} aria-hidden="true" />
      </label>
      <label className="select-row">
        <HardHat className="lead" size={26} aria-hidden="true" />
        <select value={quality} onChange={(e) => setQuality(e.target.value)} aria-label={t.quality}>
          <option value="">{t.quality}</option>
          <option value="standard">{t.qualities.standard}</option>
          <option value="premium">{t.qualities.premium}</option>
          <option value="luxury">{t.qualities.luxury}</option>
        </select>
        <ChevronDown className="chev" size={22} aria-hidden="true" />
      </label>
      <label className="select-row">
        <MapPin className="lead" size={26} aria-hidden="true" />
        <select value={city} onChange={(e) => setCity(e.target.value)} aria-label={t.city}>
          <option value="">{t.city}</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <ChevronDown className="chev" size={22} aria-hidden="true" />
      </label>
      <button type="submit" className="btn btn-dark btn-block">
        <Calculator size={24} aria-hidden="true" /> {t.calculate} <ArrowRight size={20} className="flip-rtl" aria-hidden="true" />
      </button>
    </form>
  );
}
