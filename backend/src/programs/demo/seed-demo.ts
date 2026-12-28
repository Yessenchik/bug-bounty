import type { LocalizedText } from '../domain/locales.js';
import type { ProgramsRepository } from '../programs.repository.js';
import type { Actor, ProgramsService } from '../programs.service.js';
import { demoPrograms } from './demo-programs.js';

export const ALLOW_PRODUCTION_FLAG = '--allow-production';

/** Demo programs in a real catalog would mislead researchers, so production needs a flag. */
export function assertSeedAllowed(
  nodeEnv: string | undefined,
  args: readonly string[],
): void {
  if (nodeEnv === 'production' && !args.includes(ALLOW_PRODUCTION_FLAG)) {
    throw new Error(
      `NODE_ENV is "production". Demo programs would appear in the public catalog. ` +
        `If this is a local stack, add ${ALLOW_PRODUCTION_FLAG}.`,
    );
  }
}

export interface SeedResult {
  created: string[];
  /** Slugs that were there already. They are left exactly as they are. */
  skipped: string[];
}

/**
 * Creates and publishes the demo programs. Goes through ProgramsService, so the publish rules,
 * the version hash and the audit log work as for a real operator; the actor is the system.
 * Safe to run again: a program whose slug exists is skipped.
 */
export async function seedDemoPrograms(
  service: ProgramsService,
  repository: ProgramsRepository,
  now = new Date(),
): Promise<SeedResult> {
  const actor: Actor = { id: null, ip: null };
  const result: SeedResult = { created: [], skipped: [] };

  for (const { slug, organization, versions } of demoPrograms(now)) {
    if (await repository.findBySlug(slug)) {
      result.skipped.push(slug);
      continue;
    }
    const [first, ...later] = versions;
    await service.create(actor, {
      slug,
      organizationId: await organizationId(service, actor, organization),
      visibility: 'public',
      draft: { ...first.content, changeNote: first.changeNote },
    });
    await service.publish(actor, slug);
    for (const { content, changeNote } of later) {
      await service.saveDraft(actor, slug, { ...content, changeNote });
      await service.publish(actor, slug);
    }
    result.created.push(slug);
  }
  return result;
}

/** Demo organizations have no BIN, so the English name identifies them. */
async function organizationId(
  service: ProgramsService,
  actor: Actor,
  name: LocalizedText,
): Promise<string> {
  const existing = (await service.listOrganizations()).find(
    (o) => o.name.en === name.en,
  );
  return (
    existing ?? (await service.createOrganization(actor, { name, bin: null }))
  ).id;
}
