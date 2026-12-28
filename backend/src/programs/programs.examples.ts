import { demoRewards } from './domain/fixtures.js';

/**
 * Example request bodies for Swagger UI. The e2e test checks them against the zod schemas and
 * the publish rules, so "Try it out" always works.
 */
export const saveDraftExample = {
  title: { en: 'Tax portal', ru: 'Налоговый портал', kk: 'Салық порталы' },
  summary: { en: 'Tax returns and payments for citizens.' },
  rules: { en: 'Test only the listed assets. Use your own test accounts.' },
  safeHarbor: {
    en: 'We authorise good-faith testing of the assets in scope.',
  },
  allowedMethods: ['manual_testing', 'automated_scanning'],
  forbiddenMethods: ['brute_force'],
  startsAt: '2027-01-01T00:00:00Z',
  endsAt: '2099-12-31T00:00:00Z',
  assets: [
    { type: 'web', identifier: 'https://tax.test', inScope: true, tier: 1 },
    { type: 'web', identifier: 'https://admin.tax.test', inScope: false },
  ],
  rewards: demoRewards([1]),
  changeNote: 'First version.',
};

export const createProgramExample = {
  slug: 'tax-portal',
  organizationId: '3f0f6a52-6f0b-4c1e-9d6a-2b8f5f1f7c11',
  visibility: 'public',
  draft: saveDraftExample,
};

export const closeProgramExample = {
  reason: 'The system was taken out of service.',
};

export const createOrganizationExample = {
  name: {
    en: 'Demo Tax Committee',
    ru: 'Демо-комитет по налогам',
    kk: 'Салық демо-комитеті',
  },
};

export const acceptSafeHarborExample = {
  contentSha256:
    '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  locale: 'en',
};
