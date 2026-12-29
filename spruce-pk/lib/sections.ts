import type { SectionSlug } from './nav.ts';

export type SectionInfo = {
  /** Plural noun for the records this section lists, e.g. "properties". */
  noun: string;
  /** Primary call to action for contributors. */
  post: { label: string; href: string };
  /** What a published record in this section will show. */
  shows: string;
};

export const sectionInfo: Record<SectionSlug, SectionInfo> = {
  construction: { noun: 'construction listings', post: { label: 'List your construction business', href: '/post-listing?type=company' }, shows: 'the provider, service area, scope of work and how to request a quotation' },
  property: { noun: 'properties', post: { label: 'Post a property', href: '/post-listing?type=property' }, shows: 'location, size with unit, price or rent, photos and who is advertising it' },
  companies: { noun: 'companies', post: { label: 'List your business', href: '/post-listing?type=company' }, shows: 'the business name, industry, city, services and contact options' },
  shopping: { noun: 'products', post: { label: 'Sell a product', href: '/post-listing?type=product' }, shows: 'the product specification, seller, price, warranty and delivery terms' },
  compare: { noun: 'comparisons', post: { label: 'Suggest a product to compare', href: '/contact' }, shows: 'specifications side by side, seller prices and when each price was last checked' },
  reviews: { noun: 'reviews', post: { label: 'Tell us about your experience', href: '/contact' }, shows: 'a rating, the written review and whether the purchase or visit was verified' },
  deals: { noun: 'deals', post: { label: 'Submit an offer', href: '/post-listing?type=deal' }, shows: 'the offer, the seller, its terms and the date it ends' },
  b2b: { noun: 'trade listings', post: { label: 'List your trade business', href: '/post-listing?type=company' }, shows: 'the supplier, minimum order, lead time and how to send an enquiry' },
  services: { noun: 'service providers', post: { label: 'Offer a service', href: '/post-listing?type=service' }, shows: 'the provider, service area, experience and how to request a quotation' },
  classifieds: { noun: 'ads', post: { label: 'Post an ad', href: '/post-listing?type=classified' }, shows: 'the item, condition, asking price, city and seller contact' },
  jobs: { noun: 'jobs', post: { label: 'Post a job', href: '/post-listing?type=job' }, shows: 'the role, employer, location, requirements and closing date' },
  community: { noun: 'discussions', post: { label: 'Send us your question', href: '/contact' }, shows: 'the question or project, replies and who answered' },
  resources: { noun: 'guides', post: { label: 'Suggest a guide', href: '/contact' }, shows: 'the guide, its author and the date it was last reviewed' },
};

/** Menu entries that are actions or account tools rather than record listings. */
export const actionNodes: Record<string, { text: string; label: string; href: string }> = {
  'request-quote': { text: 'Describe your project once and ask providers for written quotations.', label: 'Request a quote', href: '/quotes/new' },
  'request-a-quote': { text: 'Describe what you need and ask providers for written quotations.', label: 'Request a quote', href: '/quotes/new' },
  'service-quotes': { text: 'Ask several providers for written quotations and compare them yourself.', label: 'Request a quote', href: '/quotes/new' },
  'post-property': { text: 'Advertise a house, plot, apartment or commercial unit.', label: 'Post a property', href: '/post-listing?type=property' },
  'post-requirement': { text: 'Tell agents and owners what you are looking for.', label: 'Post a requirement', href: '/post-listing?type=property' },
  'post-ad': { text: 'Sell materials, tools, furniture or equipment in your city.', label: 'Post an ad', href: '/post-listing?type=classified' },
  'post-a-job': { text: 'Advertise a vacancy at your company.', label: 'Post a job', href: '/post-listing?type=job' },
  'ask-a-question': { text: 'Send your construction, property or solar question to the team.', label: 'Send a question', href: '/contact' },
  'share-a-project': { text: 'Tell us about a build or renovation you would like to share.', label: 'Contact us', href: '/contact' },
  'help-centre': { text: 'Answers about using Spruce.pk, listings, safety and policies.', label: 'Open the help centre', href: '/help' },
  'budget-planner': { text: 'Plan a build budget with the calculators, using the rates you have been quoted.', label: 'Open calculators', href: '/calculators' },
  boq: { text: 'Estimate quantities for a bill of quantities with the material calculators.', label: 'Open material calculators', href: '/calculators/construction' },
  'boq-templates': { text: 'Estimate quantities for a bill of quantities with the material calculators.', label: 'Open material calculators', href: '/calculators/construction' },
  'net-metering': { text: 'Estimate system size and savings before you apply for net metering.', label: 'Open the solar calculators', href: '/calculators/energy' },
};

/** Project tools that need a signed-in account, which this build does not provide. */
export const accountNodes = new Set(['my-projects', 'material-tracking', 'labour-attendance', 'expenses', 'price-alerts', 'compare-properties']);
