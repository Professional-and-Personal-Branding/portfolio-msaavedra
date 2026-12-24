import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/infrastructure/persistence/prisma.service';
import {
  KindCount,
  NewProfileView,
  ProfileHumanViews,
  ProfileRef,
  ProfileViewAggregate,
  ProfileViewRepository,
  ReferrerCount,
  ShareLinkCount,
  ShareLinkOpens,
  SourceCount,
  ViewScope,
} from '../../domain/repositories/profile-view.repository';

interface DayRow {
  day: Date | string;
  views: bigint | number;
}

/** Filtro de rango y, si viene, de perfil: lo comparten todas las lecturas del agregado. */
function scopeWhere(scope: ViewScope): Prisma.ProfileViewWhereInput {
  return {
    viewedAt: { gte: scope.from, lte: scope.to },
    ...(scope.curatedProfileId === undefined ? {} : { curatedProfileId: scope.curatedProfileId }),
  };
}

@Injectable()
export class PrismaProfileViewRepository implements ProfileViewRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(view: NewProfileView): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.profileView.create({
        data: {
          curatedProfileId: view.curatedProfileId,
          locale: view.locale ?? null,
          referrer: view.referrer ?? null,
          userAgent: view.userAgent ?? null,
          ipHash: view.ipHash ?? null,
          kind: view.kind,
          shareLinkId: view.shareLinkId ?? null,
          source: view.source ?? null,
        },
      }),
      // Solo las visitas de personas suman en `views`; una OWNER o BOT es una sola escritura.
      // SQL crudo a propósito (change polish-views-updated-at-and-builder, D1): una visita no es una
      // edición, y `update`/`updateMany` de Prisma rellenan `@updatedAt` y moverían el `<lastmod>`
      // del sitemap. Nombres de tabla y columna escritos a mano: si `CuratedProfile` lleva `@@map` o
      // `views` se renombra, esto falla en ejecución (los e2e de visitas lo detectan).
      ...(view.kind === 'HUMAN'
        ? [
            this.prisma
              .$executeRaw`UPDATE "CuratedProfile" SET "views" = "views" + 1 WHERE "id" = ${view.curatedProfileId}`,
          ]
        : []),
    ]);
  }

  async aggregate(scope: ViewScope): Promise<ProfileViewAggregate> {
    const where: Prisma.ProfileViewWhereInput = {
      ...scopeWhere(scope),
      kind: 'HUMAN',
    };
    // Condición del perfil en el SQL crudo, siempre parametrizada (D2).
    const profileCondition =
      scope.curatedProfileId === undefined
        ? Prisma.empty
        : Prisma.sql`AND "curatedProfileId" = ${scope.curatedProfileId}`;

    const [total, byProfileRaw, byLocaleRaw, byDayRaw] = await Promise.all([
      this.prisma.profileView.count({ where }),
      this.prisma.profileView.groupBy({
        by: ['curatedProfileId'],
        where,
        _count: { _all: true },
        orderBy: { _count: { curatedProfileId: 'desc' } },
      }),
      this.prisma.profileView.groupBy({ by: ['locale'], where, _count: { _all: true } }),
      // SQL crudo: agrupación por día (date_trunc) — encapsulado aquí.
      this.prisma.$queryRaw<DayRow[]>`
        SELECT date_trunc('day', "viewedAt") AS day, COUNT(*)::int AS views
        FROM "ProfileView"
        WHERE "viewedAt" >= ${scope.from} AND "viewedAt" <= ${scope.to}
          AND "kind" = 'HUMAN'
          ${profileCondition}
        GROUP BY 1
        ORDER BY 1 ASC`,
    ]);

    const ids = byProfileRaw.map((r) => r.curatedProfileId);
    const profiles = ids.length
      ? await this.prisma.curatedProfile.findMany({
          where: { id: { in: ids } },
          select: { id: true, slug: true },
        })
      : [];
    const slugById = new Map(profiles.map((p) => [p.id, p.slug]));

    return {
      total,
      byProfile: byProfileRaw
        .map((r) => ({
          profileId: r.curatedProfileId,
          slug: slugById.get(r.curatedProfileId) ?? r.curatedProfileId,
          views: r._count._all,
        }))
        .sort((a, b) => b.views - a.views),
      byLocale: byLocaleRaw
        .map((r) => ({ locale: r.locale ?? 'unknown', views: r._count._all }))
        .sort((a, b) => b.views - a.views),
      byDay: byDayRaw.map((r) => ({
        day: (r.day instanceof Date ? r.day : new Date(r.day)).toISOString().slice(0, 10),
        views: Number(r.views),
      })),
    };
  }

  async countByReferrer(scope: ViewScope): Promise<ReferrerCount[]> {
    const rows = await this.prisma.profileView.groupBy({
      by: ['referrer'],
      where: { ...scopeWhere(scope), kind: 'HUMAN' },
      _count: { _all: true },
    });
    return rows.map((r) => ({ referrer: r.referrer, views: r._count._all }));
  }

  async countByKind(scope: ViewScope): Promise<KindCount[]> {
    const rows = await this.prisma.profileView.groupBy({
      by: ['kind'],
      where: scopeWhere(scope),
      _count: { _all: true },
    });
    return rows.map((r) => ({ kind: r.kind, views: r._count._all }));
  }

  async countByShareLink(scope: ViewScope): Promise<ShareLinkCount[]> {
    const rows = await this.prisma.profileView.groupBy({
      by: ['shareLinkId'],
      where: {
        ...scopeWhere(scope),
        kind: 'HUMAN',
        shareLinkId: { not: null },
      },
      _count: { _all: true },
    });
    const ids = rows.flatMap((r) => (r.shareLinkId === null ? [] : [r.shareLinkId]));
    if (ids.length === 0) return [];
    const links = await this.prisma.shareLink.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        code: true,
        label: true,
        portal: true,
        revokedAt: true,
        curatedProfile: { select: { slug: true } },
      },
    });
    const byId = new Map(links.map((link) => [link.id, link]));
    return rows
      .flatMap((r) => {
        const link = r.shareLinkId === null ? undefined : byId.get(r.shareLinkId);
        if (!link) return [];
        return [
          {
            shareLinkId: link.id,
            code: link.code,
            label: link.label,
            slug: link.curatedProfile.slug,
            portal: link.portal,
            revoked: link.revokedAt !== null,
            views: r._count._all,
          },
        ];
      })
      .sort((a, b) => b.views - a.views || a.label.localeCompare(b.label));
  }

  async countBySource(scope: ViewScope): Promise<SourceCount[]> {
    const rows = await this.prisma.profileView.groupBy({
      by: ['source'],
      where: {
        ...scopeWhere(scope),
        kind: 'HUMAN',
        source: { not: null },
      },
      _count: { _all: true },
    });
    return rows
      .flatMap((r) => (r.source === null ? [] : [{ source: r.source, views: r._count._all }]))
      .sort((a, b) => b.views - a.views || a.source.localeCompare(b.source));
  }

  async countOpensByShareLink(shareLinkIds: readonly string[]): Promise<ShareLinkOpens[]> {
    if (shareLinkIds.length === 0) return [];
    const rows = await this.prisma.profileView.groupBy({
      by: ['shareLinkId'],
      where: { shareLinkId: { in: [...shareLinkIds] }, kind: 'HUMAN' },
      _count: { _all: true },
      _min: { viewedAt: true },
      _max: { viewedAt: true },
    });
    return rows.flatMap((r) =>
      r.shareLinkId === null
        ? []
        : [
            {
              shareLinkId: r.shareLinkId,
              opens: r._count._all,
              firstOpenedAt: r._min.viewedAt,
              lastOpenedAt: r._max.viewedAt,
            },
          ],
    );
  }

  async countHumanViewsByProfileSince(since: Date): Promise<ProfileHumanViews[]> {
    const rows = await this.prisma.profileView.groupBy({
      by: ['curatedProfileId'],
      where: { kind: 'HUMAN', viewedAt: { gte: since } },
      _count: { _all: true },
    });
    return rows.map((r) => ({ curatedProfileId: r.curatedProfileId, views: r._count._all }));
  }

  async countHuman(scope: ViewScope): Promise<number> {
    return this.prisma.profileView.count({ where: { ...scopeWhere(scope), kind: 'HUMAN' } });
  }

  async findProfileRef(id: string): Promise<ProfileRef | null> {
    const row = await this.prisma.curatedProfile.findUnique({
      where: { id },
      select: { id: true, slug: true, archivedAt: true },
    });
    return row ? { id: row.id, slug: row.slug, archived: row.archivedAt !== null } : null;
  }
}
