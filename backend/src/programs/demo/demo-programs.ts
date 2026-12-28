import { demoRewards } from '../domain/fixtures.js';
import type { LocalizedText } from '../domain/locales.js';
import type {
  ProgramVersionContent,
  VersionAsset,
} from '../domain/program-version.js';
import { ALWAYS_FORBIDDEN } from '../domain/test-methods.js';
import { DEMO_RULES, DEMO_SAFE_HARBOR } from './demo-texts.js';

/** A version to publish. `changeNote` is required from the second one on. */
export interface DemoVersion {
  content: ProgramVersionContent;
  changeNote: string | null;
}

export interface DemoProgram {
  slug: string;
  organization: LocalizedText;
  /** Published in this order, so the last one is the current version. */
  versions: DemoVersion[];
}

const DAY = 86_400_000;

const AGENCY: LocalizedText = {
  en: 'Demo Digital Services Agency',
  ru: 'Демо-агентство цифровых услуг',
  kk: 'Цифрлық қызметтер демо-агенттігі',
};
const MINISTRY: LocalizedText = {
  en: 'Demo Ministry of Open Data',
  ru: 'Демо-министерство открытых данных',
  kk: 'Ашық деректер демо-министрлігі',
};

const asset = (
  type: VersionAsset['type'],
  identifier: string,
  rest: Partial<VersionAsset> = {},
): VersionAsset => ({
  type,
  identifier,
  inScope: true,
  tier: null,
  maxSeverity: null,
  instructions: null,
  ...rest,
});

/**
 * Three demo programs that show the main cases of the catalog: two versions with a change
 * history, IP ranges with a severity cap, and a program that hasn't started yet. Every host is
 * on the reserved `.test` domain and the IP range is reserved for documentation (RFC 5737), so
 * nobody can test a real system by mistake.
 */
export function demoPrograms(now: Date): DemoProgram[] {
  const day = (offset: number) =>
    new Date(Math.floor(now.getTime() / DAY) * DAY + offset * DAY);
  const policy = {
    rules: DEMO_RULES,
    safeHarbor: DEMO_SAFE_HARBOR,
    forbiddenMethods: [...ALWAYS_FORBIDDEN, 'brute_force' as const],
  };

  const portal: ProgramVersionContent = {
    ...policy,
    title: {
      en: 'eGov citizen portal',
      ru: 'Портал eGov для граждан',
      kk: 'Азаматтарға арналған eGov порталы',
    },
    summary: {
      en: 'Public services portal: sign-in, applications and certificates.',
      ru: 'Портал государственных услуг: вход, заявления и справки.',
      kk: 'Мемлекеттік қызметтер порталы: кіру, өтініштер және анықтамалар.',
    },
    allowedMethods: [
      'manual_testing',
      'automated_scanning',
      'authenticated_testing',
    ],
    startsAt: day(0),
    endsAt: day(365),
    assets: [
      asset('web', 'https://portal.egov.test', {
        tier: 1,
        instructions: {
          en: 'Register your own test account. Keep scanners below 5 requests per second.',
          ru: 'Зарегистрируйте собственную тестовую учётную запись. Сканеры: не более 5 запросов в секунду.',
          kk: 'Өз тест тіркелгіңізді ашыңыз. Сканерлер: секундына 5 сұраудан аспасын.',
        },
      }),
      asset('wildcard', '*.egov.test', { tier: 2 }),
      asset('web', 'https://admin.egov.test', { inScope: false }),
    ],
    rewards: demoRewards([1, 2]),
  };

  return [
    {
      slug: 'egov-portal',
      organization: AGENCY,
      versions: [
        { content: portal, changeNote: null },
        {
          content: {
            ...portal,
            assets: [
              ...portal.assets,
              asset('api', 'https://api.egov.test/v2', { tier: 1 }),
            ],
          },
          changeNote:
            'Added the public API https://api.egov.test/v2 to tier 1.',
        },
      ],
    },
    {
      slug: 'open-data-api',
      organization: MINISTRY,
      versions: [
        {
          changeNote: null,
          content: {
            ...policy,
            title: {
              en: 'Open data REST API',
              ru: 'REST API открытых данных',
              kk: 'Ашық деректердің REST API-і',
            },
            summary: {
              en: 'The ministry API for public registers, and the servers behind it.',
              ru: 'API министерства для открытых реестров и серверы, на которых он работает.',
              kk: 'Ашық тізілімдерге арналған министрлік API-і және оның серверлері.',
            },
            allowedMethods: ['manual_testing', 'automated_scanning'],
            startsAt: day(0),
            endsAt: null,
            assets: [
              asset('api', 'https://api.opendata.test/v1', { tier: 1 }),
              asset('ip_range', '203.0.113.0/24', {
                tier: 2,
                maxSeverity: 'high',
              }),
              asset('api', 'https://api.opendata.test/internal', {
                inScope: false,
              }),
            ],
            rewards: demoRewards([1, 2]),
          },
        },
      ],
    },
    {
      slug: 'mgov-mobile-app',
      organization: AGENCY,
      versions: [
        {
          changeNote: null,
          content: {
            ...policy,
            // No Kazakh policy yet: shows the fallback to English.
            rules: { en: DEMO_RULES.en, ru: DEMO_RULES.ru },
            safeHarbor: { en: DEMO_SAFE_HARBOR.en, ru: DEMO_SAFE_HARBOR.ru },
            title: {
              en: 'mGov mobile app',
              ru: 'Мобильное приложение mGov',
              kk: 'mGov мобильді қосымшасы',
            },
            summary: {
              en: 'Android and iOS app for public services.',
              ru: 'Приложение государственных услуг для Android и iOS.',
              kk: 'Android және iOS үшін мемлекеттік қызметтер қосымшасы.',
            },
            allowedMethods: ['manual_testing', 'authenticated_testing'],
            startsAt: day(30),
            endsAt: day(210),
            assets: [
              asset('android', 'test.mgov.app', { tier: 2 }),
              asset('ios', 'test.mgov.app', { tier: 2 }),
              asset('api', 'https://push.mgov.test', { tier: 3 }),
              asset('web', 'https://staging.mgov.test', {
                instructions: {
                  en: 'Staging server: reports are welcome, but no reward is paid.',
                  ru: 'Тестовый сервер: отчёты принимаются, но вознаграждение не выплачивается.',
                  kk: 'Тест сервері: есептер қабылданады, бірақ сыйақы төленбейді.',
                },
              }),
            ],
            rewards: demoRewards([2, 3]),
          },
        },
      ],
    },
  ];
}
