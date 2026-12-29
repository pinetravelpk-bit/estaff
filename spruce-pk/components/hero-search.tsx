'use client';
import { useState } from 'react';
import { Building2, House, Search, ShoppingCart } from 'lucide-react';
import { Tools } from './icons';
import type { Dictionary } from '@/lib/i18n';

const TABS = [
  { id: 'property', Icon: House },
  { id: 'companies', Icon: Building2 },
  { id: 'shopping', Icon: ShoppingCart },
  { id: 'services', Icon: Tools },
] as const;
type TabId = (typeof TABS)[number]['id'];

/** Universal search with context tabs. Submits to /search?q=&type= (works without JS for the default tab). */
export function HeroSearch({ t }: { t: Dictionary['hero'] }) {
  const [tab, setTab] = useState<TabId>('property');
  return (
    <div className="hero-search">
      <div className="hero-tabs" role="tablist" aria-label={t.tablist}>
        {TABS.map(({ id, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`hero-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="hero-search-panel"
            className="hero-tab"
            onClick={() => setTab(id)}
          >
            <Icon width={22} height={22} size={22} aria-hidden="true" /> {t.tabs[id]}
          </button>
        ))}
      </div>
      <form className="hero-form" id="hero-search-panel" role="tabpanel" aria-labelledby={`hero-tab-${tab}`} action="/search">
        <Search size={20} aria-hidden="true" />
        <input type="hidden" name="type" value={tab} />
        <input type="search" name="q" placeholder={t.placeholders[tab]} aria-label={t.placeholders[tab]} autoComplete="off" />
        <button type="submit" className="btn btn-primary">{t.search}</button>
      </form>
    </div>
  );
}
