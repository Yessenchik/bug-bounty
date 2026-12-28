import { demoRewards, demoVersion } from '../src/programs/domain/fixtures.js';
import type { ProgramStatus } from '../src/programs/domain/program-status.js';
import {
  ProgramsRepository,
  type VersionContent,
} from '../src/programs/programs.repository.js';
import { createTestApp, userWithRoles, type TestApp } from './helpers.js';

/** T16 step 5: public catalog (FR-05 AC1, AC2, AC4, FR-14 AC1, FR-34 AC1). No request logs in. */

const DAY = 86_400_000;
const running = {
  startsAt: new Date(Date.now() - DAY),
  endsAt: new Date(Date.now() + DAY),
};

let t: TestApp;
let repo: ProgramsRepository;
let operatorId: string;
let organizationId: string;
let counter = 0;

beforeAll(async () => {
  t = await createTestApp();
  repo = t.app.get(ProgramsRepository);
  operatorId = (await userWithRoles(t, ['operator'])).user.id;
  organizationId = (
    await repo.createOrganization({ en: 'Demo ministry', kk: 'Министрлік' })
  ).id;
});
afterAll(async () => {
  await t.close();
});

const guest = (path: string) => t.http().get(`/api${path}`);

async function draftProgram(
  content: Partial<VersionContent> = {},
  visibility: 'public' | 'private' = 'public',
) {
  const { program } = await repo.createProgram({
    slug: `catalog-${Date.now()}-${++counter}`,
    organizationId,
    visibility,
    createdBy: operatorId,
    draft: demoVersion({ ...running, ...content }),
  });
  return program;
}

function publish(id: string, status: ProgramStatus = 'active') {
  return repo.transaction(async (tx) => {
    await repo.lockProgram(tx, id);
    return repo.publishDraft(tx, id, operatorId, new Date(), status);
  });
}

async function published(...args: Parameters<typeof draftProgram>) {
  const program = await draftProgram(...args);
  await publish(program.id);
  return program;
}

async function listedSlugs(query = ''): Promise<string[]> {
  const res = await guest(`/programs?limit=50${query}`).expect(200);
  return res.body.items.map((p: { slug: string }) => p.slug);
}

describe('FR-05 AC1: a guest sees programs, scope and rewards without login', () => {
  it('lists an active program with asset types and reward range', async () => {
    const { slug } = await published();
    const res = await guest('/programs?limit=50').expect(200);
    const card = res.body.items.find((p: { slug: string }) => p.slug === slug);
    expect(card).toMatchObject({
      status: 'active',
      title: { value: 'eGov portal', locale: 'en', fallback: false },
      organization: { name: { value: 'Demo ministry' } },
      intake: { open: true },
      assetTypes: ['web', 'wildcard'],
      rewardRange: { minTiyn: 500_000, maxTiyn: 300_000_000 },
      versionNo: 1,
    });
  });

  it('shows scope, exclusions, rules, rewards and the hash of one program', async () => {
    const program = await draftProgram();
    const version = (await publish(program.id))!;
    const { body } = await guest(`/programs/${program.slug}`).expect(200);
    expect(body.assets).toEqual(demoVersion().assets);
    expect(body.rewards).toEqual(demoRewards([1, 2]));
    expect(body.allowedMethods).toEqual([
      'manual_testing',
      'automated_scanning',
    ]);
    // The program's own list plus what is always forbidden.
    expect(body.forbiddenMethods).toEqual(
      expect.arrayContaining(['brute_force', 'denial_of_service']),
    );
    expect(body.safeHarbor.value).toBe(demoVersion().safeHarbor.en);
    expect(body.contentSha256).toBe(version.row.contentSha256);
  });

  it('exposes no staff or internal ids', async () => {
    const { slug, id } = await published();
    for (const path of [`/programs/${slug}`, `/programs/${slug}/versions`]) {
      const { text } = await guest(path).expect(200);
      for (const secret of [operatorId, organizationId, id])
        expect(text).not.toContain(secret);
    }
  });

  it('filters by the type of an in-scope asset, and pages', async () => {
    const [, , excluded] = demoVersion().assets;
    const app = await published({
      assets: [
        {
          ...demoVersion().assets[1],
          type: 'android',
          identifier: 'kz.egov.app',
        },
        excluded, // a web asset, but out of scope
      ],
    });
    const web = await published();
    expect(await listedSlugs('&assetType=android')).toContain(app.slug);
    expect(await listedSlugs('&assetType=android')).not.toContain(web.slug);
    expect(await listedSlugs('&assetType=web')).not.toContain(app.slug);

    const all = await listedSlugs();
    const page = await guest('/programs?limit=1&offset=1').expect(200);
    expect(page.body.items.map((p: { slug: string }) => p.slug)).toEqual([
      all[1],
    ]);
    expect(page.body.total).toBeGreaterThanOrEqual(2);
    for (const bad of ['assetType=nope', 'limit=51', 'offset=-1', 'lang=de'])
      await guest(`/programs?${bad}`).expect(400);
  });
});

describe('languages', () => {
  it('serves ?lang, else Accept-Language, else English, and marks a fallback', async () => {
    const { slug } = await published();
    const url = `/programs/${slug}`;
    const kk = (await guest(`${url}?lang=kk`).expect(200)).body;
    expect(kk.title).toEqual({
      value: 'eGov порталы',
      locale: 'kk',
      fallback: false,
    });
    expect(kk.organization.name.value).toBe('Министрлік');
    expect(kk.rules).toMatchObject({ locale: 'en', fallback: true });

    const ru = await guest(url).set('Accept-Language', 'ru-KZ,ru;q=0.9');
    expect(ru.body.title.locale).toBe('ru');
    expect(ru.headers.vary).toContain('Accept-Language');
    const wins = await guest(`${url}?lang=kk`).set('Accept-Language', 'ru');
    expect(wins.body.title.locale).toBe('kk');
    expect((await guest(url)).body.title.locale).toBe('en');
    // The hash covers all languages, so it is the same in each of them.
    expect(kk.contentSha256).toBe(ru.body.contentSha256);
  });
});

describe('FR-05 AC2: programs that take no reports say why', () => {
  it.each([
    ['not_started', { startsAt: new Date(Date.now() + DAY), endsAt: null }],
    [
      'ended',
      {
        startsAt: new Date(Date.now() - 2 * DAY),
        endsAt: new Date(Date.now() - DAY),
      },
    ],
  ])('%s', async (reason, dates) => {
    const { slug } = await published(dates);
    const { body } = await guest(`/programs/${slug}`).expect(200);
    expect(body.intake).toEqual({ open: false, reason });
    expect(await listedSlugs()).toContain(slug);
  });

  it.each(['paused', 'closed'] as const)(
    'a %s program leaves the list, but its page still works',
    async (status) => {
      const { slug, id } = await published();
      await repo.transaction((tx) => repo.setStatus(tx, id, status));
      expect(await listedSlugs()).not.toContain(slug);
      const { body } = await guest(`/programs/${slug}`).expect(200);
      expect(body).toMatchObject({
        status,
        intake: { open: false, reason: 'not_active' },
      });
    },
  );
});

describe('FR-05 AC4: change history', () => {
  it('lists published versions newest first, and never the draft', async () => {
    const { slug, id } = await published();
    const next = demoVersion({ ...running, rules: { en: 'New rules' } });
    await repo.saveDraft(id, next, 'Clearer rules');

    const before = await guest(`/programs/${slug}/versions`).expect(200);
    expect(before.body.items).toHaveLength(1);
    // The draft (version 2) can't be read by its number either.
    await guest(`/programs/${slug}?version=2`).expect(404);
    const page = await guest(`/programs/${slug}`).expect(200);
    expect(page.body.rules.value).toBe(demoVersion().rules.en);

    await publish(id);
    const after = await guest(`/programs/${slug}/versions`).expect(200);
    expect(after.body.items).toMatchObject([
      { versionNo: 2, changeNote: 'Clearer rules', current: true },
      { versionNo: 1, changeNote: null, current: false },
    ]);
    const updated = await guest(`/programs/${slug}`).expect(200);
    expect(updated.body.rules.value).toBe('New rules');
    expect(updated.body).toMatchObject({
      current: true,
      contentSha256: after.body.items[0].contentSha256,
    });

    const old = await guest(`/programs/${slug}?version=1`).expect(200);
    expect(old.body).toMatchObject({
      versionNo: 1,
      current: false,
      rules: { value: demoVersion().rules.en },
      contentSha256: after.body.items[1].contentSha256,
    });
    await guest(`/programs/${slug}?version=3`).expect(404);
    await guest(`/programs/${slug}?version=0`).expect(400);
  });
});

describe('FR-34 AC1: hidden programs look like programs that do not exist', () => {
  it('answers the same 404 for private, draft, unknown and malformed slugs', async () => {
    const hidden = await published({}, 'private');
    const draft = await draftProgram();
    const slugs = [hidden.slug, draft.slug, 'no-such-program', '%00'];
    for (const slug of slugs) {
      for (const path of [
        `/programs/${slug}`,
        `/programs/${slug}?version=1`,
        `/programs/${slug}/versions`,
      ]) {
        const res = await guest(path).expect(404);
        expect(res.body.message).toBe('Program not found');
      }
    }
    const listed = await listedSlugs();
    expect(listed).not.toContain(hidden.slug);
    expect(listed).not.toContain(draft.slug);
  });
});
