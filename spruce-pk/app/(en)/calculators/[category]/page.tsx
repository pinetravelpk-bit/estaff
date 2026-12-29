import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { PageHero } from '@/components/page-parts';
import { calculatorCategories, calculatorsByCategory } from '@/lib/calculators/index.ts';

export const dynamicParams = false;
export const generateStaticParams = () => calculatorCategories.map((c) => ({ category: c.slug }));

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const cat = calculatorCategories.find((c) => c.slug === category);
  if (!cat) return {};
  return { title: `${cat.name} calculators`, description: cat.blurb, alternates: { canonical: `/calculators/${cat.slug}` } };
}

export default async function CalculatorCategoryPage({ params }: Props) {
  const { category } = await params;
  const cat = calculatorCategories.find((c) => c.slug === category);
  if (!cat) notFound();
  return (
    <>
      <PageHero crumbs={[{ label: 'Calculators', href: '/calculators' }, { label: cat.name }]} title={`${cat.name} calculators`} intro={cat.blurb} />
      <div className="container page">
        <div className="tiles">
          {calculatorsByCategory(cat.slug).map((c) => (
            <Link className="tile" key={c.slug} href={`/calculators/${c.category}/${c.slug}`}>
              <span>{c.name}<small>{c.short}</small></span>
              <ArrowRight size={18} className="flip-rtl" aria-hidden="true" />
            </Link>
          ))}
        </div>
        <h2>Other calculator groups</h2>
        <div className="chips">
          {calculatorCategories.filter((c) => c.slug !== cat.slug).map((c) => (
            <Link className="chip" key={c.slug} href={`/calculators/${c.slug}`}>{c.name}</Link>
          ))}
          <Link className="chip" href="/calculators">All calculators</Link>
        </div>
      </div>
    </>
  );
}
