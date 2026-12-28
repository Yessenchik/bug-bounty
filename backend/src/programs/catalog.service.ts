import { Injectable, NotFoundException } from '@nestjs/common';
import { resolveText, type Locale } from './domain/locales.js';
import { canReceiveReports } from './domain/program-status.js';
import { payableRange } from './domain/program-version.js';
import { effectiveForbidden } from './domain/test-methods.js';
import {
  ProgramsRepository,
  type PublishedProgram,
} from './programs.repository.js';
import { SLUG_PATTERN, type CatalogQuery } from './programs.schemas.js';

/**
 * What a guest sees before registering (FR-05 AC1, FR-14 AC1). The views list their fields one
 * by one: staff ids, private programs and drafts must never reach a public response.
 */
@Injectable()
export class CatalogService {
  constructor(private readonly programs: ProgramsRepository) {}

  async list(query: CatalogQuery, locale: Locale) {
    const { items, total } = await this.programs.listCatalog(query);
    const now = new Date();
    return {
      items: items.map((p) => toCard(p, locale, now)),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  /** The current version, or an older one: researchers can reread what they accepted. */
  async get(slug: string, versionNo: number | undefined, locale: Locale) {
    const found = await this.require(slug);
    const version =
      versionNo === undefined || versionNo === found.version.row.versionNo
        ? found.version
        : await this.programs.findPublishedVersion(found.program.id, versionNo);
    if (!version) throw new NotFoundException('Version not found');
    const { row, content } = version;
    const now = new Date();
    return {
      ...toCard({ ...found, version }, locale, now),
      current: row.id === found.program.currentVersionId,
      // Reports always go to the current version, so its dates decide, also on an old page.
      intake: canReceiveReports(
        found.program.status,
        found.version.content,
        now,
      ),
      rules: resolveText(content.rules, locale),
      safeHarbor: resolveText(content.safeHarbor, locale),
      allowedMethods: content.allowedMethods,
      forbiddenMethods: effectiveForbidden(content.forbiddenMethods),
      assets: content.assets.map((a) => ({
        ...a,
        instructions: a.instructions && resolveText(a.instructions, locale),
      })),
      rewards: content.rewards,
      // Sent back when accepting the Safe Harbor terms: proves which text was shown.
      contentSha256: row.contentSha256,
    };
  }

  async versions(slug: string) {
    const { program } = await this.require(slug);
    const rows = await this.programs.listPublishedVersions(program.id);
    return {
      items: rows.map((v) => ({
        versionNo: v.versionNo,
        publishedAt: v.publishedAt,
        changeNote: v.changeNote,
        contentSha256: v.contentSha256,
        current: v.id === program.currentVersionId,
      })),
    };
  }

  /** The same 404 for unknown, private and never published programs (FR-34 AC1). */
  private async require(slug: string): Promise<PublishedProgram> {
    const found = SLUG_PATTERN.test(slug)
      ? await this.programs.findPublic(slug)
      : null;
    if (!found) throw new NotFoundException('Program not found');
    return found;
  }
}

function toCard(
  { program, organization, version }: PublishedProgram,
  locale: Locale,
  now: Date,
) {
  const { row, content } = version;
  const inScope = content.assets.filter((a) => a.inScope);
  return {
    slug: program.slug,
    organization: { name: resolveText(organization.name, locale) },
    status: program.status,
    title: resolveText(content.title, locale),
    summary: resolveText(content.summary, locale),
    startsAt: content.startsAt,
    endsAt: content.endsAt,
    /** Whether reports are accepted now, and if not, why (FR-05 AC2). */
    intake: canReceiveReports(program.status, content, now),
    assetTypes: [...new Set(inScope.map((a) => a.type))].sort(),
    rewardRange: payableRange(content),
    versionNo: row.versionNo,
    publishedAt: row.publishedAt,
  };
}
