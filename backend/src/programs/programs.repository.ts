import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  isNotNull,
  isNull,
  max,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DB, type Database } from '../database/database.module.js';
import {
  organizations,
  programAssets,
  programRewards,
  programs,
  programVersions,
  safeHarborAcceptances,
  type OrganizationRow,
  type ProgramRow,
  type ProgramVersionRow,
  type SafeHarborAcceptanceRow,
} from '../database/schema/index.js';
import type { Locale, LocalizedText } from './domain/locales.js';
import {
  programVersionHash,
  type ProgramVersionContent,
} from './domain/program-version.js';
import { isTier, type Tier } from './domain/reward-matrix.js';
import type { AssetType } from './domain/scope.js';

/** A transaction handle, or the database itself. */
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Executor = Database | Tx;

export type VersionContent = ProgramVersionContent;

export interface LoadedVersion {
  row: ProgramVersionRow;
  content: VersionContent;
}

export interface PublishedProgram {
  program: ProgramRow;
  organization: OrganizationRow;
  version: LoadedVersion;
}

export interface NewProgram {
  slug: string;
  organizationId: string;
  visibility: 'public' | 'private';
  createdBy: string | null;
  draft: VersionContent;
  changeNote?: string | null;
}

export interface NewAcceptance {
  userId: string;
  programId: string;
  programVersionId: string;
  contentSha256: string;
  locale: Locale;
  ip: string | null;
  userAgent: string | null;
}

/**
 * Database access for programs, versions, scope, rewards and Safe Harbor acceptances.
 * No business rules: validation (validateProgramVersion), permissions and audit events are
 * the service's job. The database itself refuses to change a published version (migration 0002).
 */
@Injectable()
export class ProgramsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Runs `work` in one transaction, so a service can add its audit event to it. */
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }

  async createOrganization(
    name: LocalizedText,
    bin: string | null = null,
    tx: Executor = this.db,
  ): Promise<OrganizationRow> {
    const [row] = await tx
      .insert(organizations)
      .values({ name, bin })
      .returning();
    return row;
  }

  async listOrganizations(): Promise<OrganizationRow[]> {
    return this.db
      .select()
      .from(organizations)
      .orderBy(asc(organizations.createdAt), asc(organizations.id));
  }

  async organizationExists(
    id: string,
    tx: Executor = this.db,
  ): Promise<boolean> {
    const rows = await tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.id, id));
    return rows.length > 0;
  }

  /**
   * All programs for the operator, newest first, with the title of the published version
   * (or of the draft before the first publish) and the number of an open draft.
   */
  async listPrograms(filter: {
    status?: ProgramRow['status'];
    limit: number;
    offset: number;
  }) {
    const where = filter.status
      ? eq(programs.status, filter.status)
      : undefined;
    const current = alias(programVersions, 'current_version');
    const draft = alias(programVersions, 'draft_version');
    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({
          id: programs.id,
          slug: programs.slug,
          status: programs.status,
          visibility: programs.visibility,
          organization: { id: organizations.id, name: organizations.name },
          currentTitle: current.title,
          currentVersionNo: current.versionNo,
          draftTitle: draft.title,
          draftVersionNo: draft.versionNo,
          createdAt: programs.createdAt,
        })
        .from(programs)
        .innerJoin(organizations, eq(organizations.id, programs.organizationId))
        .leftJoin(current, eq(current.id, programs.currentVersionId))
        .leftJoin(
          draft,
          and(eq(draft.programId, programs.id), isNull(draft.publishedAt)),
        )
        .where(where)
        .orderBy(desc(programs.createdAt), desc(programs.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ total: count() }).from(programs).where(where),
    ]);
    const items = rows.map(({ currentTitle, draftTitle, ...row }) => ({
      ...row,
      title: currentTitle ?? draftTitle,
    }));
    return { items, total };
  }

  /**
   * The public catalog: active public programs with their current version, newest first.
   * Private, draft, paused and closed programs are left out here, in one place.
   */
  async listCatalog(filter: {
    assetType?: AssetType;
    limit: number;
    offset: number;
  }): Promise<{ items: PublishedProgram[]; total: number }> {
    const where = and(
      eq(programs.visibility, 'public'),
      eq(programs.status, 'active'),
      filter.assetType
        ? exists(
            this.db
              .select({ id: programAssets.id })
              .from(programAssets)
              .where(
                and(
                  eq(programAssets.versionId, programs.currentVersionId),
                  eq(programAssets.inScope, true),
                  eq(programAssets.type, filter.assetType),
                ),
              ),
          )
        : undefined,
    );
    const [rows, [{ total }]] = await Promise.all([
      this.publishedPrograms()
        .where(where)
        .orderBy(desc(programs.createdAt), desc(programs.id))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db.select({ total: count() }).from(programs).where(where),
    ]);
    const items = await Promise.all(rows.map((r) => this.withContent(r)));
    return { items, total };
  }

  /**
   * A public program that was published at least once, in any status, so links to a paused
   * or closed program keep working. Null for private programs and for drafts.
   */
  async findPublic(slug: string): Promise<PublishedProgram | null> {
    const [row] = await this.publishedPrograms().where(
      and(eq(programs.slug, slug), eq(programs.visibility, 'public')),
    );
    return row ? this.withContent(row) : null;
  }

  /** Creates the program (status draft) with version 1 as its draft. */
  async createProgram(
    data: NewProgram,
    tx?: Tx,
  ): Promise<{ program: ProgramRow; draft: LoadedVersion }> {
    const run = async (t: Tx) => {
      const [program] = await t
        .insert(programs)
        .values({
          slug: data.slug,
          organizationId: data.organizationId,
          visibility: data.visibility,
          createdBy: data.createdBy,
        })
        .returning();
      const draft = await this.insertVersion(
        t,
        program.id,
        1,
        data.draft,
        data.changeNote ?? null,
      );
      return { program, draft };
    };
    return tx ? run(tx) : this.db.transaction(run);
  }

  async findBySlug(
    slug: string,
    tx: Executor = this.db,
  ): Promise<ProgramRow | null> {
    const [row] = await tx
      .select()
      .from(programs)
      .where(eq(programs.slug, slug));
    return row ?? null;
  }

  /** Locks the program row until the end of the transaction (publish, status changes). */
  async lockProgram(tx: Tx, programId: string): Promise<ProgramRow | null> {
    const [row] = await tx
      .select()
      .from(programs)
      .where(eq(programs.id, programId))
      .for('update');
    return row ?? null;
  }

  async findDraft(
    programId: string,
    tx: Executor = this.db,
  ): Promise<LoadedVersion | null> {
    const [row] = await tx
      .select()
      .from(programVersions)
      .where(
        and(
          eq(programVersions.programId, programId),
          isNull(programVersions.publishedAt),
        ),
      );
    return row ? { row, content: await this.loadContent(tx, row) } : null;
  }

  /**
   * Replaces the draft's content, or opens a new draft (next version number) when there is
   * none, e.g. after a publish.
   */
  async saveDraft(
    programId: string,
    content: VersionContent,
    changeNote: string | null,
    tx?: Tx,
  ): Promise<LoadedVersion> {
    const run = async (t: Tx) => {
      const [existing] = await t
        .select({
          id: programVersions.id,
          versionNo: programVersions.versionNo,
        })
        .from(programVersions)
        .where(
          and(
            eq(programVersions.programId, programId),
            isNull(programVersions.publishedAt),
          ),
        )
        .for('update');
      if (!existing) {
        const [{ last }] = await t
          .select({ last: max(programVersions.versionNo) })
          .from(programVersions)
          .where(eq(programVersions.programId, programId));
        return this.insertVersion(
          t,
          programId,
          (last ?? 0) + 1,
          content,
          changeNote,
        );
      }
      const [row] = await t
        .update(programVersions)
        .set({ ...this.versionColumns(content), changeNote })
        .where(eq(programVersions.id, existing.id))
        .returning();
      await t.delete(programAssets).where(eq(programAssets.versionId, row.id));
      await t
        .delete(programRewards)
        .where(eq(programRewards.versionId, row.id));
      await this.insertChildren(t, row.id, content);
      return { row, content: await this.loadContent(t, row) };
    };
    return tx ? run(tx) : this.db.transaction(run);
  }

  /** Throws away the draft (and its assets and rewards). Returns false if there was none. */
  async deleteDraft(
    programId: string,
    tx: Executor = this.db,
  ): Promise<boolean> {
    const rows = await tx
      .delete(programVersions)
      .where(
        and(
          eq(programVersions.programId, programId),
          isNull(programVersions.publishedAt),
        ),
      )
      .returning({ id: programVersions.id });
    return rows.length > 0;
  }

  /**
   * Freezes the draft: computes its hash from the stored rows (so the hash is exactly what a
   * researcher will be shown), marks it published and makes it the current version.
   * Status changes (draft → active) are the service's decision and are passed in.
   * Call inside a transaction that has locked the program (lockProgram).
   */
  async publishDraft(
    tx: Tx,
    programId: string,
    publishedBy: string | null,
    publishedAt: Date,
    status: ProgramRow['status'],
  ): Promise<LoadedVersion | null> {
    const draft = await this.findDraft(programId, tx);
    if (!draft) return null;
    const hash = programVersionHash(
      programId,
      draft.row.versionNo,
      draft.content,
    );
    const [row] = await tx
      .update(programVersions)
      .set({ contentSha256: hash, publishedAt, publishedBy })
      .where(eq(programVersions.id, draft.row.id))
      .returning();
    await tx
      .update(programs)
      .set({ currentVersionId: row.id, status })
      .where(eq(programs.id, programId));
    return { row, content: draft.content };
  }

  async setStatus(
    tx: Tx,
    programId: string,
    status: ProgramRow['status'],
  ): Promise<void> {
    await tx.update(programs).set({ status }).where(eq(programs.id, programId));
  }

  async loadVersion(
    versionId: string,
    tx: Executor = this.db,
  ): Promise<LoadedVersion | null> {
    const [row] = await tx
      .select()
      .from(programVersions)
      .where(eq(programVersions.id, versionId));
    return row ? { row, content: await this.loadContent(tx, row) } : null;
  }

  /** One published version by its number. Never returns a draft. */
  async findPublishedVersion(
    programId: string,
    versionNo: number,
    tx: Executor = this.db,
  ): Promise<LoadedVersion | null> {
    const [row] = await tx
      .select()
      .from(programVersions)
      .where(
        and(
          eq(programVersions.programId, programId),
          eq(programVersions.versionNo, versionNo),
          isNotNull(programVersions.publishedAt),
        ),
      );
    return row ? { row, content: await this.loadContent(tx, row) } : null;
  }

  /** Published versions, newest first: the public change history (FR-05 AC4). */
  async listPublishedVersions(
    programId: string,
    tx: Executor = this.db,
  ): Promise<ProgramVersionRow[]> {
    return tx
      .select()
      .from(programVersions)
      .where(
        and(
          eq(programVersions.programId, programId),
          isNotNull(programVersions.publishedAt),
        ),
      )
      .orderBy(desc(programVersions.versionNo));
  }

  /** Records an acceptance. Accepting the same version twice keeps the first record. */
  async recordAcceptance(
    data: NewAcceptance,
    tx: Executor = this.db,
  ): Promise<SafeHarborAcceptanceRow> {
    const [inserted] = await tx
      .insert(safeHarborAcceptances)
      .values(data)
      .onConflictDoNothing({
        target: [
          safeHarborAcceptances.userId,
          safeHarborAcceptances.programVersionId,
        ],
      })
      .returning();
    if (inserted) return inserted;
    const existing = await this.findAcceptance(
      data.userId,
      data.programVersionId,
      tx,
    );
    if (!existing) throw new Error('acceptance vanished after a conflict');
    return existing;
  }

  async findAcceptance(
    userId: string,
    programVersionId: string,
    tx: Executor = this.db,
  ): Promise<SafeHarborAcceptanceRow | null> {
    const [row] = await tx
      .select()
      .from(safeHarborAcceptances)
      .where(
        and(
          eq(safeHarborAcceptances.userId, userId),
          eq(safeHarborAcceptances.programVersionId, programVersionId),
        ),
      );
    return row ?? null;
  }

  /** Programs joined with their organization and current version. */
  private publishedPrograms() {
    return this.db
      .select({
        program: programs,
        organization: organizations,
        version: programVersions,
      })
      .from(programs)
      .innerJoin(organizations, eq(organizations.id, programs.organizationId))
      .innerJoin(
        programVersions,
        eq(programVersions.id, programs.currentVersionId),
      );
  }

  private async withContent(row: {
    program: ProgramRow;
    organization: OrganizationRow;
    version: ProgramVersionRow;
  }): Promise<PublishedProgram> {
    const { version, ...rest } = row;
    const content = await this.loadContent(this.db, version);
    return { ...rest, version: { row: version, content } };
  }

  /** The newest version of a program this user accepted, current or not. */
  async lastAcceptedVersionNo(
    userId: string,
    programId: string,
  ): Promise<number | null> {
    const [{ last }] = await this.db
      .select({ last: max(programVersions.versionNo) })
      .from(safeHarborAcceptances)
      .innerJoin(
        programVersions,
        eq(programVersions.id, safeHarborAcceptances.programVersionId),
      )
      .where(
        and(
          eq(safeHarborAcceptances.userId, userId),
          eq(safeHarborAcceptances.programId, programId),
        ),
      );
    return last;
  }

  private versionColumns(content: VersionContent) {
    return {
      title: content.title,
      summary: content.summary,
      rules: content.rules,
      safeHarbor: content.safeHarbor,
      allowedMethods: content.allowedMethods,
      forbiddenMethods: content.forbiddenMethods,
      startsAt: content.startsAt,
      endsAt: content.endsAt,
    };
  }

  private async insertVersion(
    tx: Tx,
    programId: string,
    versionNo: number,
    content: VersionContent,
    changeNote: string | null,
  ): Promise<LoadedVersion> {
    const [row] = await tx
      .insert(programVersions)
      .values({
        programId,
        versionNo,
        changeNote,
        ...this.versionColumns(content),
      })
      .returning();
    await this.insertChildren(tx, row.id, content);
    return { row, content: await this.loadContent(tx, row) };
  }

  private async insertChildren(
    tx: Tx,
    versionId: string,
    content: VersionContent,
  ): Promise<void> {
    if (content.assets.length > 0) {
      await tx.insert(programAssets).values(
        content.assets.map((a, position) => ({
          versionId,
          position,
          type: a.type,
          identifier: a.identifier.trim(),
          inScope: a.inScope,
          tier: a.tier,
          maxSeverity: a.maxSeverity,
          instructions: a.instructions,
        })),
      );
    }
    if (content.rewards.length > 0) {
      await tx
        .insert(programRewards)
        .values(content.rewards.map((r) => ({ versionId, ...r })));
    }
  }

  /** Reads a version back into the domain shape, assets in display order. */
  private async loadContent(
    tx: Executor,
    row: ProgramVersionRow,
  ): Promise<VersionContent> {
    const [assets, rewards] = await Promise.all([
      tx
        .select()
        .from(programAssets)
        .where(eq(programAssets.versionId, row.id))
        .orderBy(asc(programAssets.position)),
      tx
        .select()
        .from(programRewards)
        .where(eq(programRewards.versionId, row.id))
        // An enum sorts in declaration order: low, medium, high, critical, exceptional.
        .orderBy(asc(programRewards.tier), asc(programRewards.severity)),
    ]);
    return {
      title: row.title,
      summary: row.summary,
      rules: row.rules,
      safeHarbor: row.safeHarbor,
      allowedMethods: row.allowedMethods,
      forbiddenMethods: row.forbiddenMethods,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      assets: assets.map((a) => ({
        type: a.type,
        identifier: a.identifier,
        inScope: a.inScope,
        tier: toTier(a.tier),
        maxSeverity: a.maxSeverity,
        instructions: a.instructions,
      })),
      rewards: rewards.map((r) => ({
        tier: toTier(r.tier)!,
        severity: r.severity,
        minTiyn: r.minTiyn,
        maxTiyn: r.maxTiyn,
      })),
    };
  }
}

function toTier(value: number | null): Tier | null {
  if (value === null) return null;
  if (!isTier(value)) throw new Error(`invalid tier ${value} in the database`);
  return value;
}
