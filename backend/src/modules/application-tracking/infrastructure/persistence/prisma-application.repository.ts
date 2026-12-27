import { Injectable } from '@nestjs/common';
import { Application as ApplicationRow, Prisma } from '@prisma/client';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { PrismaService } from '../../../../shared/infrastructure/persistence/prisma.service';
import { ApplicationStatus, CLOSED_APPLICATION_STATUSES } from '../../domain/application-status';
import { Application, NewApplicationProps } from '../../domain/entities/application.entity';
import { ApplicationNotFoundError } from '../../domain/errors/application-not-found.error';
import { RegistrationKeyTakenError } from '../../domain/errors/registration-key-taken.error';
import { ShareLinkAlreadyTrackedError } from '../../domain/errors/share-link-already-tracked.error';
import {
  ApplicationFilter,
  ApplicationRegistration,
  ApplicationRepository,
  ApplicationWithRefs,
  SentSnapshotWrite,
  StoredSentSnapshot,
} from '../../domain/repositories/application.repository';

/** Una consulta trae el `slug` del perfil, lo que la lista muestra del enlace (D8) y la vacante (D3). */
const WITH_REFS = {
  curatedProfile: { select: { slug: true } },
  jobPosting: { select: { id: true, title: true } },
  shareLink: { select: { id: true, label: true, code: true, revokedAt: true } },
} satisfies Prisma.ApplicationInclude;

/**
 * Nunca se lee `sentSnapshot` fuera de `findSentSnapshot` (D7): la lista, el detalle y el CSV no
 * cargan el documento (decenas de KB por fila).
 */
const OMIT_SENT_SNAPSHOT = { sentSnapshot: true } satisfies Prisma.ApplicationOmit;

type ApplicationRowWithRefs = Prisma.ApplicationGetPayload<{
  include: typeof WITH_REFS;
  omit: typeof OMIT_SENT_SNAPSHOT;
}>;

/** `AAAA-MM-DD` ↔ columna `DATE`: se escribe y se lee como medianoche UTC. */
function dayToDate(day: string | null): Date | null {
  return day === null ? null : new Date(`${day}T00:00:00.000Z`);
}

function dateToDay(date: Date | null): string | null {
  return date === null ? null : date.toISOString().slice(0, 10);
}

function toApplication(row: Omit<ApplicationRow, 'sentSnapshot'>): Application {
  return new Application({
    id: row.id,
    company: row.company,
    role: row.role,
    jobUrl: row.jobUrl,
    portal: row.portal,
    notes: row.notes,
    status: row.status,
    appliedAt: dateToDay(row.appliedAt),
    statusChangedAt: row.statusChangedAt,
    nextActionAt: dateToDay(row.nextActionAt),
    curatedProfileId: row.curatedProfileId,
    shareLinkId: row.shareLinkId,
    sentSnapshotAt: row.sentSnapshotAt,
    sentSnapshotPurgedAt: row.sentSnapshotPurgedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/** Fila con referencias → lectura con referencias del dominio. */
export function toApplicationWithRefs(row: ApplicationRowWithRefs): ApplicationWithRefs {
  return {
    application: toApplication(row),
    profileSlug: row.curatedProfile?.slug ?? null,
    jobPosting: row.jobPosting ? { id: row.jobPosting.id, title: row.jobPosting.title } : null,
    shareLink: row.shareLink
      ? {
          id: row.shareLink.id,
          label: row.shareLink.label,
          code: row.shareLink.code,
          revoked: row.shareLink.revokedAt !== null,
        }
      : null,
  };
}

/**
 * El sobre y sus fechas, solo cuando el caso de uso captura (D1). `purgedAt` vuelve a nulo: una
 * captura nueva reemplaza a una purgada (D3).
 */
function sentSnapshotData(write: SentSnapshotWrite | undefined): {
  sentSnapshot?: Prisma.InputJsonValue;
  sentSnapshotAt?: Date;
  sentSnapshotPurgedAt?: null;
} {
  if (write === undefined) return {};
  return {
    sentSnapshot: write.payload as unknown as Prisma.InputJsonValue,
    sentSnapshotAt: write.takenAt,
    sentSnapshotPurgedAt: null,
  };
}

function isUniqueViolation(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/** ¿El índice único que chocó es el de `registrationKey`? (`meta.target` es la lista de campos o el índice.) */
function isRegistrationKeyViolation(error: Prisma.PrismaClientKnownRequestError): boolean {
  const target: unknown = error.meta?.target;
  const names = Array.isArray(target)
    ? target.map((name: unknown) => String(name))
    : typeof target === 'string'
      ? [target]
      : [];
  return names.some((name) => name.includes('registrationKey'));
}

@Injectable()
export class PrismaApplicationRepository implements ApplicationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(filter: ApplicationFilter): Promise<ApplicationWithRefs[]> {
    const statuses = filter.statuses ?? [];
    const rows = await this.prisma.application.findMany({
      where: statuses.length > 0 ? { status: { in: [...statuses] } } : undefined,
      include: WITH_REFS,
      omit: OMIT_SENT_SNAPSHOT,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toApplicationWithRefs);
  }

  async findById(id: string): Promise<ApplicationWithRefs | null> {
    const row = await this.prisma.application.findUnique({
      where: { id },
      include: WITH_REFS,
      omit: OMIT_SENT_SNAPSHOT,
    });
    return row ? toApplicationWithRefs(row) : null;
  }

  async findByRegistrationKey(registrationKey: string): Promise<ApplicationWithRefs | null> {
    const row = await this.prisma.application.findUnique({
      where: { registrationKey },
      include: WITH_REFS,
      omit: OMIT_SENT_SNAPSHOT,
    });
    return row ? toApplicationWithRefs(row) : null;
  }

  async create(
    props: NewApplicationProps,
    registration?: ApplicationRegistration,
    sentSnapshot?: SentSnapshotWrite,
  ): Promise<
    Result<ApplicationWithRefs, ShareLinkAlreadyTrackedError | RegistrationKeyTakenError>
  > {
    try {
      const row = await this.prisma.application.create({
        data: {
          company: props.company,
          role: props.role,
          jobUrl: props.jobUrl,
          portal: props.portal,
          notes: props.notes,
          status: props.status,
          appliedAt: dayToDate(props.appliedAt),
          statusChangedAt: props.statusChangedAt,
          nextActionAt: dayToDate(props.nextActionAt),
          curatedProfileId: props.curatedProfileId,
          shareLinkId: props.shareLinkId,
          ...sentSnapshotData(sentSnapshot),
          ...(registration
            ? {
                jobPostingId: registration.jobPostingId,
                registrationKey: registration.registrationKey,
              }
            : {}),
        },
        include: WITH_REFS,
        omit: OMIT_SENT_SNAPSHOT,
      });
      return ok(toApplicationWithRefs(row));
    } catch (error) {
      if (isUniqueViolation(error)) {
        return fail(
          isRegistrationKeyViolation(error)
            ? new RegistrationKeyTakenError()
            : new ShareLinkAlreadyTrackedError(),
        );
      }
      throw error;
    }
  }

  async update(
    application: Application,
    sentSnapshot?: SentSnapshotWrite,
  ): Promise<Result<ApplicationWithRefs, ShareLinkAlreadyTrackedError | ApplicationNotFoundError>> {
    try {
      const row = await this.prisma.application.update({
        where: { id: application.id },
        data: {
          company: application.company,
          role: application.role,
          jobUrl: application.jobUrl,
          portal: application.portal,
          notes: application.notes,
          status: application.status,
          appliedAt: dayToDate(application.appliedAt),
          statusChangedAt: application.statusChangedAt,
          nextActionAt: dayToDate(application.nextActionAt),
          curatedProfileId: application.curatedProfileId,
          shareLinkId: application.shareLinkId,
          ...sentSnapshotData(sentSnapshot),
        },
        include: WITH_REFS,
        omit: OMIT_SENT_SNAPSHOT,
      });
      return ok(toApplicationWithRefs(row));
    } catch (error) {
      if (isUniqueViolation(error)) return fail(new ShareLinkAlreadyTrackedError());
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return fail(new ApplicationNotFoundError(application.id));
      }
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.application.delete({ where: { id } });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return false;
      }
      throw error;
    }
  }

  async countByStatus(): Promise<Partial<Record<ApplicationStatus, number>>> {
    const rows = await this.prisma.application.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    return Object.fromEntries(rows.map((row) => [row.status, row._count._all]));
  }

  async findSentSnapshot(id: string): Promise<StoredSentSnapshot | null> {
    const row = await this.prisma.application.findUnique({
      where: { id },
      select: {
        curatedProfileId: true,
        sentSnapshot: true,
        sentSnapshotAt: true,
        sentSnapshotPurgedAt: true,
      },
    });
    if (!row) return null;
    return {
      curatedProfileId: row.curatedProfileId,
      sentSnapshot: row.sentSnapshot,
      takenAt: row.sentSnapshotAt,
      purgedAt: row.sentSnapshotPurgedAt,
    };
  }

  async purgeSentSnapshots(cutoff: Date, now: Date, apply: boolean): Promise<number> {
    const closed = [...CLOSED_APPLICATION_STATUSES];
    if (!apply) {
      return this.prisma.application.count({
        where: {
          status: { in: closed },
          statusChangedAt: { lt: cutoff },
          sentSnapshotAt: { not: null },
          sentSnapshotPurgedAt: null,
        },
      });
    }
    // `UPDATE` crudo: `updateMany` movería `@updatedAt` y la lista ordena por él (D8).
    return this.prisma.$executeRaw`
      UPDATE "Application"
      SET "sentSnapshot" = NULL, "sentSnapshotPurgedAt" = ${now}
      WHERE "status"::text = ANY(${closed})
        AND "statusChangedAt" < ${cutoff}
        AND "sentSnapshotAt" IS NOT NULL
        AND "sentSnapshotPurgedAt" IS NULL`;
  }

  async isShareLinkTracked(shareLinkId: string, exceptId?: string): Promise<boolean> {
    const row = await this.prisma.application.findFirst({
      where: { shareLinkId, ...(exceptId === undefined ? {} : { id: { not: exceptId } }) },
      select: { id: true },
    });
    return row !== null;
  }
}
