import { Inject, Injectable, Logger } from '@nestjs/common';
import { CLOCK, Clock } from '../../../../shared/domain/clock';
import { Locale } from '../../../../shared/domain/i18n';
import { fail, ok, Result } from '../../../../shared/domain/result';
import {
  CURATED_PROFILE_RESUME_EXPORTER,
  CuratedProfileResumeExporter,
  ExportedResumeDocument,
} from '../../../curated-profile/application/ports/curated-profile-resume-exporter';
import { ApplicationNotFoundError } from '../../domain/errors/application-not-found.error';
import { SentSnapshotNotFoundError } from '../../domain/errors/sent-snapshot-not-found.error';
import {
  APPLICATION_REFERENCE_READER,
  ApplicationReferenceReader,
} from '../../domain/repositories/application-reference.reader';
import {
  APPLICATION_REPOSITORY,
  ApplicationRepository,
} from '../../domain/repositories/application.repository';
import { diffSentResume, SentResumeDiff } from '../services/diff-sent-resume';
import { parseSentSnapshotEnvelope } from '../services/sent-snapshot-envelope';

export interface SentSnapshotOutput {
  /** ISO 8601 de la captura. */
  takenAt: string;
  locale: Locale;
  /** Slug del perfil al momento del envío. */
  sentSlug: string;
  /** El perfil vinculado hoy a la postulación, si existe (puede no ser el enviado). */
  profile: { id: string; slug: string } | null;
  /** Lo enviado: el JSON Resume tal como se guardó. */
  document: ExportedResumeDocument;
  /** Comparación con lo de hoy del perfil enviado; nula si ese perfil ya no existe. */
  diff: SentResumeDiff | null;
  profileGone: boolean;
}

type GetSentSnapshotError = ApplicationNotFoundError | SentSnapshotNotFoundError;

/**
 * Lo enviado y su comparación con el perfil de hoy (D6). El perfil de comparación es el del sobre
 * (el enviado), en su mismo idioma, aunque la postulación se haya vinculado luego a otro. No
 * registra visitas: usa el exportador del panel.
 */
@Injectable()
export class GetSentSnapshotUseCase {
  private readonly logger = new Logger(GetSentSnapshotUseCase.name);

  constructor(
    @Inject(APPLICATION_REPOSITORY) private readonly applications: ApplicationRepository,
    @Inject(APPLICATION_REFERENCE_READER) private readonly references: ApplicationReferenceReader,
    @Inject(CURATED_PROFILE_RESUME_EXPORTER) private readonly resumes: CuratedProfileResumeExporter,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: { id: string }): Promise<Result<SentSnapshotOutput, GetSentSnapshotError>> {
    const stored = await this.applications.findSentSnapshot(input.id);
    if (!stored) return fail(new ApplicationNotFoundError(input.id));
    if (stored.takenAt === null) return fail(new SentSnapshotNotFoundError(input.id, 'none'));
    if (stored.purgedAt !== null) return fail(new SentSnapshotNotFoundError(input.id, 'purged'));
    const envelope = parseSentSnapshotEnvelope(stored.sentSnapshot);
    if (envelope === null) {
      this.logger.warn(
        `Postulación ${input.id}: el sobre de la versión enviada no tiene la forma esperada`,
      );
      return fail(new SentSnapshotNotFoundError(input.id, 'none'));
    }

    const current = await this.resumes.exportById({
      profileId: envelope.curatedProfileId,
      locale: envelope.locale,
    });
    const linked =
      stored.curatedProfileId === null
        ? null
        : await this.references.findProfile(stored.curatedProfileId);
    return ok({
      takenAt: stored.takenAt.toISOString(),
      locale: envelope.locale,
      sentSlug: envelope.slug,
      profile: linked ? { id: linked.id, slug: linked.slug } : null,
      document: envelope.document,
      diff: current.ok
        ? diffSentResume(envelope.document, current.value.document, this.clock.now())
        : null,
      profileGone: !current.ok,
    });
  }
}
