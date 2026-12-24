/**
 * E2E — change `add-sent-profile-snapshot`, retención de 180 días: `PurgeSentSnapshotsUseCase` con
 * el repositorio Prisma contra la base real. Las postulaciones se siembran con Prisma y las fechas
 * se fijan a mano (181, 179 y 400 días); lo creado lleva el prefijo `E2E Purga` y se borra al final.
 * La corrida del comando completo (`npm run sent-snapshots:purge`) se anota en `verification/6.3`.
 */
import { PurgeSentSnapshotsUseCase } from '../src/modules/application-tracking/application/use-cases/purge-sent-snapshots.use-case';
import { PrismaApplicationRepository } from '../src/modules/application-tracking/infrastructure/persistence/prisma-application.repository';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createTestApp } from './e2e-helpers';
import { INestApplication } from '@nestjs/common';

const COMPANY = 'E2E Purga';
const DAY_MS = 86_400_000;

describe('Purga de versiones enviadas (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let useCase: PurgeSentSnapshotsUseCase;
  const ids: Record<string, string> = {};

  const ago = (days: number, from = new Date()) => new Date(from.getTime() - days * DAY_MS);

  async function seed(
    key: string,
    status: 'REJECTED' | 'INTERVIEWING' | 'APPLIED',
    days: number,
  ): Promise<void> {
    const changed = ago(days);
    const row = await prisma.application.create({
      data: {
        company: `${COMPANY} ${key}`,
        role: 'Backend',
        status,
        statusChangedAt: changed,
        updatedAt: changed,
        sentSnapshot: { v: 1, locale: 'es', curatedProfileId: 'x', slug: 's', document: {} },
        sentSnapshotAt: ago(days + 5),
      },
    });
    ids[key] = row.id;
  }

  const read = (key: string) => prisma.application.findUniqueOrThrow({ where: { id: ids[key] } });
  const wipe = () => prisma.application.deleteMany({ where: { company: { startsWith: COMPANY } } });

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await wipe();
    await seed('vieja', 'REJECTED', 181);
    await seed('reciente', 'REJECTED', 179);
    await seed('activa', 'INTERVIEWING', 400);
    useCase = new PurgeSentSnapshotsUseCase(new PrismaApplicationRepository(prisma));
  });

  afterAll(async () => {
    await wipe();
    await app.close();
  });

  it('simulación: cuenta 1 y no cambia la base', async () => {
    const before = await read('vieja');
    const result = await useCase.execute({ now: new Date(), apply: false });
    expect(result).toMatchObject({ affected: 1, applied: false });
    const after = await read('vieja');
    expect(after.sentSnapshot).not.toBeNull();
    expect(after.sentSnapshotPurgedAt).toBeNull();
    expect(after.updatedAt).toEqual(before.updatedAt);
  });

  it('con apply purga la de 181 días, conserva fila, takenAt y updatedAt, y no toca las otras', async () => {
    const before = await read('vieja');
    const result = await useCase.execute({ now: new Date(), apply: true });
    expect(result).toMatchObject({ affected: 1, applied: true });
    const after = await read('vieja');
    expect(after.sentSnapshot).toBeNull();
    expect(after.sentSnapshotPurgedAt).not.toBeNull();
    expect(after.sentSnapshotAt).toEqual(before.sentSnapshotAt);
    expect(after.updatedAt).toEqual(before.updatedAt);
    expect((await read('reciente')).sentSnapshot).not.toBeNull();
  });

  it('una postulación activa de 400 días nunca se purga', async () => {
    const activa = await read('activa');
    expect(activa.sentSnapshot).not.toBeNull();
    expect(activa.sentSnapshotPurgedAt).toBeNull();
  });

  it('es idempotente: la segunda corrida con apply informa 0', async () => {
    const result = await useCase.execute({ now: new Date(), apply: true });
    expect(result.affected).toBe(0);
  });
});
