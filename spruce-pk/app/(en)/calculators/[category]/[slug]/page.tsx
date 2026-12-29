import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalculatorForm } from '@/components/calculator';
import { SaveButton } from '@/components/save-button';
import { JsonLd, Notice, PageHero } from '@/components/page-parts';
import { calculatorCategories, calculators, calculatorsByCategory, getCalculator } from '@/lib/calculators/index.ts';
import { rateItems } from '@/lib/rates';
import { calculatorRates } from '@/lib/links';

export const dynamicParams = false;
export const generateStaticParams = () => calculators.map((c) => ({ category: c.category, slug: c.slug }));

type Props = { params: Promise<{ category: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, slug } = await params;
  const def = getCalculator(slug);
  if (!def || def.category !== category) return {};
  return { title: def.name, description: def.description, alternates: { canonical: `/calculators/${def.category}/${def.slug}` } };
}

export default async function CalculatorPage({ params }: Props) {
  const { category, slug } = await params;
  const def = getCalculator(slug);
  if (!def || def.category !== category) notFound();
  const cat = calculatorCategories.find((c) => c.slug === def.category)!;
  const href = `/calculators/${def.category}/${def.slug}`;
  const related = calculatorsByCategory(def.category).filter((c) => c.slug !== def.slug);
  const rates = (calculatorRates[def.slug] ?? []).map((s) => rateItems.find((r) => r.slug === s)!).filter(Boolean);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Calculators', href: '/calculators' }, { label: cat.name, href: `/calculators/${cat.slug}` }, { label: def.label }]}
        title={def.name}
        intro={def.description}
      >
        <SaveButton href={href} title={def.name} kind="Calculator" />
      </PageHero>
      <div className="container page">
        <CalculatorForm slug={def.slug} />

        <div className="layout-2" style={{ marginTop: 34 }}>
          <div className="prose">
            <h2>How this is calculated</h2>
            <ul>
              {def.assumptions.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <h2>Worked example</h2>
            <p>{def.example.summary}</p>
            <Notice warn>
              <strong>Check before you commit.</strong> {def.caveat}
            </Notice>
            {!!def.faq?.length && (
              <>
                <h2>Questions</h2>
                <div className="faq">
                  {def.faq.map((f) => (
                    <details key={f.q}>
                      <summary>{f.q}</summary>
                      <p>{f.a}</p>
                    </details>
                  ))}
                </div>
                <JsonLd
                  data={{
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    mainEntity: def.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
                  }}
                />
              </>
            )}
          </div>
          <aside>
            {!!rates.length && (
              <div className="side-card">
                <h3>Rates for this tool</h3>
                <ul>
                  {rates.map((r) => (
                    <li key={r.slug}><Link href={`/rates/pakistan/${r.slug}`}>{r.name} rates</Link></li>
                  ))}
                </ul>
              </div>
            )}
            <div className="side-card">
              <h3>More {cat.name.toLowerCase()} tools</h3>
              <ul>
                {related.map((c) => (
                  <li key={c.slug}><Link href={`/calculators/${c.category}/${c.slug}`}>{c.label}</Link></li>
                ))}
              </ul>
            </div>
            <div className="side-card">
              <h3>Need real prices?</h3>
              <p style={{ fontSize: 14.5, marginBottom: 12 }}>Ask suppliers and contractors for written quotations and enter their rates above.</p>
              <Link className="btn btn-primary btn-block" href="/quotes/new">Request a quote</Link>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
