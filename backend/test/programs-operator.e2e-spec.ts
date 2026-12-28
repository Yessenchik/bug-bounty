import { eq } from 'drizzle-orm';
import { vi } from 'vitest';
import { AuditLog } from '../src/audit/audit-log.service.js';
import { programs } from '../src/database/schema/index.js';
import { demoRewards, demoVersion } from '../src/programs/domain/fixtures.js';
import { programVersionHash } from '../src/programs/domain/program-version.js';
import { ProgramsRepository } from '../src/programs/programs.repository.js';
import { createTestApp, userWithRoles, type TestApp } from './helpers.js';

/** T16 step 4: operator API (FR-05 AC3 / AC4, FR-14, ADR 0005). */

let t: TestApp;
let operator: Awaited<ReturnType<typeof userWithRoles>>;
let organizationId: string;
let counter = 0;

beforeAll(async () => {
  t = await createTestApp();
  operator = await userWithRoles(t, ['operator']);
  const res = await call('post', '/organizations', {
    name: { en: 'Ministry of Digital Development', kk: 'Министрлік' },
  });
  expect(res.status).toBe(201);
  organizationId = res.body.id;
});
afterAll(async () => {
  await t.close();
});

function call(method: 'get' | 'post' | 'put', path: string, body?: object) {
  const req = t
    .http()
    [method](`/api${path}`)
    .set('Authorization', `Bearer ${operator.token}`);
  return body ? req.send(body) : req;
}

const draftBody = (overrides: Record<string, unknown> = {}) => ({
  ...demoVersion(),
  ...overrides,
});

const newSlug = () => `operator-api-${Date.now()}-${++counter}`;

async function create(draft: object = draftBody()): Promise<string> {
  const slug = newSlug();
  const res = await call('post', '/programs', { slug, organizationId, draft });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return slug;
}

async function createActive(): Promise<string> {
  const slug = await create();
  await call('post', `/programs/${slug}/publish`).expect(200);
  return slug;
}

async function programId(slug: string): Promise<string> {
  return (await t.app.get(ProgramsRepository).findBySlug(slug))!.id;
}

async function auditOf(slug: string) {
  const rows = await t.app
    .get(AuditLog)
    .list({ limit: 50, subjectId: await programId(slug) });
  return rows.reverse();
}

describe('organizations', () => {
  it('lists what was added', async () => {
    const res = await call('get', '/organizations').expect(200);
    expect(res.body).toContainEqual(
      expect.objectContaining({
        id: organizationId,
        name: { en: 'Ministry of Digital Development', kk: 'Министрлік' },
      }),
    );
  });

  it('answers 409 for a BIN that is already used, 400 for an invalid one', async () => {
    const bin = String(Date.now()).slice(-12).padStart(12, '0');
    const body = { name: { en: 'Agency' }, bin };
    await call('post', '/organizations', body).expect(201);
    await call('post', '/organizations', body).expect(409);
    await call('post', '/organizations', { ...body, bin: '123' }).expect(400);
    await call('post', '/organizations', { name: { en: ' ' } }).expect(400);
  });
});

describe('create and edit', () => {
  it('creates a program with version 1 as its draft', async () => {
    const slug = newSlug();
    const res = await call('post', '/programs', {
      slug,
      organizationId,
      visibility: 'private',
      draft: draftBody(),
    }).expect(201);
    expect(res.body.program).toMatchObject({
      slug,
      status: 'draft',
      visibility: 'private',
    });
    expect(res.body.draft).toMatchObject({
      versionNo: 1,
      publishedAt: null,
      contentSha256: null,
    });

    const read = await call('get', `/programs/${slug}/draft`).expect(200);
    expect(read.body.draft).toEqual(res.body.draft);
    expect(read.body.current).toBeNull();
  });

  it('answers 409 for a used slug and leaves no audit event behind', async () => {
    const slug = await create();
    await call('post', '/programs', {
      slug,
      organizationId,
      draft: draftBody(),
    }).expect(409);
    expect((await auditOf(slug)).map((e) => e.action)).toEqual([
      'program.created',
    ]);
  });

  it('answers 400 for an unknown organization', async () => {
    const res = await call('post', '/programs', {
      slug: newSlug(),
      organizationId: '7d1f1c2e-0000-4000-8000-000000000001',
      draft: draftBody(),
    }).expect(400);
    expect(res.body.issues[0]).toMatchObject({
      path: 'organizationId',
      code: 'not_found',
    });
  });

  it('answers 404 for a slug that does not exist or is not a slug', async () => {
    await call('get', '/programs/no-such-program/draft').expect(404);
    await call('get', '/programs/%00/draft').expect(404);
    await call('post', '/programs/no-such-program/publish').expect(404);
  });

  it('keeps an incomplete draft', async () => {
    const slug = await create(
      draftBody({ assets: [], rewards: [], rules: { en: '' } }),
    );
    const res = await call('get', `/programs/${slug}/draft`).expect(200);
    expect(res.body.draft).toMatchObject({ assets: [], rules: { en: '' } });
  });

  it('answers 400, never 500, for values the database would refuse', async () => {
    const slug = await create();
    const [wildcard, portal, admin] = demoVersion().assets;
    const [low] = demoRewards([1]);
    const bad: Record<string, unknown>[] = [
      { endsAt: '2026-01-01T00:00:00Z' },
      { startsAt: 'tomorrow' },
      { startsAt: '0001-01-01T00:00:00Z' },
      { assets: [wildcard, portal, { ...admin, tier: 1 }] },
      { rewards: [{ ...low, minTiyn: low.maxTiyn + 1 }] },
      { rewards: [low, low] },
      { rewards: [{ ...low, minTiyn: 0.5 }] },
      { allowedMethods: ['magic'] },
      { title: { en: 'x', de: 'Titel' } },
      { rules: { en: 'NUL \0 byte' } },
    ];
    for (const overrides of bad) {
      const res = await call(
        'put',
        `/programs/${slug}/draft`,
        draftBody(overrides),
      );
      expect(res.status, JSON.stringify(overrides)).toBe(400);
    }
  });

  it('accepts texts at the limit in three languages', async () => {
    const long = 'Ә'.repeat(50_000);
    const texts = { en: long, ru: long, kk: long };
    const slug = await create();
    await call(
      'put',
      `/programs/${slug}/draft`,
      draftBody({ rules: texts, safeHarbor: texts }),
    ).expect(200);
  });
});

describe('publish', () => {
  it('freezes the draft with its hash and makes the program active', async () => {
    const slug = await create();
    const res = await call('post', `/programs/${slug}/publish`).expect(200);
    expect(res.body.program.status).toBe('active');
    expect(res.body.version.contentSha256).toBe(
      programVersionHash(await programId(slug), 1, demoVersion()),
    );
    const read = await call('get', `/programs/${slug}/draft`).expect(200);
    expect(read.body.draft).toBeNull();
    expect(read.body.current).toEqual(res.body.version);
  });

  it('lists every problem of an invalid draft and publishes nothing', async () => {
    const slug = await create(draftBody({ assets: [], rules: { en: '' } }));
    const res = await call('post', `/programs/${slug}/publish`).expect(400);
    expect(res.body.issues).toEqual([
      { path: 'rules.en', code: 'required', message: 'required' },
      {
        path: 'assets',
        code: 'no_asset_in_scope',
        message: 'no_asset_in_scope',
      },
    ]);
    const read = await call('get', `/programs/${slug}/draft`).expect(200);
    expect(read.body.program.status).toBe('draft');
  });

  it('refuses a program that has already ended', async () => {
    const slug = await create(
      draftBody({
        startsAt: '2025-01-01T00:00:00Z',
        endsAt: '2025-02-01T00:00:00Z',
      }),
    );
    const res = await call('post', `/programs/${slug}/publish`).expect(400);
    expect(res.body.issues[0]).toMatchObject({
      path: 'endsAt',
      code: 'in_the_past',
    });
  });

  it('opens version 2, requires a change note, and leaves version 1 unchanged (FR-05 AC4)', async () => {
    const slug = await createActive();
    const url = `/programs/${slug}`;
    const v1 = (await call('get', `${url}/draft`)).body.current;

    const changed = draftBody({ rules: { en: 'New rules' } });
    const saved = await call('put', `${url}/draft`, changed).expect(200);
    expect(saved.body.draft.versionNo).toBe(2);
    // Until the publish, researchers still see version 1.
    expect((await call('get', `${url}/draft`)).body.current).toEqual(v1);

    const refused = await call('post', `${url}/publish`).expect(400);
    expect(refused.body.issues).toEqual([
      { path: 'changeNote', code: 'required', message: 'required' },
    ]);

    await call('put', `${url}/draft`, {
      ...changed,
      changeNote: 'Clearer rules',
    }).expect(200);
    const v2 = await call('post', `${url}/publish`).expect(200);
    expect(v2.body.version).toMatchObject({
      versionNo: 2,
      changeNote: 'Clearer rules',
    });
    expect(v2.body.version.contentSha256).not.toBe(v1.contentSha256);
    const old = await t.app.get(ProgramsRepository).loadVersion(v1.id);
    expect(old!.row.contentSha256).toBe(v1.contentSha256);
    expect(old!.content.rules).toEqual(v1.rules);
  });

  it('lets only one of several parallel publishes through', async () => {
    const slug = await create();
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        call('post', `/programs/${slug}/publish`).then((r) => r.status),
      ),
    );
    expect(results.sort()).toEqual([200, 409, 409, 409, 409]);
    const actions = (await auditOf(slug)).map((e) => e.action);
    expect(actions).toEqual(['program.created', 'program.version_published']);
  });
});

describe('lifecycle', () => {
  it('pauses and resumes, and stays paused after a publish', async () => {
    const slug = await createActive();
    const url = `/programs/${slug}`;
    await call('post', `${url}/resume`).expect(409);
    const paused = await call('post', `${url}/pause`).expect(200);
    expect(paused.body.program.status).toBe('paused');
    await call('post', `${url}/pause`).expect(409);

    await call(
      'put',
      `${url}/draft`,
      draftBody({ changeNote: 'Same scope, new round' }),
    ).expect(200);
    const published = await call('post', `${url}/publish`).expect(200);
    expect(published.body.program.status).toBe('paused');

    const resumed = await call('post', `${url}/resume`).expect(200);
    expect(resumed.body.program.status).toBe('active');
  });

  it('does not let a draft skip the publish', async () => {
    const slug = await create();
    for (const action of ['pause', 'resume'])
      await call('post', `/programs/${slug}/${action}`).expect(409);
    await call('post', `/programs/${slug}/close`, {
      reason: 'Never started',
    }).expect(409);
  });

  it('closes with a reason, and then nothing can change any more', async () => {
    const slug = await createActive();
    const url = `/programs/${slug}`;
    await call('post', `${url}/close`, {}).expect(400);
    const reason = { reason: 'Contract ended' };
    const closed = await call('post', `${url}/close`, reason).expect(200);
    expect(closed.body.program.status).toBe('closed');

    await call('put', `${url}/draft`, draftBody()).expect(409);
    await call('post', `${url}/publish`).expect(409);
    await call('post', `${url}/pause`).expect(409);
    await call('post', `${url}/resume`).expect(409);
    await call('post', `${url}/close`, reason).expect(409);
  });
});

describe('operator list', () => {
  it('shows drafts and private programs, with filter and paging', async () => {
    const slug = await create();
    const active = await createActive();
    const all = await call('get', '/operator/programs?limit=100').expect(200);
    expect(all.body.items).toContainEqual(
      expect.objectContaining({
        slug,
        title: demoVersion().title,
        currentVersionNo: null,
        draftVersionNo: 1,
        organization: expect.objectContaining({ id: organizationId }),
      }),
    );

    const drafts = await call(
      'get',
      '/operator/programs?status=draft&limit=100',
    ).expect(200);
    const slugs = drafts.body.items.map((p: { slug: string }) => p.slug);
    expect(slugs).toContain(slug);
    expect(slugs).not.toContain(active);

    const page = await call('get', '/operator/programs?limit=1&offset=1');
    expect(page.body.items).toHaveLength(1);
    expect(page.body.items[0].slug).toBe(all.body.items[1].slug);
    expect(page.body.total).toBe(all.body.total);
    await call('get', '/operator/programs?status=nope').expect(400);
  });
});

describe('audit log (FR-29)', () => {
  it('records every action with actor and details, and the chain stays valid', async () => {
    const slug = await createActive();
    const url = `/programs/${slug}`;
    await call('put', `${url}/draft`, draftBody()).expect(200);
    await call('post', `${url}/pause`).expect(200);
    await call('post', `${url}/resume`).expect(200);
    await call('post', `${url}/close`, { reason: 'Contract ended' });

    const events = await auditOf(slug);
    expect(events.map((e) => e.action)).toEqual([
      'program.created',
      'program.version_published',
      'program.draft_saved',
      'program.paused',
      'program.resumed',
      'program.closed',
    ]);
    for (const event of events)
      expect(event).toMatchObject({
        actorId: operator.user.id,
        subjectType: 'program',
        ip: expect.any(String),
      });
    expect(events[1].details).toMatchObject({
      slug,
      versionNo: 1,
      contentSha256: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(events[5].details).toMatchObject({
      from: 'active',
      reason: 'Contract ended',
    });
    expect((await t.app.get(AuditLog).verify()).valid).toBe(true);
  });

  it('undoes the change when the audit event cannot be written', async () => {
    const slug = await createActive();
    const append = vi
      .spyOn(t.app.get(AuditLog), 'append')
      .mockRejectedValueOnce(new Error('audit log down'));
    try {
      await call('post', `/programs/${slug}/pause`).expect(500);
    } finally {
      append.mockRestore();
    }
    const [row] = await t.db
      .select({ status: programs.status })
      .from(programs)
      .where(eq(programs.slug, slug));
    expect(row.status).toBe('active');
  });
});
