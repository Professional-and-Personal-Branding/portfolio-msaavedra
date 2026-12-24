import { NotFoundError } from '../../../../shared/domain/errors';
import { Locale } from '../../../../shared/domain/i18n';
import { Result } from '../../../../shared/domain/result';
import { JsonResumeOutput } from '../dto/json-resume.output';

export const CURATED_PROFILE_RESUME_EXPORTER = Symbol('CuratedProfileResumeExporter');

/** El JSON Resume que exporta el panel (re-export de tipo para quien consume el puerto). */
export type ExportedResumeDocument = JsonResumeOutput;

export interface ExportedProfileResume {
  readonly slug: string;
  readonly document: ExportedResumeDocument;
}

/**
 * Puerto de exportación a JSON Resume para otros módulos (change `add-sent-profile-snapshot`, D5).
 * Lo define, implementa y exporta `curated-profile`; quien lo consume importa solo este archivo. Es
 * la variante del panel (sin tabla de acceso ni visitas): sirve también para perfiles `PRIVATE`.
 * El error es el `NotFoundError` base, para no acoplar al consumidor con errores de este módulo.
 */
export interface CuratedProfileResumeExporter {
  exportById(input: {
    profileId: string;
    locale: Locale;
  }): Promise<Result<ExportedProfileResume, NotFoundError>>;
}
