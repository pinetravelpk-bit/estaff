/**
 * Interface copy for the site chrome and homepage, in English and Urdu.
 * English strings match the approved design. Urdu strings are a first translation and
 * must be reviewed by a native editor before launch (owner requirement: "reviewed translation").
 * Deep taxonomy labels (mega-menu items, calculators) are English-only for now.
 */
export type Locale = 'en' | 'ur';

const en = {
  dir: 'ltr' as 'ltr' | 'rtl',
  skip: 'Skip to main content',
  top: {
    country: 'Pakistan', city: 'City', rates: "Today's rates:", noRates: 'No rates published for this city yet', viewRates: 'View market rates',
    help: 'Help', language: 'Language',
  },
  header: {
    allPakistan: 'All Pakistan', searchPlaceholder: 'Search companies, properties, products, tools...', search: 'Search',
    login: 'Login', post: 'Post Free Listing', menu: 'All categories', close: 'Close menu', browseAll: 'Browse all',
    location: 'Search location',
  },
  nav: {
    construction: 'Construction', calculators: 'Calculators', 'market-rates': 'Rates', property: 'Property', companies: 'Companies',
    shopping: 'Shopping', compare: 'Compare', reviews: 'Reviews', deals: 'Deals', b2b: 'B2B', services: 'Services',
    classifieds: 'Classifieds', resources: 'Resources', jobs: 'Jobs', community: 'Community',
  } as Record<string, string>,
  bottom: { home: 'Home', search: 'Search', post: 'Post', saved: 'Saved', account: 'Account' },
  hero: {
    line1: 'Find everything.', line2: 'Build anything.',
    sub: "Pakistan's digital super marketplace for construction, property, products and businesses.",
    tabs: { property: 'Property', companies: 'Companies', shopping: 'Shopping', services: 'Services' },
    placeholders: {
      property: 'Search properties (e.g. house in Islamabad, plot in DHA...)',
      companies: 'Search companies (e.g. software house in Lahore, hotel in Naran...)',
      shopping: 'Search products (e.g. solar inverter, smartphone, sofa...)',
      services: 'Search services (e.g. electrician in Karachi, architect...)',
    },
    search: 'Search', tablist: 'What are you looking for?',
  },
  entry: [
    { title: 'Construction', sub: 'Build, renovate & more' },
    { title: 'Property', sub: 'Buy, rent & invest' },
    { title: 'Companies', sub: 'Find businesses & services' },
    { title: 'Shopping', sub: 'Construction & home products' },
    { title: 'Compare', sub: 'Products, prices & options' },
    { title: 'Services', sub: 'Hire trusted professionals' },
  ],
  rates: {
    title: "Today's market rates", sub: 'Latest indicative prices of key construction materials in Pakistan.', more: 'View market rates',
    cta: 'View city rates', sample: 'sample',
    items: [
      { title: 'Cement', spec: '(50 kg bag)' },
      { title: 'Steel', spec: '(Grade 60, per ton)' },
      { title: 'Solar Panels', spec: '(545W, per panel)' },
    ],
  },
  properties: {
    title: 'Discover properties', sub: 'Houses, apartments and plots across major cities of Pakistan.', more: 'View all properties',
    cta: 'View listing', sale: 'For Sale', rent: 'For Rent', sample: 'Sample listing',
    empty: 'No approved property listings are published yet.',
  },
  industries: {
    title: 'Explore companies by industry', sub: 'Discover verified businesses and service providers across Pakistan.', more: 'All industries',
    items: [
      { title: 'Technology', sub: 'Software, web & IT services' },
      { title: 'Travel & Hospitality', sub: 'Tours, hotels & travel services' },
      { title: 'Healthcare', sub: 'Hospitals, clinics & diagnostics' },
      { title: 'Construction', sub: 'Builders, contractors & consultants' },
    ],
  },
  shop: {
    title: 'Shop & compare', sub: 'Buy top products, compare prices and get the best deals from trusted sellers.', more: 'View all products',
    cta: 'Compare', empty: 'No approved products are published yet.',
  },
  dream: {
    title: 'Build your dream home', sub: 'Turn your ideas into a real plan, estimate costs, and get started with confidence.',
    plans: 'Explore home plans', inspiration: 'Design inspiration',
    calcTitle1: 'Construction', calcTitle2: 'cost calculator', calcSub: 'Get a quick estimate for your construction project in Pakistan.',
    plot: 'Plot size', quality: 'Construction quality', city: 'City', calculate: 'Calculate',
    qualities: { standard: 'Standard', premium: 'Premium', luxury: 'Luxury' },
  },
  tools: {
    title: 'Tools that make life easier', sub: 'Simple, practical calculators to plan, estimate and decide with confidence.', more: 'View all calculators',
    items: [
      { title: 'Solar savings', sub: 'Estimate your solar system benefits and savings' },
      { title: 'Material estimator', sub: 'Calculate major construction materials for your project' },
      { title: 'Area converter', sub: 'Convert between Marla, Kanal, Square Feet and more' },
      { title: 'Loan & installments', sub: 'Estimate financing options and monthly installments' },
    ],
  },
  pros: {
    title: 'Find trusted professionals', sub: 'Connect with verified experts for your construction, renovation and solar needs.',
    items: [
      { title: 'Architect', sub: 'Design, planning & approvals' },
      { title: 'Contractor', sub: 'Construction, execution & finishing' },
      { title: 'Solar installer', sub: 'Solar system design, supply & installation' },
    ],
  },
  compare: {
    title: 'Explore products & compare prices', sub: "Discover top products, compare options and choose what's right for your project.",
    cta: 'Compare',
    items: [
      { title: 'Smartphones', sub: 'Compare models & features' },
      { title: 'Inverter ACs', sub: 'Compare brands & specifications' },
      { title: 'Furniture', sub: 'Compare designs & options' },
    ],
    links: { reviews: 'Reviews', guides: 'Buying guides', deals: 'Deals' },
  },
  quote: {
    title: 'Request a quote', sub: 'Get multiple quotes from trusted professionals for your construction or home improvement project.', cta: 'Get quotes',
  },
  classifieds: {
    title: 'Buy and sell in your city', sub: 'A simple and trusted classifieds space for everyday needs across Pakistan.', more: 'Explore classifieds',
    items: ['Used Furniture', 'Tools', 'Building Materials'],
  },
  businesses: {
    title: 'Discover local businesses', sub: 'Find and connect with trusted companies and service providers across Pakistan.', more: 'Browse all companies',
    items: ['Travel & Hotels', 'Healthcare', 'Retail & Services'],
  },
  cities: {
    title: 'Explore Pakistan by city', sub: 'Find properties, businesses, products and services in your city.',
    names: { islamabad: 'Islamabad', lahore: 'Lahore', karachi: 'Karachi', peshawar: 'Peshawar', faisalabad: 'Faisalabad' } as Record<string, string>,
  },
  guides: {
    title: 'Guides, reviews & community', sub: 'Helpful guides, practical tips and a community to ask, learn and share.',
    items: [
      { title: 'Planning your first home', sub: 'A practical guide to plan, budget and get started on your home journey.' },
      { title: 'How to compare products', sub: 'Key things to check, compare and choose the right product for your needs.' },
      { title: 'Ask the community', sub: 'Have a question or need advice? Connect with other users in the Spruce.pk community.' },
    ],
  },
  grow: {
    title: 'Grow your business with Spruce.pk', sub: 'Get discovered by more customers, build your brand and find new opportunities across Pakistan.',
    list: 'List your business', post: 'Post a listing',
  },
  footer: {
    about: "Pakistan's digital marketplace for construction, property, products and businesses.",
    rights: 'All rights reserved.',
    demo: 'Preview build: listings, products and rates marked “sample” are illustrative, not live data.',
    cols: [
      { title: 'Marketplace', links: ['Property', 'Construction', 'Shopping', 'Companies', 'Services'] },
      { title: 'Tools & Rates', links: ['Market Rates', 'Compare Products', 'Cost Estimator', 'Quotations', 'Calculators'] },
      { title: 'Resources', links: ['Guides', 'Articles', 'Community', 'Help & Support', 'Safety & Trust'] },
      { title: 'Company', links: ['About Spruce.pk', 'Contact Us', 'Careers', 'Partner with Us', 'Terms & Privacy'] },
    ],
  },
};

export type Dictionary = typeof en;

const ur: Dictionary = {
  dir: 'rtl',
  skip: 'مرکزی مواد پر جائیں',
  top: {
    country: 'پاکستان', city: 'شہر', rates: 'آج کے نرخ:', noRates: 'اس شہر کے نرخ ابھی شائع نہیں ہوئے', viewRates: 'مارکیٹ ریٹس دیکھیں',
    help: 'مدد', language: 'زبان',
  },
  header: {
    allPakistan: 'پورا پاکستان', searchPlaceholder: 'کمپنیاں، جائیداد، مصنوعات اور ٹولز تلاش کریں...', search: 'تلاش',
    login: 'لاگ اِن', post: 'مفت اشتہار دیں', menu: 'تمام زمرے', close: 'مینو بند کریں', browseAll: 'سب دیکھیں',
    location: 'تلاش کا مقام',
  },
  nav: {
    construction: 'تعمیرات', calculators: 'کیلکولیٹرز', 'market-rates': 'نرخ', property: 'جائیداد', companies: 'کمپنیاں',
    shopping: 'خریداری', compare: 'موازنہ', reviews: 'جائزے', deals: 'ڈیلز', b2b: 'بی ٹو بی', services: 'خدمات',
    classifieds: 'اشتہارات', resources: 'وسائل', jobs: 'ملازمتیں', community: 'کمیونٹی',
  },
  bottom: { home: 'ہوم', search: 'تلاش', post: 'اشتہار', saved: 'محفوظ', account: 'اکاؤنٹ' },
  hero: {
    line1: 'سب کچھ تلاش کریں۔', line2: 'کچھ بھی تعمیر کریں۔',
    sub: 'تعمیرات، جائیداد، مصنوعات اور کاروبار کے لیے پاکستان کی ڈیجیٹل سپر مارکیٹ پلیس۔',
    tabs: { property: 'جائیداد', companies: 'کمپنیاں', shopping: 'خریداری', services: 'خدمات' },
    placeholders: {
      property: 'جائیداد تلاش کریں (مثلاً اسلام آباد میں گھر، ڈی ایچ اے میں پلاٹ...)',
      companies: 'کمپنیاں تلاش کریں (مثلاً لاہور میں سافٹ ویئر ہاؤس، ناران میں ہوٹل...)',
      shopping: 'مصنوعات تلاش کریں (مثلاً سولر انورٹر، اسمارٹ فون، صوفہ...)',
      services: 'خدمات تلاش کریں (مثلاً کراچی میں الیکٹریشن، آرکیٹیکٹ...)',
    },
    search: 'تلاش', tablist: 'آپ کیا تلاش کر رہے ہیں؟',
  },
  entry: [
    { title: 'تعمیرات', sub: 'تعمیر، مرمت اور مزید' },
    { title: 'جائیداد', sub: 'خریدیں، کرائے پر لیں، سرمایہ لگائیں' },
    { title: 'کمپنیاں', sub: 'کاروبار اور خدمات تلاش کریں' },
    { title: 'خریداری', sub: 'تعمیراتی اور گھریلو مصنوعات' },
    { title: 'موازنہ', sub: 'مصنوعات، قیمتیں اور انتخاب' },
    { title: 'خدمات', sub: 'قابلِ اعتماد ماہرین کی خدمات لیں' },
  ],
  rates: {
    title: 'آج کے مارکیٹ ریٹس', sub: 'پاکستان میں اہم تعمیراتی سامان کی تازہ اشاراتی قیمتیں۔', more: 'مارکیٹ ریٹس دیکھیں',
    cta: 'شہر کے نرخ دیکھیں', sample: 'نمونہ',
    items: [
      { title: 'سیمنٹ', spec: '(50 کلو بوری)' },
      { title: 'سریا', spec: '(گریڈ 60، فی ٹن)' },
      { title: 'سولر پینلز', spec: '(545 واٹ، فی پینل)' },
    ],
  },
  properties: {
    title: 'جائیدادیں دریافت کریں', sub: 'پاکستان کے بڑے شہروں میں گھر، اپارٹمنٹس اور پلاٹس۔', more: 'تمام جائیدادیں دیکھیں',
    cta: 'تفصیل دیکھیں', sale: 'برائے فروخت', rent: 'کرائے کے لیے', sample: 'نمونہ اشتہار',
    empty: 'ابھی کوئی منظور شدہ جائیداد شائع نہیں ہوئی۔',
  },
  industries: {
    title: 'صنعت کے لحاظ سے کمپنیاں دیکھیں', sub: 'پاکستان بھر میں تصدیق شدہ کاروبار اور خدمات فراہم کرنے والے دریافت کریں۔', more: 'تمام صنعتیں',
    items: [
      { title: 'ٹیکنالوجی', sub: 'سافٹ ویئر، ویب اور آئی ٹی خدمات' },
      { title: 'سفر و مہمان نوازی', sub: 'ٹورز، ہوٹل اور سفری خدمات' },
      { title: 'صحت', sub: 'ہسپتال، کلینک اور تشخیصی مراکز' },
      { title: 'تعمیرات', sub: 'بلڈرز، ٹھیکیدار اور کنسلٹنٹس' },
    ],
  },
  shop: {
    title: 'خریدیں اور موازنہ کریں', sub: 'بہترین مصنوعات خریدیں، قیمتوں کا موازنہ کریں اور قابلِ اعتماد فروخت کنندگان سے بہترین ڈیلز پائیں۔', more: 'تمام مصنوعات دیکھیں',
    cta: 'موازنہ', empty: 'ابھی کوئی منظور شدہ مصنوعات شائع نہیں ہوئیں۔',
  },
  dream: {
    title: 'اپنے خوابوں کا گھر بنائیں', sub: 'اپنے خیالات کو حقیقی منصوبے میں بدلیں، لاگت کا اندازہ لگائیں اور اعتماد سے آغاز کریں۔',
    plans: 'گھر کے نقشے دیکھیں', inspiration: 'ڈیزائن آئیڈیاز',
    calcTitle1: 'تعمیراتی', calcTitle2: 'لاگت کیلکولیٹر', calcSub: 'پاکستان میں اپنے تعمیراتی منصوبے کا فوری تخمینہ حاصل کریں۔',
    plot: 'پلاٹ کا سائز', quality: 'تعمیر کا معیار', city: 'شہر', calculate: 'حساب لگائیں',
    qualities: { standard: 'معیاری', premium: 'پریمیم', luxury: 'لگژری' },
  },
  tools: {
    title: 'زندگی آسان بنانے والے ٹولز', sub: 'منصوبہ بندی، تخمینے اور فیصلے کے لیے سادہ اور عملی کیلکولیٹرز۔', more: 'تمام کیلکولیٹرز دیکھیں',
    items: [
      { title: 'سولر بچت', sub: 'اپنے سولر سسٹم کے فوائد اور بچت کا اندازہ لگائیں' },
      { title: 'میٹریل تخمینہ', sub: 'اپنے منصوبے کے لیے اہم تعمیراتی سامان کا حساب لگائیں' },
      { title: 'رقبہ کنورٹر', sub: 'مرلہ، کنال، مربع فٹ اور دیگر میں تبدیل کریں' },
      { title: 'قرض اور اقساط', sub: 'فنانسنگ اور ماہانہ اقساط کا اندازہ لگائیں' },
    ],
  },
  pros: {
    title: 'قابلِ اعتماد ماہرین تلاش کریں', sub: 'تعمیر، مرمت اور سولر ضروریات کے لیے تصدیق شدہ ماہرین سے رابطہ کریں۔',
    items: [
      { title: 'آرکیٹیکٹ', sub: 'ڈیزائن، منصوبہ بندی اور منظوریاں' },
      { title: 'ٹھیکیدار', sub: 'تعمیر، عمل درآمد اور فنشنگ' },
      { title: 'سولر انسٹالر', sub: 'سولر سسٹم کا ڈیزائن، فراہمی اور تنصیب' },
    ],
  },
  compare: {
    title: 'مصنوعات دیکھیں اور قیمتوں کا موازنہ کریں', sub: 'بہترین مصنوعات دریافت کریں، موازنہ کریں اور اپنے منصوبے کے لیے درست انتخاب کریں۔',
    cta: 'موازنہ',
    items: [
      { title: 'اسمارٹ فونز', sub: 'ماڈلز اور خصوصیات کا موازنہ' },
      { title: 'انورٹر اے سی', sub: 'برانڈز اور خصوصیات کا موازنہ' },
      { title: 'فرنیچر', sub: 'ڈیزائن اور انتخاب کا موازنہ' },
    ],
    links: { reviews: 'جائزے', guides: 'خریداری گائیڈز', deals: 'ڈیلز' },
  },
  quote: {
    title: 'کوٹیشن طلب کریں', sub: 'اپنے تعمیراتی یا گھریلو بہتری کے منصوبے کے لیے قابلِ اعتماد ماہرین سے متعدد کوٹیشنز حاصل کریں۔', cta: 'کوٹیشنز حاصل کریں',
  },
  classifieds: {
    title: 'اپنے شہر میں خریدیں اور بیچیں', sub: 'پاکستان بھر میں روزمرہ ضروریات کے لیے سادہ اور قابلِ اعتماد اشتہارات۔', more: 'اشتہارات دیکھیں',
    items: ['استعمال شدہ فرنیچر', 'اوزار', 'تعمیراتی سامان'],
  },
  businesses: {
    title: 'مقامی کاروبار دریافت کریں', sub: 'پاکستان بھر میں قابلِ اعتماد کمپنیوں اور خدمات فراہم کرنے والوں سے رابطہ کریں۔', more: 'تمام کمپنیاں دیکھیں',
    items: ['سفر اور ہوٹل', 'صحت', 'ریٹیل اور خدمات'],
  },
  cities: {
    title: 'شہر کے لحاظ سے پاکستان دیکھیں', sub: 'اپنے شہر میں جائیداد، کاروبار، مصنوعات اور خدمات تلاش کریں۔',
    names: { islamabad: 'اسلام آباد', lahore: 'لاہور', karachi: 'کراچی', peshawar: 'پشاور', faisalabad: 'فیصل آباد' },
  },
  guides: {
    title: 'گائیڈز، جائزے اور کمیونٹی', sub: 'مفید گائیڈز، عملی مشورے اور سوال پوچھنے، سیکھنے اور بانٹنے کے لیے کمیونٹی۔',
    items: [
      { title: 'اپنے پہلے گھر کی منصوبہ بندی', sub: 'گھر کے سفر کی منصوبہ بندی، بجٹ اور آغاز کے لیے عملی گائیڈ۔' },
      { title: 'مصنوعات کا موازنہ کیسے کریں', sub: 'اپنی ضرورت کے مطابق درست مصنوعات چننے کے لیے اہم نکات۔' },
      { title: 'کمیونٹی سے پوچھیں', sub: 'کوئی سوال یا مشورہ درکار ہے؟ Spruce.pk کمیونٹی کے دیگر صارفین سے رابطہ کریں۔' },
    ],
  },
  grow: {
    title: 'Spruce.pk کے ساتھ اپنا کاروبار بڑھائیں', sub: 'زیادہ گاہکوں تک پہنچیں، اپنا برانڈ بنائیں اور پاکستان بھر میں نئے مواقع پائیں۔',
    list: 'اپنا کاروبار درج کریں', post: 'اشتہار دیں',
  },
  footer: {
    about: 'تعمیرات، جائیداد، مصنوعات اور کاروبار کے لیے پاکستان کی ڈیجیٹل مارکیٹ پلیس۔',
    rights: 'جملہ حقوق محفوظ ہیں۔',
    demo: 'پیش نظارہ: ”نمونہ“ کے نشان والے اشتہارات، مصنوعات اور نرخ صرف مثال ہیں، اصل ڈیٹا نہیں۔',
    cols: [
      { title: 'مارکیٹ پلیس', links: ['جائیداد', 'تعمیرات', 'خریداری', 'کمپنیاں', 'خدمات'] },
      { title: 'ٹولز اور نرخ', links: ['مارکیٹ ریٹس', 'مصنوعات کا موازنہ', 'لاگت کا تخمینہ', 'کوٹیشنز', 'کیلکولیٹرز'] },
      { title: 'وسائل', links: ['گائیڈز', 'مضامین', 'کمیونٹی', 'مدد اور سپورٹ', 'تحفظ اور اعتماد'] },
      { title: 'کمپنی', links: ['Spruce.pk کے بارے میں', 'رابطہ کریں', 'کیریئرز', 'شراکت داری', 'شرائط اور رازداری'] },
    ],
  },
};

export const dictionaries: Record<Locale, Dictionary> = { en, ur };
export const getDictionary = (locale: Locale) => dictionaries[locale];

/** Footer link targets, in the same order as the column link labels above. */
export const footerHrefs: string[][] = [
  ['/property', '/construction', '/shopping', '/companies', '/services'],
  ['/rates', '/compare', '/calculators/construction/construction-cost', '/quotes/new', '/calculators'],
  ['/resources', '/resources/learn-and-download/construction-guides', '/community', '/help', '/safety'],
  ['/about', '/contact', '/jobs', '/partner', '/terms'],
];
