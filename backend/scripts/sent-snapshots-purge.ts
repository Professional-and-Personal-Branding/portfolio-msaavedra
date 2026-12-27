/**
 * Vacía el documento de la versión enviada (`Application.sentSnapshot`) de las postulaciones
 * cerradas (`ACCEPTED`, `REJECTED` o `WITHDRAWN`) hace más de 180 días (change
 * `add-sent-profile-snapshot`, P7).
 *
 *   npm run sent-snapshots:purge             # simulación: cuenta lo que se purgaría
 *   npm run sent-snapshots:purge -- --apply  # escribe
 *
 * Conserva la fila de la postulación y `sentSnapshotAt`; sella `sentSnapshotPurgedAt` y no mueve
 * `updatedAt`. Una postulación activa nunca se purga. Idempotente. Salida: 0 ok · 1 error de base.
 */
import { PrismaClient } from '@prisma/client';
import { PurgeSentSnapshotsUseCase } from '../src/modules/application-tracking/application/use-cases/purge-sent-snapshots.use-case';
import { PrismaApplicationRepository } from '../src/modules/application-tracking/infrastructure/persistence/prisma-application.repository';
import { BackgroundTasks } from '../src/shared/application/background-tasks';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';

/** El script no registra visitas: no hay nada que drenar. */
const noBackground: BackgroundTasks = {
  run: () => undefined,
  whenIdle: () => Promise.resolve(),
  drain: () => Promise.resolve(),
};

async function main(): Promise<number> {
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaService(noBackground);
  try {
    await prisma.$connect();
    const result = await new PurgeSentSnapshotsUseCase(
      new PrismaApplicationRepository(prisma),
    ).execute({ now: new Date(), apply });
    const label = apply
      ? 'Versiones enviadas purgadas'
      : 'Versiones enviadas que se purgarían (simulación; usá --apply)';
    console.log(
      `${label}: ${result.affected} (postulaciones cerradas antes del ${result.cutoff.toISOString()})`,
    );
    return 0;
  } catch (error) {
    console.error(
      '❌ Error en sent-snapshots:purge:',
      error instanceof Error ? error.message : error,
    );
    return 1;
  } finally {
    await (prisma as PrismaClient).$disconnect();
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch(() => {
    process.exitCode = 1;
  });
