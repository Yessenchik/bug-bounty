import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  char,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { LocalizedText } from '../../programs/domain/locales.js';
import { PROGRAM_STATUSES } from '../../programs/domain/program-status.js';
import { ASSET_TYPES } from '../../programs/domain/scope.js';
import { SEVERITIES } from '../../programs/domain/severity.js';
import { TEST_METHODS } from '../../programs/domain/test-methods.js';
import { users } from './identity.js';

/**
 * Programs, their immutable versions, scope, rewards and Safe Harbor acceptances
 * (FR-05, FR-06, FR-14, ADR 0005).
 *
 * A program's content lives in program_versions. One draft (published_at is null) can be
 * edited; publishing freezes it. The migration adds triggers that reject any change to a
 * published version, its assets and its rewards, and any change to an acceptance.
 */

const timestamptz = () => timestamp({ withTimezone: true, mode: 'date' });

export const programStatusEnum = pgEnum('program_status', PROGRAM_STATUSES);
export const programVisibilityEnum = pgEnum('program_visibility', [
  'public',
  'private',
]);
export const assetTypeEnum = pgEnum('asset_type', ASSET_TYPES);
export const severityEnum = pgEnum('severity', SEVERITIES);
export const testMethodEnum = pgEnum('test_method', TEST_METHODS);

/** Agencies and companies that own the tested systems (FR-19). */
export const organizations = pgTable(
  'organizations',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: jsonb().$type<LocalizedText>().notNull(),
    /** Business identification number, 12 digits. Optional for demo organizations. */
    bin: char({ length: 12 }).unique(),
    createdAt: timestamptz().notNull().defaultNow(),
  },
  (t) => [check('organizations_bin_digits', sql`${t.bin} ~ '^[0-9]{12}$'`)],
);

/** Agency staff (role "agency") who work for an organization. */
export const organizationMembers = pgTable(
  'organization_members',
  {
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamptz().notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.userId] }),
    index('organization_members_user_idx').on(t.userId),
  ],
);

export const programs = pgTable(
  'programs',
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Used in URLs: /programs/egov-portal. Never changes once created. */
    slug: varchar({ length: 64 }).notNull().unique(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    visibility: programVisibilityEnum().notNull().default('public'),
    status: programStatusEnum().notNull().default('draft'),
    /** The published version researchers see. Null until the first publish. */
    currentVersionId: uuid().references((): AnyPgColumn => programVersions.id, {
      onDelete: 'restrict',
    }),
    createdBy: uuid().references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamptz().notNull().defaultNow(),
    updatedAt: timestamptz()
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index('programs_status_idx').on(t.status, t.visibility),
    index('programs_organization_idx').on(t.organizationId),
    check('programs_slug_format', sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check(
      'programs_published_has_version',
      sql`${t.status} = 'draft' or ${t.currentVersionId} is not null`,
    ),
  ],
);

export const programVersions = pgTable(
  'program_versions',
  {
    id: uuid().primaryKey().defaultRandom(),
    programId: uuid()
      .notNull()
      .references(() => programs.id, { onDelete: 'restrict' }),
    /** 1, 2, 3, … per program. A draft already has the number it will be published with. */
    versionNo: integer().notNull(),
    title: jsonb().$type<LocalizedText>().notNull(),
    summary: jsonb().$type<LocalizedText>().notNull(),
    rules: jsonb().$type<LocalizedText>().notNull(),
    safeHarbor: jsonb().$type<LocalizedText>().notNull(),
    allowedMethods: testMethodEnum()
      .array()
      .notNull()
      .default(sql`'{}'`),
    forbiddenMethods: testMethodEnum()
      .array()
      .notNull()
      .default(sql`'{}'`),
    startsAt: timestamptz().notNull(),
    endsAt: timestamptz(),
    /** What changed, shown in the public change history. */
    changeNote: text(),
    /** SHA-256 of the canonical content (programVersionHash). Set when published. */
    contentSha256: char({ length: 64 }),
    publishedAt: timestamptz(),
    /** Kept for good: the immutability trigger would refuse to clear it. Block, don't delete. */
    publishedBy: uuid().references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamptz().notNull().defaultNow(),
    updatedAt: timestamptz()
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('program_versions_program_no_idx').on(t.programId, t.versionNo),
    /** At most one draft per program. */
    uniqueIndex('program_versions_one_draft_idx')
      .on(t.programId)
      .where(sql`${t.publishedAt} is null`),
    check('program_versions_no_positive', sql`${t.versionNo} > 0`),
    check(
      'program_versions_published_has_hash',
      sql`(${t.publishedAt} is null) = (${t.contentSha256} is null)`,
    ),
    check(
      'program_versions_ends_after_start',
      sql`${t.endsAt} is null or ${t.endsAt} > ${t.startsAt}`,
    ),
    check(
      'program_versions_hash_hex',
      sql`${t.contentSha256} ~ '^[0-9a-f]{64}$'`,
    ),
  ],
);

/** Scope of one version (HackerOne-style assets). */
export const programAssets = pgTable(
  'program_assets',
  {
    id: uuid().primaryKey().defaultRandom(),
    versionId: uuid()
      .notNull()
      .references(() => programVersions.id, { onDelete: 'cascade' }),
    /** Display order, 0-based. */
    position: smallint().notNull(),
    type: assetTypeEnum().notNull(),
    identifier: varchar({ length: 500 }).notNull(),
    inScope: boolean().notNull(),
    /** Reward tier 1–3, or null for "in scope, no bounty" and for out-of-scope assets. */
    tier: smallint(),
    maxSeverity: severityEnum(),
    instructions: jsonb().$type<LocalizedText>(),
  },
  (t) => [
    uniqueIndex('program_assets_position_idx').on(t.versionId, t.position),
    check('program_assets_tier_range', sql`${t.tier} between 1 and 3`),
    check(
      'program_assets_out_of_scope_no_tier',
      sql`${t.inScope} or ${t.tier} is null`,
    ),
  ],
);

/** Reward matrix of one version: tier × severity, amounts in tiyn (FR-14). */
export const programRewards = pgTable(
  'program_rewards',
  {
    versionId: uuid()
      .notNull()
      .references(() => programVersions.id, { onDelete: 'cascade' }),
    tier: smallint().notNull(),
    severity: severityEnum().notNull(),
    minTiyn: bigint({ mode: 'number' }).notNull(),
    maxTiyn: bigint({ mode: 'number' }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.versionId, t.tier, t.severity] }),
    check('program_rewards_tier_range', sql`${t.tier} between 1 and 3`),
    check(
      'program_rewards_amounts',
      sql`${t.minTiyn} >= 0 and ${t.minTiyn} <= ${t.maxTiyn}`,
    ),
  ],
);

/**
 * FR-06: a researcher accepted the Safe Harbor terms of one exact published version.
 * The hash is copied from the version, so the record proves what was accepted on its own.
 * Append-only (trigger in the migration).
 */
export const safeHarborAcceptances = pgTable(
  'safe_harbor_acceptances',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    programId: uuid()
      .notNull()
      .references(() => programs.id, { onDelete: 'restrict' }),
    programVersionId: uuid()
      .notNull()
      .references(() => programVersions.id, { onDelete: 'restrict' }),
    contentSha256: char({ length: 64 }).notNull(),
    /** The language the researcher read the terms in. */
    locale: varchar({ length: 2 }).notNull(),
    acceptedAt: timestamptz().notNull().defaultNow(),
    ip: varchar({ length: 64 }),
    userAgent: varchar({ length: 512 }),
  },
  (t) => [
    uniqueIndex('safe_harbor_user_version_idx').on(
      t.userId,
      t.programVersionId,
    ),
    index('safe_harbor_program_idx').on(t.programId, t.userId),
  ],
);

export type OrganizationRow = typeof organizations.$inferSelect;
export type ProgramRow = typeof programs.$inferSelect;
export type ProgramVersionRow = typeof programVersions.$inferSelect;
export type ProgramAssetRow = typeof programAssets.$inferSelect;
export type ProgramRewardRow = typeof programRewards.$inferSelect;
export type SafeHarborAcceptanceRow = typeof safeHarborAcceptances.$inferSelect;
