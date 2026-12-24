import { Inject, Injectable } from '@nestjs/common';
import {
  APPLICATION_REPOSITORY,
  ApplicationRepository,
} from '../../domain/repositories/application.repository';

/** Días que se conserva la versión enviada tras cerrar la postulación (P7 del owner). */
export const SENT_SNAPSHOT_RETENTION_DAYS = 180;

export interface PurgeSentSnapshotsResult {
  readonly cutoff: Date;
  readonly affected: number;
  readonly applied: boolean;
}

/**
 * Vacía el documento de la versión enviada de las postulaciones cerradas (`ACCEPTED`, `REJECTED` o
 * `WITHDRAWN`) hace más de 180 días (D8). Conserva la fila y `takenAt`, sella `purgedAt` y no mueve
 * `updatedAt`. Una activa nunca se purga. Sin `apply` solo cuenta (simulación).
 */
@Injectable()
export class PurgeSentSnapshotsUseCase {
  constructor(
    @Inject(APPLICATION_REPOSITORY) private readonly applications: ApplicationRepository,
  ) {}

  async execute(input: { now: Date; apply: boolean }): Promise<PurgeSentSnapshotsResult> {
    const cutoff = new Date(
      input.now.getTime() - SENT_SNAPSHOT_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    );
    const affected = await this.applications.purgeSentSnapshots(cutoff, input.now, input.apply);
    return { cutoff, affected, applied: input.apply };
  }
}
