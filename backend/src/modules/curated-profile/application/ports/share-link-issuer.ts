import { ConflictError, NotFoundError, ValidationError } from '../../../../shared/domain/errors';
import { Result } from '../../../../shared/domain/result';

export const SHARE_LINK_ISSUER = Symbol('ShareLinkIssuer');

/** Lo mínimo del enlace emitido: el consumidor no necesita aperturas ni fechas. */
export interface IssuedShareLink {
  readonly id: string;
  readonly code: string;
}

/**
 * Puerto de emisión de enlaces de seguimiento para otros módulos (change
 * `add-application-from-job-posting`, D2). Lo define, implementa y exporta `curated-profile`
 * (dueño de `ShareLink`); quien lo consume importa solo este archivo. Los errores son los base
 * de `shared/domain/errors`, para no acoplar al consumidor con errores de este módulo.
 */
export interface ShareLinkIssuer {
  /** Emite un enlace `MANUAL` del perfil, con las mismas reglas de etiqueta y portal del panel. */
  issue(input: {
    profileId: string;
    label: string;
    portal: string | null;
  }): Promise<Result<IssuedShareLink, NotFoundError | ValidationError | ConflictError>>;
}
