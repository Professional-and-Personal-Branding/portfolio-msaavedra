import { Result } from '../../../../shared/domain/result';
import { NewShareLinkProps, ShareLink } from '../entities/share-link.entity';
import { ShareCodeCollisionError } from '../errors/share-code-collision.error';

export const SHARE_LINK_REPOSITORY = Symbol('ShareLinkRepository');

/** Enlaces activos de un perfil; los perfiles sin enlaces activos pueden faltar. */
export interface ActiveShareLinkCount {
  readonly curatedProfileId: string;
  readonly count: number;
}

export interface ShareLinkRepository {
  /** Por código ya normalizado (índice único); cualquier estado. */
  findByCode(code: string): Promise<ShareLink | null>;
  findById(id: string): Promise<ShareLink | null>;
  /** Más recientes primero. */
  listByProfile(curatedProfileId: string): Promise<ShareLink[]>;
  /** Falla con `ShareCodeCollisionError` si el código ya existe. */
  create(props: NewShareLinkProps): Promise<Result<ShareLink, ShareCodeCollisionError>>;
  /** Persiste la etiqueta y la revocación; null si el enlace ya no existe. */
  save(link: ShareLink): Promise<ShareLink | null>;
  /** El `LINKEDIN_POST` activo más reciente del perfil. */
  findActiveLinkedIn(curatedProfileId: string): Promise<ShareLink | null>;
  /** Enlaces no revocados por perfil (un `groupBy`), para los ids pedidos. */
  countActiveByProfile(curatedProfileIds: readonly string[]): Promise<ActiveShareLinkCount[]>;
}
