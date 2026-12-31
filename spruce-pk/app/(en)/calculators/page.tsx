import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHero, Notice } from '@/components/page-parts';
import { calculatorCategories, calculatorsByCategory, calculators } from '@/lib/calculators/index.ts';

export const metadata: Metadata = {
  title: 'Construction, finishing, energy and land calculators',
  description: 'Free browser-based calculators for construction cost, materials, paint, tiles, solar, electricity, marla conversion and home finance in Pakistan.',
  alternates: { canonical: '/calculators' },
};

export default function CalculatorsPage() {
  return (
    <>
      <PageHero
        crumbs={[{ label: 'Calculators' }]}
        title="Calculators"
        intro={`${calculators.length} practical tools to plan, estimate and decide. They run entirely in your browser and use only the numbers you enter.`}
      />
      <div className="container page">
        <Notice>
          <strong>Planning estimates, not quotations.</strong> No price is pre-filled: enter the rates you have been quoted, and confirm quantities with a qualified engineer, contractor or supplier before buying.
        </Notice>
        {calculatorCategories.map((cat) => (
          <section className="group-block" key={cat.slug} style={{ marginTop: 30 }}>
            <div className="section-head">
              <div>
                <h2>{cat.name}</h2>
                <p>{cat.blurb}</p>
              </div>
              <Link className="more-link" href={`/calculators/${cat.slug}`}>All {cat.name.toLowerCase()} tools <ArrowRight size={18} className="flip-rtl" aria-hidden="true" /></Link>
            </div>
            <div className="tiles">
              {calculatorsByCategory(cat.slug).map((c) => (
                <Link className="tile" key={c.slug} href={`/calculators/${c.category}/${c.slug}`}>
                  <span>{c.label}<small>{c.short}</small></span>
                  <ArrowRight size={18} className="flip-rtl" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
