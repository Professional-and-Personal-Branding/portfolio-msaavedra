import { Logger } from '@nestjs/common';
import { Locale } from '../../../../shared/domain/i18n';
import { CuratedProfileResumeExporter } from '../../../curated-profile/application/ports/curated-profile-resume-exporter';
import { SentSnapshotWrite } from '../../domain/repositories/application.repository';
import { buildSentSnapshotEnvelope } from './sent-snapshot-envelope';

const logger = new Logger('CaptureSentSnapshot');

/**
 * Arma la versión enviada con el exportador del panel (D2, D5): el JSON Resume del perfil, en el
 * idioma elegido, dentro del sobre con lista blanca. Si el perfil desapareció entre la validación
 * de vínculos y la exportación (`NotFoundError`), devuelve `undefined`: la transición se guarda sin
 * versión y queda un `warn`. Cualquier otro fallo se propaga, y como la captura se arma antes de la
 * única escritura, no se escribe nada.
 */
export async function captureSentSnapshot(
  exporter: CuratedProfileResumeExporter,
  input: { applicationId: string; profileId: string; locale: Locale; now: Date },
): Promise<SentSnapshotWrite | undefined> {
  const exported = await exporter.exportById({ profileId: input.profileId, locale: input.locale });
  if (!exported.ok) {
    logger.warn(
      `Postulación ${input.applicationId}: el perfil ya no existe, se guarda sin versión enviada`,
    );
    return undefined;
  }
  return {
    payload: buildSentSnapshotEnvelope({
      locale: input.locale,
      curatedProfileId: input.profileId,
      slug: exported.value.slug,
      document: exported.value.document,
    }),
    takenAt: input.now,
  };
}
