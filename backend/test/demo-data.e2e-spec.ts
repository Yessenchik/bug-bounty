import { and, eq, inArray } from 'drizzle-orm';
import {
  auditLog,
  organizations,
  programs,
} from '../src/database/schema/index.js';
import { seedDemoPrograms } from '../src/programs/demo/seed-demo.js';
import { validateProgramVersion } from '../src/programs/domain/program-version.js';
import {
  acceptSafeHarborExample,
  closeProgramExample,
  createOrganizationExample,
  createProgramExample,
} from '../src/programs/programs.examples.js';
import { ProgramsRepository } from '../src/programs/programs.repository.js';
import {
  acceptSafeHarborSchema,
  closeProgramSchema,
  createOrganizationSchema,
  createProgramSchema,
} from '../src/programs/programs.schemas.js';
import { ProgramsService } from '../src/programs/programs.service.js';
import { createTestApp, type TestApp } from './helpers.js';

/** T16 step 7: demo data and Swagger examples. */

const SLUGS = ['egov-portal', 'open-data-api', 'mgov-mobile-app'];

let t: TestApp;
const seed = () =>
  seedDemoPrograms(t.app.get(ProgramsService), t.app.get(ProgramsRepository));
const guest = (path: string) => t.http().get(`/api${path}`).expect(200);

async function counts() {
  const rows = await t.db
    .select()
    .from(programs)
    .where(inArray(programs.slug, SLUGS));
  const published = await t.db
    .select()
    .from(auditLog)
    .where(
      and(
        eq(auditLog.action, 'program.version_published'),
        inArray(
          auditLog.subjectId,
          rows.map((r) => r.id),
        ),
      ),
    );
  const agencies = (await t.db.select().from(organizations)).filter((o) =>
    ['Demo Digital Services Agency', 'Demo Ministry of Open Data'].includes(
      o.name.en,
    ),
  );
  return {
    programs: rows.length,
    publishEvents: published.length,
    actors: new Set(published.map((e) => e.actorId)),
    organizations: agencies.length,
  };
}

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.close();
});

describe('demo data', () => {
  it('creates everything once, and a second run changes nothing', async () => {
    expect(await seed()).toEqual({ created: SLUGS, skipped: [] });
    const first = await counts();
    expect(first).toEqual({
      programs: 3,
      publishEvents: 4,
      actors: new Set([null]),
      organizations: 2,
    });

    expect(await seed()).toEqual({ created: [], skipped: SLUGS });
    expect(await counts()).toEqual(first);
  });

  it('shows the programs in the catalog', async () => {
    const { items } = (await guest('/programs?limit=50')).body;
    const card = (slug: string) =>
      items.find((p: { slug: string }) => p.slug === slug);
    expect(card('egov-portal')).toMatchObject({
      intake: { open: true },
      rewardRange: { maxTiyn: 300_000_000 },
    });
    expect(card('open-data-api')).toMatchObject({ intake: { open: true } });
    expect(card('mgov-mobile-app')).toMatchObject({
      intake: { open: false, reason: 'not_started' },
    });
  });

  it('keeps the change history of the eGov portal', async () => {
    const { body } = await guest('/programs/egov-portal/versions');
    expect(JSON.stringify(body)).toContain('Added the public API');
    expect(
      (await guest('/programs/egov-portal?version=1')).body.contentSha256,
    ).not.toBe((await guest('/programs/egov-portal')).body.contentSha256);
  });

  it('serves Russian and Kazakh, and falls back to English', async () => {
    const ru = (await guest('/programs/egov-portal?lang=ru')).body;
    expect(ru.title).toMatchObject({ locale: 'ru', fallback: false });
    const kk = (await guest('/programs/mgov-mobile-app?lang=kk')).body;
    expect(kk.title).toMatchObject({ locale: 'kk', fallback: false });
    expect(kk.safeHarbor).toMatchObject({ locale: 'en', fallback: true });
  });
});

describe('Swagger examples', () => {
  it('pass the request validation, and the draft can be published', () => {
    const { draft } = createProgramSchema.parse(createProgramExample);
    expect(validateProgramVersion(draft)).toEqual([]);
    createOrganizationSchema.parse(createOrganizationExample);
    closeProgramSchema.parse(closeProgramExample);
    acceptSafeHarborSchema.parse(acceptSafeHarborExample);
  });

  it('are in the OpenAPI document', async () => {
    const { paths } = (await guest('/docs-json')).body;
    const example = (path: string, method: string) =>
      paths[path][method].requestBody.content['application/json'].schema
        .example;
    expect(example('/api/programs', 'post').slug).toBe('tax-portal');
    for (const [path, method] of [
      ['/api/programs/{slug}/draft', 'put'],
      ['/api/programs/{slug}/close', 'post'],
      ['/api/programs/{slug}/safe-harbor', 'post'],
      ['/api/organizations', 'post'],
    ])
      expect(example(path, method)).toBeDefined();
  });
});
