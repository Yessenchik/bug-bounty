import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditLog } from '../audit/audit-log.service.js';
import type { ProgramRow } from '../database/schema/index.js';
import { canTransition, type ProgramStatus } from './domain/program-status.js';
import {
  validateProgramVersion,
  type VersionIssue,
} from './domain/program-version.js';
import {
  ProgramsRepository,
  type LoadedVersion,
  type Tx,
} from './programs.repository.js';
import {
  SLUG_PATTERN,
  type CreateOrganizationDto,
  type CreateProgramDto,
  type ListProgramsQuery,
  type SaveDraftDto,
} from './programs.schemas.js';

/** Who does it and from where, for the audit log. */
export interface Actor {
  /** null: the system itself, e.g. the demo data script. */
  id: string | null;
  ip: string | null;
}

type ProgramAction =
  | 'program.created'
  | 'program.draft_saved'
  | 'program.version_published'
  | 'program.paused'
  | 'program.resumed'
  | 'program.closed';

function toProgramView(program: ProgramRow) {
  return {
    id: program.id,
    slug: program.slug,
    organizationId: program.organizationId,
    visibility: program.visibility,
    status: program.status,
    createdAt: program.createdAt,
    updatedAt: program.updatedAt,
  };
}

function toVersionView({ row, content }: LoadedVersion) {
  return {
    id: row.id,
    versionNo: row.versionNo,
    ...content,
    changeNote: row.changeNote,
    contentSha256: row.contentSha256,
    publishedAt: row.publishedAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Operator side of programs (FR-05 AC3 / AC4, FR-14, ADR 0005): create, edit the draft,
 * publish, pause, resume, close. Every write locks the program row and stores its audit event
 * in the same transaction, so the change and its record exist together or not at all.
 */
@Injectable()
export class ProgramsService {
  constructor(
    private readonly programs: ProgramsRepository,
    private readonly audit: AuditLog,
  ) {}

  async listOrganizations() {
    return this.programs.listOrganizations();
  }

  async createOrganization(actor: Actor, dto: CreateOrganizationDto) {
    return conflictOn(
      'organizations_bin_unique',
      'An organization with this BIN already exists',
      this.programs.transaction(async (tx) => {
        const row = await this.programs.createOrganization(
          dto.name,
          dto.bin,
          tx,
        );
        await this.audit.append(
          {
            action: 'organization.created',
            actorId: actor.id,
            subjectType: 'organization',
            subjectId: row.id,
            ip: actor.ip,
            details: { bin: row.bin },
          },
          tx,
        );
        return row;
      }),
    );
  }

  /** Every program, private ones and drafts included. */
  async list(query: ListProgramsQuery) {
    const { items, total } = await this.programs.listPrograms(query);
    return { items, total, limit: query.limit, offset: query.offset };
  }

  async create(actor: Actor, dto: CreateProgramDto) {
    return conflictOn(
      'programs_slug_unique',
      'A program with this slug already exists',
      this.programs.transaction(async (tx) => {
        if (!(await this.programs.organizationExists(dto.organizationId, tx))) {
          throw invalid([{ path: 'organizationId', code: 'not_found' }]);
        }
        const { changeNote, ...content } = dto.draft;
        const { program, draft } = await this.programs.createProgram(
          {
            slug: dto.slug,
            organizationId: dto.organizationId,
            visibility: dto.visibility,
            createdBy: actor.id,
            draft: content,
            changeNote,
          },
          tx,
        );
        await this.record(tx, actor, 'program.created', program, {
          visibility: program.visibility,
          organizationId: program.organizationId,
        });
        return {
          program: toProgramView(program),
          draft: toVersionView(draft),
        };
      }),
    );
  }

  /**
   * The draft, plus the published version. After a publish there is no draft, and the
   * operator starts the next one from the published content.
   */
  async getDraft(slug: string) {
    const program = await this.require(slug);
    const [draft, current] = await Promise.all([
      this.programs.findDraft(program.id),
      program.currentVersionId
        ? this.programs.loadVersion(program.currentVersionId)
        : null,
    ]);
    return {
      program: toProgramView(program),
      draft: draft && toVersionView(draft),
      current: current && toVersionView(current),
    };
  }

  /** Replaces the draft, or opens the next version. Published versions never change. */
  async saveDraft(actor: Actor, slug: string, dto: SaveDraftDto) {
    return this.change(slug, async (tx, program) => {
      assertNotClosed(program);
      const { changeNote, ...content } = dto;
      const draft = await this.programs.saveDraft(
        program.id,
        content,
        changeNote,
        tx,
      );
      await this.record(tx, actor, 'program.draft_saved', program, {
        versionNo: draft.row.versionNo,
      });
      return { program: toProgramView(program), draft: toVersionView(draft) };
    });
  }

  /**
   * Freezes the draft as the current version. A draft program becomes active; a paused one
   * stays paused, so fixing the rules doesn't reopen it by accident.
   */
  async publish(actor: Actor, slug: string) {
    return this.change(slug, async (tx, program) => {
      assertNotClosed(program);
      const draft = await this.programs.findDraft(program.id, tx);
      if (!draft) throw new ConflictException('There is no draft to publish');

      const now = new Date();
      const issues: VersionIssue[] = validateProgramVersion(draft.content);
      if (draft.content.endsAt && draft.content.endsAt <= now)
        issues.push({ path: 'endsAt', code: 'in_the_past' });
      if (draft.row.versionNo > 1 && !draft.row.changeNote)
        issues.push({ path: 'changeNote', code: 'required' });
      if (issues.length > 0) throw invalid(issues);

      const status = program.status === 'draft' ? 'active' : program.status;
      const version = await this.programs.publishDraft(
        tx,
        program.id,
        actor.id,
        now,
        status,
      );
      if (!version) throw new ConflictException('There is no draft to publish');
      await this.record(tx, actor, 'program.version_published', program, {
        versionNo: version.row.versionNo,
        contentSha256: version.row.contentSha256,
      });
      return {
        program: toProgramView({ ...program, status }),
        version: toVersionView(version),
      };
    });
  }

  pause(actor: Actor, slug: string) {
    return this.setStatus(actor, slug, 'active', 'paused', 'program.paused');
  }

  resume(actor: Actor, slug: string) {
    // Only from paused: a draft becomes active by publishing, never by "resume".
    return this.setStatus(actor, slug, 'paused', 'active', 'program.resumed');
  }

  close(actor: Actor, slug: string, reason: string) {
    return this.setStatus(actor, slug, null, 'closed', 'program.closed', {
      reason,
    });
  }

  /** `from`: the only status this action starts from, or null for any the lifecycle allows. */
  private setStatus(
    actor: Actor,
    slug: string,
    from: ProgramStatus | null,
    to: ProgramStatus,
    action: ProgramAction,
    details: Record<string, unknown> = {},
  ) {
    return this.change(slug, async (tx, program) => {
      if (
        (from && program.status !== from) ||
        !canTransition(program.status, to)
      ) {
        throw new ConflictException(
          `A program with status "${program.status}" can't become "${to}"`,
        );
      }
      await this.programs.setStatus(tx, program.id, to);
      await this.record(tx, actor, action, program, {
        from: program.status,
        ...details,
      });
      return { program: toProgramView({ ...program, status: to }) };
    });
  }

  /** Runs `work` with the program row locked, so parallel changes happen one by one. */
  private async change<T>(
    slug: string,
    work: (tx: Tx, program: ProgramRow) => Promise<T>,
  ): Promise<T> {
    const { id } = await this.require(slug);
    return this.programs.transaction(async (tx) => {
      const program = await this.programs.lockProgram(tx, id);
      if (!program) throw new NotFoundException('Program not found');
      return work(tx, program);
    });
  }

  private async require(slug: string): Promise<ProgramRow> {
    const program = SLUG_PATTERN.test(slug)
      ? await this.programs.findBySlug(slug)
      : null;
    if (!program) throw new NotFoundException('Program not found');
    return program;
  }

  private async record(
    tx: Tx,
    actor: Actor,
    action: ProgramAction,
    program: ProgramRow,
    details: Record<string, unknown>,
  ): Promise<void> {
    await this.audit.append(
      {
        action,
        actorId: actor.id,
        subjectType: 'program',
        subjectId: program.id,
        ip: actor.ip,
        details: { slug: program.slug, ...details },
      },
      tx,
    );
  }
}

function assertNotClosed(program: ProgramRow): void {
  if (program.status === 'closed')
    throw new ConflictException('The program is closed');
}

/** Same shape as ZodValidationPipe, plus a stable `code` the UI can translate. */
function invalid(issues: VersionIssue[]): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: 'Validation failed',
    issues: issues.map((i) => ({ ...i, message: i.code })),
  });
}

/** Turns the violation of one unique constraint into 409. Safe with parallel requests. */
async function conflictOn<T>(
  constraint: string,
  message: string,
  work: Promise<T>,
): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const cause = (error as { cause?: { code?: string; constraint?: string } })
      .cause;
    if (cause?.code === '23505' && cause.constraint === constraint)
      throw new ConflictException(message);
    throw error;
  }
}
