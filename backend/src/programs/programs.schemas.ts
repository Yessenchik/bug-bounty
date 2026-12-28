import { z } from 'zod';
import { LOCALES } from './domain/locales.js';
import { TEXT_LIMITS } from './domain/program-version.js';
import { PROGRAM_STATUSES } from './domain/program-status.js';
import { MAX_REWARD_TIYN, TIERS } from './domain/reward-matrix.js';
import { ASSET_TYPES } from './domain/scope.js';
import { SEVERITIES } from './domain/severity.js';
import { TEST_METHODS } from './domain/test-methods.js';

/**
 * Request shapes of the operator API (NFR-05). A draft may be incomplete: empty texts, no
 * assets, no rewards. These schemas check only what the database needs to store it; the
 * business rules (validateProgramVersion) run on publish.
 */

/** PostgreSQL can't store a NUL character in text or jsonb. */
const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((v) => !v.includes('\0'), 'must not contain NUL characters');

/** Strict: a mistyped language code is an error, not silently lost text. */
const localized = (max: number) =>
  z.strictObject({
    en: text(max),
    ru: text(max).optional(),
    kk: text(max).optional(),
  });

const date = z.iso
  .datetime({ offset: true })
  .transform((v) => new Date(v))
  .refine((d) => {
    const year = d.getUTCFullYear();
    return year >= 2020 && year <= 2100;
  }, 'must be between 2020 and 2100');

const methods = z
  .array(z.enum(TEST_METHODS))
  .max(TEST_METHODS.length)
  .default([])
  .refine((m) => new Set(m).size === m.length, 'must not repeat a method');

const tier = z.literal(TIERS);

const assetSchema = z
  .object({
    type: z.enum(ASSET_TYPES),
    identifier: text(500).trim().min(1),
    inScope: z.boolean(),
    tier: tier.nullable().default(null),
    maxSeverity: z.enum(SEVERITIES).nullable().default(null),
    instructions: localized(TEXT_LIMITS.instructions).nullable().default(null),
  })
  .refine((a) => a.inScope || a.tier === null, {
    path: ['tier'],
    message: 'an out-of-scope asset has no tier',
  });

const amount = z.number().int().min(0).max(MAX_REWARD_TIYN);

const rewardSchema = z
  .object({
    tier,
    severity: z.enum(SEVERITIES),
    minTiyn: amount,
    maxTiyn: amount,
  })
  .refine((r) => r.minTiyn <= r.maxTiyn, {
    path: ['maxTiyn'],
    message: 'must not be less than minTiyn',
  });

export const saveDraftSchema = z
  .object({
    title: localized(TEXT_LIMITS.title),
    summary: localized(TEXT_LIMITS.summary),
    rules: localized(TEXT_LIMITS.rules),
    safeHarbor: localized(TEXT_LIMITS.safeHarbor),
    allowedMethods: methods,
    forbiddenMethods: methods,
    startsAt: date,
    endsAt: date.nullable().default(null),
    assets: z.array(assetSchema).max(200).default([]),
    rewards: z
      .array(rewardSchema)
      .max(TIERS.length * SEVERITIES.length)
      .default([])
      .refine(
        (cells) =>
          new Set(cells.map((c) => `${c.tier}.${c.severity}`)).size ===
          cells.length,
        'must not repeat a tier and severity',
      ),
    /** What changed, for the public history. Required to publish version 2 and later. */
    changeNote: text(1_000).trim().min(1).nullable().default(null),
  })
  .refine((d) => !d.endsAt || d.endsAt > d.startsAt, {
    path: ['endsAt'],
    message: 'must be after startsAt',
  });
export type SaveDraftDto = z.infer<typeof saveDraftSchema>;

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const createProgramSchema = z.object({
  slug: z
    .string()
    .min(3)
    .max(64)
    .regex(SLUG_PATTERN, 'use lower-case letters, digits and single hyphens')
    .meta({ example: 'egov-portal' }),
  organizationId: z.uuid(),
  visibility: z.enum(['public', 'private']).default('public'),
  draft: saveDraftSchema,
});
export type CreateProgramDto = z.infer<typeof createProgramSchema>;

export const closeProgramSchema = z.object({
  reason: text(500).trim().min(3),
});
export type CloseProgramDto = z.infer<typeof closeProgramSchema>;

export const acceptSafeHarborSchema = z.object({
  /** The hash that came with the text the researcher read (GET /programs/:slug). */
  contentSha256: z.string().regex(/^[0-9a-f]{64}$/, 'must be a SHA-256 in hex'),
  /** The language they read it in: `safeHarbor.locale` of the same response. */
  locale: z.enum(LOCALES),
});
export type AcceptSafeHarborDto = z.infer<typeof acceptSafeHarborSchema>;

export const listProgramsQuerySchema = z.object({
  status: z.enum(PROGRAM_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export type ListProgramsQuery = z.infer<typeof listProgramsQuerySchema>;

/** Response language. Without it, Accept-Language decides, then English. */
export const languageQuerySchema = z.object({
  lang: z.enum(LOCALES).optional(),
});

export const programQuerySchema = languageQuerySchema.extend({
  /** An older published version. Default: the current one. */
  version: z.coerce.number().int().min(1).max(1_000_000).optional(),
});
export type ProgramQuery = z.infer<typeof programQuerySchema>;

export const catalogQuerySchema = languageQuerySchema.extend({
  /** Only programs with at least one in-scope asset of this type. */
  assetType: z.enum(ASSET_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

export const createOrganizationSchema = z.object({
  name: localized(200).refine((n) => n.en.trim() !== '', {
    path: ['en'],
    message: 'is required',
  }),
  bin: z
    .string()
    .regex(/^[0-9]{12}$/, 'must be 12 digits')
    .nullable()
    .default(null),
});
export type CreateOrganizationDto = z.infer<typeof createOrganizationSchema>;
