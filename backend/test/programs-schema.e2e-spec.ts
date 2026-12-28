import { eq, sql } from 'drizzle-orm';
import {
  programAssets,
  programRewards,
  programs,
  programVersions,
  safeHarborAcceptances,
  users,
} from '../src/database/schema/index.js';
import { demoRewards, demoVersion } from '../src/programs/domain/fixtures.js';
import { programVersionHash } from '../src/programs/domain/program-version.js';
import {
  ProgramsRepository,
  type VersionContent,
} from '../src/programs/programs.repository.js';
import { createTestApp, userWithRoles, type TestApp } from './helpers.js';

/** T16 step 3: tables, guards and repository for programs (ADR 0005, migration 0002). */

let t: TestApp;
let repo: ProgramsRepository;
let operatorId: string;
let researcherId: string;
let organizationId: string;
let counter = 0;

beforeAll(async () => {
  t = await createTestApp();
  repo = t.app.get(ProgramsRepository);
  operatorId = (await userWithRoles(t, ['operator'])).user.id;
  researcherId = (await userWithRoles(t, ['researcher'])).user.id;
  organizationId = (
    await repo.createOrganization({
      en: 'Ministry of Digital Development',
      kk: 'Цифрлық даму министрлігі',
    })
  ).id;
});
afterAll(async () => {
  await t.close();
});

function content(overrides: Partial<VersionContent> = {}): VersionContent {
  const base = demoVersion();
  return {
    ...base,
    assets: base.assets.map((a, i) => ({
      ...a,
      instructions:
        i === 1 ? { en: 'Use the test accounts from the rules.' } : null,
    })),
    ...overrides,
  };
}

async function newProgram(draft = content()) {
  return repo.createProgram({
    slug: `egov-portal-${Date.now()}-${++counter}`,
    organizationId,
    visibility: 'public',
    createdBy: operatorId,
    draft,
  });
}

async function publish(programId: string) {
  return repo.transaction(async (tx) => {
    await repo.lockProgram(tx, programId);
    return repo.publishDraft(tx, programId, operatorId, new Date(), 'active');
  });
}

/** Expects the database to refuse a statement with a message containing `text`. */
async function refused(statement: Promise<unknown>, text: string) {
  await expect(statement).rejects.toMatchObject({
    cause: { message: expect.stringContaining(text) },
  });
}

describe('drafts', () => {
  it('creates a program in status draft with version 1 as its draft', async () => {
    const { program, draft } = await newProgram();
    expect(program).toMatchObject({
      status: 'draft',
      currentVersionId: null,
      visibility: 'public',
    });
    expect(draft.row).toMatchObject({
      versionNo: 1,
      publishedAt: null,
      contentSha256: null,
    });
  });

  it('reads back exactly what was stored: all languages, assets in order, rewards sorted', async () => {
    const stored = content({ rewards: [...demoRewards([1, 2])].reverse() });
    const { program } = await newProgram(stored);
    const draft = await repo.findDraft(program.id);
    expect(draft!.content).toEqual({ ...stored, rewards: demoRewards([1, 2]) });
  });

  it('replaces the content of the draft and keeps its version number', async () => {
    const { program, draft } = await newProgram();
    const edited = content({
      title: { en: 'eGov portal (2027)' },
      assets: content().assets.slice(1),
    });
    const saved = await repo.saveDraft(program.id, edited, 'Narrower scope');
    expect(saved.row.id).toBe(draft.row.id);
    expect(saved.row.versionNo).toBe(1);
    expect(saved.content.assets).toHaveLength(2);
    expect(saved.content.title).toEqual({ en: 'eGov portal (2027)' });
  });

  it('allows only one draft per program', async () => {
    const { program } = await newProgram();
    const c = content();
    await refused(
      t.db.insert(programVersions).values({
        programId: program.id,
        versionNo: 2,
        title: c.title,
        summary: c.summary,
        rules: c.rules,
        safeHarbor: c.safeHarbor,
        startsAt: c.startsAt,
      }),
      'program_versions_one_draft_idx',
    );
  });

  it('deletes a draft together with its assets and rewards', async () => {
    const { program, draft } = await newProgram();
    expect(await repo.deleteDraft(program.id)).toBe(true);
    expect(await repo.findDraft(program.id)).toBeNull();
    const left = await t.db
      .select()
      .from(programAssets)
      .where(eq(programAssets.versionId, draft.row.id));
    expect(left).toEqual([]);
    expect(await repo.deleteDraft(program.id)).toBe(false);
  });
});

describe('publishing', () => {
  it('stores the hash of the stored content and makes the version current', async () => {
    const { program } = await newProgram();
    const published = await publish(program.id);
    expect(published!.row.contentSha256).toBe(
      programVersionHash(program.id, 1, published!.content),
    );
    expect(published!.row.publishedBy).toBe(operatorId);
    const after = await repo.findBySlug(program.slug);
    expect(after).toMatchObject({
      status: 'active',
      currentVersionId: published!.row.id,
    });
    expect(await repo.findDraft(program.id)).toBeNull();
  });

  it('returns null when there is no draft to publish', async () => {
    const { program } = await newProgram();
    await publish(program.id);
    expect(await publish(program.id)).toBeNull();
  });

  it('opens version 2 as a new draft after a publish, and version 1 stays as it was (FR-05 AC4)', async () => {
    const { program } = await newProgram();
    const v1 = (await publish(program.id))!;
    const v2 = await repo.saveDraft(
      program.id,
      content({ rules: { en: 'New rules' } }),
      'Rules updated',
    );
    expect(v2.row.versionNo).toBe(2);
    expect(v2.row.id).not.toBe(v1.row.id);
    expect((await repo.loadVersion(v1.row.id))!.content.rules).toEqual(
      content().rules,
    );

    const published2 = (await publish(program.id))!;
    expect(published2.row.contentSha256).not.toBe(v1.row.contentSha256);
    const history = await repo.listPublishedVersions(program.id);
    expect(history.map((v) => v.versionNo)).toEqual([2, 1]);
    expect((await repo.findBySlug(program.slug))!.currentVersionId).toBe(
      published2.row.id,
    );
  });
});

describe('the database protects published versions (ADR 0005)', () => {
  let versionId: string;
  beforeAll(async () => {
    const { program } = await newProgram();
    versionId = (await publish(program.id))!.row.id;
  });

  it('refuses to update or delete a published version, even for the table owner', async () => {
    await refused(
      t.db
        .update(programVersions)
        .set({ rules: { en: 'forged' } })
        .where(eq(programVersions.id, versionId)),
      'is published',
    );
    await refused(
      t.db.delete(programVersions).where(eq(programVersions.id, versionId)),
      'is published',
    );
  });

  it('refuses to delete a user who published a version', async () => {
    const publisher = (await userWithRoles(t, ['operator'])).user.id;
    const { program } = await newProgram();
    await repo.transaction((tx) =>
      repo.publishDraft(tx, program.id, publisher, new Date(), 'active'),
    );
    await refused(
      t.db.delete(users).where(eq(users.id, publisher)),
      'program_versions_published_by_users_id_fk',
    );
  });

  it('refuses to add, change or remove assets of a published version', async () => {
    await refused(
      t.db
        .update(programAssets)
        .set({ inScope: false })
        .where(eq(programAssets.versionId, versionId)),
      'is published',
    );
    await refused(
      t.db.delete(programAssets).where(eq(programAssets.versionId, versionId)),
      'is published',
    );
    await refused(
      t.db.insert(programAssets).values({
        versionId,
        position: 99,
        type: 'web',
        identifier: 'https://extra.egov.test',
        inScope: true,
      }),
      'is published',
    );
  });

  it('refuses to change the rewards of a published version (FR-14 AC2)', async () => {
    await refused(
      t.db
        .update(programRewards)
        .set({ maxTiyn: 1 })
        .where(eq(programRewards.versionId, versionId)),
      'is published',
    );
    await refused(
      t.db
        .delete(programRewards)
        .where(eq(programRewards.versionId, versionId)),
      'is published',
    );
  });

  it('only accepts a published version of the same program as the current one', async () => {
    const other = await newProgram();
    await refused(
      t.db
        .update(programs)
        .set({ currentVersionId: versionId })
        .where(eq(programs.id, other.program.id)),
      'must be one of its published versions',
    );
    await refused(
      t.db
        .update(programs)
        .set({ currentVersionId: other.draft.row.id })
        .where(eq(programs.id, other.program.id)),
      'must be one of its published versions',
    );
  });

  it('keeps the slug of a program', async () => {
    const { program } = await newProgram();
    await refused(
      t.db
        .update(programs)
        .set({ slug: 'renamed' })
        .where(eq(programs.id, program.id)),
      "slug of a program can't change",
    );
  });

  it('checks values: slug format, tier on out-of-scope assets, min above max', async () => {
    await refused(
      repo.createProgram({
        slug: 'Bad Slug',
        organizationId,
        visibility: 'public',
        createdBy: null,
        draft: content(),
      }),
      'programs_slug_format',
    );
    const [wildcard, portal, admin] = content().assets;
    await refused(
      newProgram(
        content({ assets: [wildcard, portal, { ...admin, tier: 1 }] }),
      ),
      'out_of_scope_no_tier',
    );
    const rewards = demoRewards([1]).map((r, i) =>
      i === 0 ? { ...r, minTiyn: r.maxTiyn + 1 } : r,
    );
    await refused(newProgram(content({ rewards })), 'program_rewards_amounts');
  });
});

describe('Safe Harbor acceptances (FR-06 AC1)', () => {
  let programId: string;
  let version: NonNullable<Awaited<ReturnType<typeof publish>>>;
  beforeAll(async () => {
    const created = await newProgram();
    programId = created.program.id;
    version = (await publish(programId))!;
  });

  const acceptance = (overrides: Record<string, unknown> = {}) => ({
    userId: researcherId,
    programId,
    programVersionId: version.row.id,
    contentSha256: version.row.contentSha256!,
    locale: 'ru' as const,
    ip: '203.0.113.7',
    userAgent: 'vitest',
    ...overrides,
  });

  it('stores who accepted which version, its hash, the language and the time', async () => {
    const row = await repo.recordAcceptance(acceptance());
    expect(row).toMatchObject({
      userId: researcherId,
      programId,
      programVersionId: version.row.id,
      contentSha256: version.row.contentSha256,
      locale: 'ru',
    });
    expect(row.acceptedAt).toBeInstanceOf(Date);
    expect(await repo.findAcceptance(researcherId, version.row.id)).toEqual(
      row,
    );
  });

  it('keeps the first record when the same version is accepted again', async () => {
    const first = await repo.findAcceptance(researcherId, version.row.id);
    const again = await repo.recordAcceptance(acceptance({ locale: 'en' }));
    expect(again).toEqual(first);
  });

  it('refuses a hash that is not the version’s hash', async () => {
    const other = (await userWithRoles(t, ['researcher'])).user.id;
    await refused(
      repo.recordAcceptance(
        acceptance({ userId: other, contentSha256: 'f'.repeat(64) }),
      ),
      'exact hash',
    );
  });

  it('refuses a draft, and a version of another program', async () => {
    const other = await newProgram();
    await refused(
      repo.recordAcceptance(
        acceptance({ programVersionId: other.draft.row.id }),
      ),
      'exact hash',
    );
    await refused(
      repo.recordAcceptance(acceptance({ programId: other.program.id })),
      'exact hash',
    );
  });

  it('is append-only: no update, delete or truncate', async () => {
    for (const statement of [
      t.db
        .update(safeHarborAcceptances)
        .set({ locale: 'kk' })
        .where(eq(safeHarborAcceptances.programId, programId)),
      t.db
        .delete(safeHarborAcceptances)
        .where(eq(safeHarborAcceptances.programId, programId)),
      t.db.execute(sql`truncate safe_harbor_acceptances`),
    ]) {
      await refused(statement, 'append-only');
    }
  });
});
