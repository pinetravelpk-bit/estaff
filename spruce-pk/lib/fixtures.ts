/**
 * ILLUSTRATIVE FIXTURES — design-preview content only.
 *
 * The approved homepage design shows example listings and products. They are reproduced
 * here so the layout can be reviewed, and are rendered only while `site.demoContent` is
 * on (NEXT_PUBLIC_DEMO_CONTENT, default on for previews). They are not real listings,
 * offers, sellers or prices. Replace with approved records before launch.
 */
export type PropertyFixture = {
  id: string;
  title: string;
  location: string;
  city: string;
  purpose: 'sale' | 'rent';
  type: string;
  image: string;
};

export const sampleProperties: PropertyFixture[] = [
  { id: 'sample-10-marla-house', title: 'Modern 10 Marla House', location: 'DHA Phase 2, Islamabad', city: 'islamabad', purpose: 'sale', type: 'houses', image: '/images/property/house.webp' },
  { id: 'sample-2-bed-apartment', title: '2 Bed Apartment', location: 'F-10, Islamabad', city: 'islamabad', purpose: 'rent', type: 'apartments', image: '/images/property/apartment.webp' },
  { id: 'sample-1-kanal-plot', title: 'Residential Plot (1 Kanal)', location: 'B-17, Islamabad', city: 'islamabad', purpose: 'sale', type: 'plots', image: '/images/property/plot.webp' },
];

export type ProductFixture = {
  id: string;
  title: string;
  /** Second title line, when the design breaks the name over two lines. */
  titleLine2?: string;
  spec: string;
  category: string;
  image: string;
};

export const sampleProducts: ProductFixture[] = [
  { id: 'sample-galaxy-a55', title: 'Samsung Galaxy A55 5G', spec: '8GB RAM | 256GB Storage', category: 'mobiles', image: '/images/shop/phone.webp' },
  { id: 'sample-growatt-5kw', title: 'Growatt 5KW', titleLine2: 'Solar Inverter', spec: 'Hybrid | Single Phase', category: 'solar', image: '/images/shop/inverter.webp' },
  { id: 'sample-accent-chair', title: 'Modern Accent Chair', spec: 'Premium Fabric | Wooden Legs', category: 'furniture', image: '/images/shop/chair.webp' },
];
