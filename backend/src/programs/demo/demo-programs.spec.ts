import { validateProgramVersion } from '../domain/program-version.js';
import { matchScope } from '../domain/scope.js';
import { demoPrograms } from './demo-programs.js';
import { assertSeedAllowed } from './seed-demo.js';

const programs = demoPrograms(new Date('2027-03-01T10:00:00Z'));

describe('demo programs', () => {
  it.each(programs.flatMap((p) => p.versions.map((v) => [p.slug, v] as const)))(
    '%s passes the publish rules',
    (_slug, version) => {
      expect(validateProgramVersion(version.content)).toEqual([]);
    },
  );

  it('uses only reserved hosts and addresses', () => {
    for (const { versions } of programs)
      for (const { content } of versions)
        for (const { type, identifier } of content.assets) {
          if (type === 'web' || type === 'api')
            expect(new URL(identifier).hostname).toMatch(/\.test$/);
          else if (type === 'ip_range')
            expect(identifier).toMatch(/^203\.0\.113\./);
          else expect(identifier).toMatch(/^\*\..*\.test$|^test\./);
        }
  });

  it('keeps the admin portal and the internal API out of scope', () => {
    const scope = (slug: string) =>
      programs.find((p) => p.slug === slug)!.versions.at(-1)!.content.assets;
    expect(
      matchScope('https://admin.egov.test/login', scope('egov-portal')).inScope,
    ).toBe(false);
    expect(
      matchScope(
        'https://api.opendata.test/internal/users',
        scope('open-data-api'),
      ).inScope,
    ).toBe(false);
    expect(
      matchScope('https://api.opendata.test/v1/x', scope('open-data-api'))
        .inScope,
    ).toBe(true);
  });
});

describe('assertSeedAllowed', () => {
  it('refuses production without the flag', () => {
    expect(() => assertSeedAllowed('production', [])).toThrow(
      '--allow-production',
    );
  });
  it.each([
    ['production', ['--allow-production']],
    ['development', []],
    [undefined, []],
  ])('allows %s with %j', (nodeEnv, args) => {
    expect(() => assertSeedAllowed(nodeEnv, args)).not.toThrow();
  });
});
