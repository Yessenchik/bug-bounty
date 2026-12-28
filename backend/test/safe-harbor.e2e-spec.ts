import { AuditLog } from '../src/audit/audit-log.service.js';
import { safeHarborAcceptances } from '../src/database/schema/index.js';
import { demoVersion } from '../src/programs/domain/fixtures.js';
import {
  ProgramsRepository,
  type VersionContent,
} from '../src/programs/programs.repository.js';
import { SafeHarborService } from '../src/programs/safe-harbor.service.js';
import { createTestApp, userWithRoles, type TestApp } from './helpers.js';
import { eq } from 'drizzle-orm';

/** T16 step 6: Safe Harbor acceptance (FR-06 AC1, AC2, FR-05 AC2, ADR 0005). */

const DAY = 86_400_000;
const running = {
  startsAt: new Date(Date.now() - DAY),
  endsAt: new Date(Date.now() + DAY),
};

type User = Awaited<ReturnType<typeof userWithRoles>>;

let t: TestApp;
let repo: ProgramsRepository;
let operator: User;
let researcher: User;
let organizationId: string;
let counter = 0;

beforeAll(async () => {
  t = await createTestApp();
  repo = t.app.get(ProgramsRepository);
  operator = await userWithRoles(t, ['operator']);
  researcher = await userWithRoles(t, ['researcher']);
  organizationId = (await repo.createOrganization({ en: 'Demo ministry' })).id;
});
afterAll(async () => {
  await t.close();
});

async function publish(programId: string) {
  const version = await repo.transaction(async (tx) => {
    await repo.lockProgram(tx, programId);
    return repo.publishDraft(
      tx,
      programId,
      operator.user.id,
      new Date(),
      'active',
    );
  });
  return version!.row;
}

async function draftProgram(
  content: Partial<VersionContent> = {},
  visibility: 'public' | 'private' = 'public',
) {
  const { program } = await repo.createProgram({
    slug: `safe-harbor-${Date.now()}-${++counter}`,
    organizationId,
    visibility,
    createdBy: operator.user.id,
    draft: demoVersion({ ...running, ...content }),
  });
  return program;
}

async function published(...args: Parameters<typeof draftProgram>) {
  const program = await draftProgram(...args);
  return { ...program, version: await publish(program.id) };
}

async function publishNext(programId: string) {
  await repo.saveDraft(
    programId,
    demoVersion({ ...running, rules: { en: 'New rules' } }),
    'Clearer rules',
  );
  return publish(programId);
}

const accept = (slug: string, body: object, user = researcher) =>
  t
    .http()
    .post(`/api/programs/${slug}/safe-harbor`)
    .set('Authorization', `Bearer ${user.token}`)
    .set('User-Agent', 'e2e-browser')
    .send(body);

const status = (slug: string, user = researcher) =>
  t
    .http()
    .get(`/api/programs/${slug}/safe-harbor`)
    .set('Authorization', `Bearer ${user.token}`);

const submit = (programId: string, user = researcher) =>
  repo.transaction((tx) =>
    t.app.get(SafeHarborService).assertCanSubmit(tx, user.user.id, programId),
  );

const recordsOf = (programId: string) =>
  t.db
    .select()
    .from(safeHarborAcceptances)
    .where(eq(safeHarborAcceptances.programId, programId));

const auditOf = (programId: string) =>
  t.app
    .get(AuditLog)
    .list({ limit: 50, subjectId: programId, action: 'safe_harbor.accepted' });

describe('FR-06 AC1: accepting stores who, which version, its hash and when', () => {
  it('accepts the hash a guest page shows, and records the evidence', async () => {
    const program = await published();
    const page = await t.http().get(`/api/programs/${program.slug}`);
    const before = await status(program.slug).expect(200);
    expect(before.body).toMatchObject({
      accepted: false,
      acceptance: null,
      lastAcceptedVersionNo: null,
      current: { versionNo: 1, contentSha256: page.body.contentSha256 },
    });

    const res = await accept(program.slug, {
      contentSha256: page.body.contentSha256,
      locale: page.body.safeHarbor.locale,
    }).expect(200);
    expect(res.body).toEqual({
      versionNo: 1,
      contentSha256: program.version.contentSha256,
      locale: 'en',
      acceptedAt: expect.any(String),
    });

    const [record] = await recordsOf(program.id);
    expect(record).toMatchObject({
      userId: researcher.user.id,
      programVersionId: program.version.id,
      contentSha256: program.version.contentSha256,
      userAgent: 'e2e-browser',
      ip: expect.any(String),
    });
    const after = await status(program.slug).expect(200);
    expect(after.body).toMatchObject({
      accepted: true,
      acceptance: res.body,
      lastAcceptedVersionNo: 1,
    });
    expect(await auditOf(program.id)).toMatchObject([
      {
        actorId: researcher.user.id,
        details: {
          versionNo: 1,
          contentSha256: program.version.contentSha256,
          locale: 'en',
        },
      },
    ]);
  });

  it('keeps one record and one audit event, also for parallel requests', async () => {
    const { slug, id, version } = await published();
    const body = { contentSha256: version.contentSha256, locale: 'en' };
    const results = await Promise.all(
      Array.from({ length: 5 }, () => accept(slug, body).then((r) => r)),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(new Set(results.map((r) => r.body.acceptedAt)).size).toBe(1);
    expect(await recordsOf(id)).toHaveLength(1);
    expect(await auditOf(id)).toHaveLength(1);
    expect((await t.app.get(AuditLog).verify()).valid).toBe(true);
  });

  it('refuses a hash that is not the current one, and stores nothing', async () => {
    const { slug, id } = await published();
    const res = await accept(slug, {
      contentSha256: 'f'.repeat(64),
      locale: 'en',
    }).expect(409);
    expect(res.body.code).toBe('terms_changed');
    expect(await recordsOf(id)).toEqual([]);
  });

  it('refuses a language the terms were not shown in, and a malformed body', async () => {
    const { slug, version } = await published();
    const contentSha256 = version.contentSha256;
    const res = await accept(slug, { contentSha256, locale: 'kk' }).expect(400);
    expect(res.body.issues[0]).toMatchObject({
      path: 'locale',
      code: 'not_translated',
    });
    await accept(slug, { contentSha256, locale: 'de' }).expect(400);
    await accept(slug, { contentSha256 }).expect(400);
    await accept(slug, { contentSha256: 'abc', locale: 'en' }).expect(400);
  });

  it('keeps acceptances of different researchers apart', async () => {
    const { slug, version } = await published();
    await accept(slug, {
      contentSha256: version.contentSha256,
      locale: 'en',
    }).expect(200);
    const other = await userWithRoles(t, ['researcher']);
    expect((await status(slug, other)).body.accepted).toBe(false);
  });
});

describe('which programs can be accepted', () => {
  it('allows it before the start date', async () => {
    const { slug, version } = await published({
      startsAt: new Date(Date.now() + DAY),
      endsAt: null,
    });
    await accept(slug, {
      contentSha256: version.contentSha256,
      locale: 'en',
    }).expect(200);
  });

  it('answers 409 for an ended, paused or closed program', async () => {
    const ended = await published({
      startsAt: new Date(Date.now() - 2 * DAY),
      endsAt: new Date(Date.now() - DAY),
    });
    const body = { contentSha256: ended.version.contentSha256, locale: 'en' };
    expect((await accept(ended.slug, body).expect(409)).body.code).toBe(
      'ended',
    );
    for (const state of ['paused', 'closed'] as const) {
      const { slug, id, version } = await published();
      await repo.transaction((tx) => repo.setStatus(tx, id, state));
      const res = await accept(slug, {
        contentSha256: version.contentSha256,
        locale: 'en',
      }).expect(409);
      expect(res.body.code).toBe('not_active');
    }
  });

  it('answers 404 for private, draft and unknown programs, even with the right hash', async () => {
    const hidden = await published({}, 'private');
    const draft = await draftProgram();
    const body = { contentSha256: hidden.version.contentSha256, locale: 'en' };
    for (const slug of [hidden.slug, draft.slug, 'no-such-program', '%00']) {
      await accept(slug, body).expect(404);
      await status(slug).expect(404);
    }
    await expect(submit(hidden.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('FR-06 AC2: no report without an acceptance of the current version', () => {
  it('needs the acceptance, and a new one after a new version', async () => {
    const { slug, id, version } = await published();
    const refused = { response: { code: 'safe_harbor_required' } };
    await expect(submit(id)).rejects.toMatchObject(refused);

    const v1 = { contentSha256: version.contentSha256, locale: 'en' };
    await accept(slug, v1).expect(200);
    expect((await submit(id)).version.row.id).toBe(version.id);

    const next = await publishNext(id);
    await expect(submit(id)).rejects.toMatchObject(refused);
    expect((await status(slug)).body).toMatchObject({
      accepted: false,
      current: { versionNo: 2 },
      lastAcceptedVersionNo: 1,
    });
    // The old page is still open in the browser: its hash no longer works.
    const stale = await accept(slug, v1).expect(409);
    expect(stale.body).toMatchObject({
      code: 'terms_changed',
      currentVersionNo: 2,
    });

    await accept(slug, {
      contentSha256: next.contentSha256,
      locale: 'en',
    }).expect(200);
    expect((await submit(id)).version.row.id).toBe(next.id);
    // Both acceptances stay as evidence.
    expect(await recordsOf(id)).toHaveLength(2);
  });

  it('refuses a program that takes no reports, even with an acceptance (FR-05 AC2)', async () => {
    const { slug, id, version } = await published();
    const body = { contentSha256: version.contentSha256, locale: 'en' };
    await accept(slug, body).expect(200);
    await repo.transaction((tx) => repo.setStatus(tx, id, 'paused'));
    await expect(submit(id)).rejects.toMatchObject({
      response: { code: 'not_active' },
    });

    const early = await published({
      startsAt: new Date(Date.now() + DAY),
      endsAt: null,
    });
    await accept(early.slug, {
      contentSha256: early.version.contentSha256,
      locale: 'en',
    }).expect(200);
    await expect(submit(early.id)).rejects.toMatchObject({
      response: { code: 'not_started' },
    });
  });
});
