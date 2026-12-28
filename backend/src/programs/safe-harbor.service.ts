import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditLog } from '../audit/audit-log.service.js';
import type {
  ProgramRow,
  SafeHarborAcceptanceRow,
} from '../database/schema/index.js';
import { resolveText } from './domain/locales.js';
import { canReceiveReports } from './domain/program-status.js';
import {
  ProgramsRepository,
  type LoadedVersion,
  type Tx,
} from './programs.repository.js';
import { SLUG_PATTERN, type AcceptSafeHarborDto } from './programs.schemas.js';

export interface Researcher {
  id: string;
  ip: string | null;
  userAgent: string | null;
}

/**
 * Safe Harbor acceptance (FR-06, ADR 0005): a researcher accepts one exact published version,
 * identified by its hash. A new version needs a new acceptance.
 */
@Injectable()
export class SafeHarborService {
  constructor(
    private readonly programs: ProgramsRepository,
    private readonly audit: AuditLog,
  ) {}

  /** Has this researcher accepted the current version? */
  async status(userId: string, slug: string) {
    const { program, version } = await this.require(slug);
    const [acceptance, lastAcceptedVersionNo] = await Promise.all([
      this.programs.findAcceptance(userId, version.row.id),
      this.programs.lastAcceptedVersionNo(userId, program.id),
    ]);
    return {
      accepted: acceptance !== null,
      current: {
        versionNo: version.row.versionNo,
        contentSha256: version.row.contentSha256,
      },
      acceptance: acceptance && toAcceptanceView(acceptance, version),
      // Lower than current.versionNo: the terms changed since the last acceptance.
      lastAcceptedVersionNo,
    };
  }

  async accept(researcher: Researcher, slug: string, dto: AcceptSafeHarborDto) {
    const { program } = await this.require(slug);
    return this.programs.transaction(async (tx) => {
      // Locked, so the operator can't publish a new version between the check and the insert.
      const { program: locked, version } = await this.lockCurrent(
        tx,
        program.id,
      );
      const intake = canReceiveReports(
        locked.status,
        version.content,
        new Date(),
      );
      // Reading and accepting the terms before the start date is fine.
      if (!intake.open && intake.reason !== 'not_started')
        throw conflict(intake.reason, 'The program does not take reports');
      if (dto.contentSha256 !== version.row.contentSha256)
        throw conflict(
          'terms_changed',
          'The terms have changed. Read the current version and accept it',
          { currentVersionNo: version.row.versionNo },
        );
      if (resolveText(version.content.safeHarbor, dto.locale).fallback)
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          issues: [
            {
              path: 'locale',
              code: 'not_translated',
              message: 'The terms are not available in this language',
            },
          ],
        });

      const existing = await this.programs.findAcceptance(
        researcher.id,
        version.row.id,
        tx,
      );
      if (existing) return toAcceptanceView(existing, version);

      const acceptance = await this.programs.recordAcceptance(
        {
          userId: researcher.id,
          programId: locked.id,
          programVersionId: version.row.id,
          contentSha256: dto.contentSha256,
          locale: dto.locale,
          ip: researcher.ip?.slice(0, 64) ?? null,
          userAgent: researcher.userAgent?.slice(0, 512) ?? null,
        },
        tx,
      );
      await this.audit.append(
        {
          action: 'safe_harbor.accepted',
          actorId: researcher.id,
          subjectType: 'program',
          subjectId: locked.id,
          ip: researcher.ip,
          details: {
            slug: locked.slug,
            versionNo: version.row.versionNo,
            contentSha256: dto.contentSha256,
            locale: dto.locale,
          },
        },
        tx,
      );
      return toAcceptanceView(acceptance, version);
    });
  }

  /**
   * For report intake (T18): may this researcher submit a report to this program now?
   * FR-05 AC2: the program must take reports. FR-06 AC2: the current version must be accepted.
   *
   * Call it inside the transaction that stores the report. The program stays locked until
   * the end, so the returned version is still the current one when the report is saved.
   * Store its id with the report: scope and rewards come from it (FR-14 AC2).
   */
  async assertCanSubmit(
    tx: Tx,
    userId: string,
    programId: string,
  ): Promise<{ program: ProgramRow; version: LoadedVersion }> {
    const { program, version } = await this.lockCurrent(tx, programId);
    const intake = canReceiveReports(
      program.status,
      version.content,
      new Date(),
    );
    if (!intake.open)
      throw conflict(intake.reason, 'The program does not take reports');
    if (!(await this.programs.findAcceptance(userId, version.row.id, tx)))
      throw conflict(
        'safe_harbor_required',
        'Accept the current Safe Harbor terms first',
      );
    return { program, version };
  }

  /** Private programs look like unknown ones until invitations exist (FR-34, T39). */
  private async lockCurrent(tx: Tx, programId: string) {
    const program = await this.programs.lockProgram(tx, programId);
    const version =
      program?.visibility === 'public' && program.currentVersionId
        ? await this.programs.loadVersion(program.currentVersionId, tx)
        : null;
    if (!program || !version) throw new NotFoundException('Program not found');
    return { program, version };
  }

  private async require(slug: string) {
    const found = SLUG_PATTERN.test(slug)
      ? await this.programs.findPublic(slug)
      : null;
    if (!found) throw new NotFoundException('Program not found');
    return found;
  }
}

function toAcceptanceView(
  acceptance: SafeHarborAcceptanceRow,
  version: LoadedVersion,
) {
  return {
    versionNo: version.row.versionNo,
    contentSha256: acceptance.contentSha256,
    locale: acceptance.locale,
    acceptedAt: acceptance.acceptedAt,
  };
}

/** 409 with a stable `code` the UI can translate. */
function conflict(
  code: string,
  message: string,
  details: Record<string, unknown> = {},
): ConflictException {
  return new ConflictException({
    statusCode: 409,
    error: 'Conflict',
    code,
    message,
    ...details,
  });
}
