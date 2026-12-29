# Spruce.pk

Website theme for **Spruce.pk** — a marketplace for construction, property, products and
businesses in Pakistan. Built with Next.js (App Router), React and TypeScript, styled with
plain CSS driven by the brand-kit tokens.

This app is self-contained in `spruce-pk/`. It does not share code, dependencies or a build
with the site at the repository root, and can be moved to its own repository as-is.

## Run it

```bash
cd spruce-pk
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run build      # production build (about 1,650 static pages)
npm start
npm test           # calculator formula and unit tests
npm run typecheck
```

Requires Node.js 22.13 or newer. Copy `.env.example` to `.env.local` to change settings.

## What is included

| Area | Routes | Notes |
| --- | --- | --- |
| Homepage | `/`, `/ur` | Built from the approved design; English and Urdu (right-to-left). |
| Calculators | `/calculators`, `/calculators/[category]`, `/calculators/[category]/[slug]` | 35 tools. Run in the browser, no price is pre-filled, results can be printed or copied. |
| Market rates | `/rates`, `/rates/[city]`, `/rates/[city]/[material]` | 24 rate items × 38 cities. Shows a rate only when one is on record. |
| Categories | `/[section]/[group]/[item]` | Every mega-menu entry, all 38 company industries and all 16 shopping categories. |
| Search | `/search` | Searches categories, calculators, rate items and cities. |
| Cities | `/cities`, `/cities/[city]` | |
| Forms | `/quotes/new`, `/post-listing`, `/contact`, `/partner` | Validate input and prepare the request as text (see below). |
| Account | `/login`, `/register`, `/saved` | Saved pages work (stored in the browser). Sign-in is not connected. |
| Information | `/about`, `/help`, `/safety`, `/terms`, `/privacy`, `/listing-policy`, `/refund-policy` | Policies are marked as drafts for legal review. |
| SEO | `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` | Indexing is off until `SITE_INDEXING_ENABLED=true`. |

## What is not included

This is the front-end theme. There is **no database, account system, admin panel, payment
or listing workflow**. The site is honest about that:

- Category pages show an empty state instead of invented listings.
- Forms never claim a request was sent. With `NEXT_PUBLIC_CONTACT_EMAIL` set they open the
  visitor's email app; without it they say submissions are not connected and offer the
  prepared text to copy.
- The sign-in and registration forms state that accounts are not connected.

## Sample content

The approved design shows example listings, products and three rates. They are reproduced
as fixtures (`lib/fixtures.ts`, and `sampleRates` in `lib/rates.ts`) and are labelled
"Sample" wherever they appear. Set `NEXT_PUBLIC_DEMO_CONTENT=false` to remove them; the
affected sections then show empty states. They are not real offers or verified prices.

To publish real rates, add records to `approvedRates` in `lib/rates.ts` (or replace it with
a data source). Each needs an item, city, specification, unit, effective date and source.

## Project layout

```
app/            routes — (en)/ holds the English pages, ur/ the Urdu homepage
components/     header and mega menu, footer, homepage, calculator, forms
lib/            navigation taxonomy, cities, rates, search, translations
lib/calculators calculator definitions (pure functions, no network access)
lib/data        taxonomy exported from the owner's structure workbook
public/brand    logo and brand assets from the branding kit
public/images   photographs (see public/images/CREDITS.md)
tests/          calculator tests
```

Navigation comes from `lib/data/menu.json`. Add an entry there and its page exists
automatically. Calculators follow the contract in `lib/calculators/types.ts`.

## Before launch

- **Photographs** are free-licensed stock images standing in for the artwork in the design
  (`public/images/CREDITS.md`). Replace them with the final brand photography.
- **Urdu** copy in `lib/i18n.ts` needs review by a native speaker, and only the homepage
  is translated. The Urdu page falls back to system fonts; add a Nastaliq web font if wanted.
- **Calculator assumptions** (per-square-foot material averages, AC and generator sizing
  rules, brick size defaults) should be checked by a local engineer. Each calculator page
  lists its assumptions.
- **Policies** (`/terms`, `/privacy`, `/listing-policy`, `/refund-policy`) are drafts.
- Set `SITE_URL`, and switch on `SITE_INDEXING_ENABLED` only on the live domain.
