/** Site-wide configuration. Values come from the environment; nothing here is a secret. */
export const site = {
  name: 'Spruce.pk',
  tagline: 'Find everything. Build anything.',
  description:
    "Pakistan's digital super marketplace for construction, property, products and businesses.",
  url: (process.env.SITE_URL || 'https://spruce.pk').replace(/\/$/, ''),
  /** Indexing stays off until the owner enables it on the real production domain. */
  indexingEnabled: process.env.SITE_INDEXING_ENABLED === 'true',
  /**
   * Demo content switch. The approved design shows example listings, products and
   * indicative rates. Those are illustrative fixtures only (see lib/fixtures.ts) and are
   * rendered solely when this flag is on. Turn it off in production once real, approved
   * records exist: sections with no confirmed content then show honest empty states.
   */
  demoContent: process.env.NEXT_PUBLIC_DEMO_CONTENT !== 'false',
  /**
   * Public contact address. When set, enquiry forms open the visitor's email app addressed
   * to it. When empty, forms say plainly that online submissions are not connected.
   */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || '',
  social: {
    facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || '',
    instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || '',
    linkedin: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN || '',
    youtube: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE || '',
  },
} as const;
