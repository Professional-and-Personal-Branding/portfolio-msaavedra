import { NotFoundError } from '../../../../shared/domain/errors';

/** La postulación existe pero no tiene versión enviada que mostrar (nunca la tuvo o se purgó). */
export class SentSnapshotNotFoundError extends NotFoundError {
  constructor(id: string, reason: 'none' | 'purged') {
    super('Versión enviada', id);
    this.message =
      reason === 'purged'
        ? 'La versión enviada de la postulación se purgó (180 días después de cerrarla)'
        : 'La postulación no tiene versión enviada';
  }
}
