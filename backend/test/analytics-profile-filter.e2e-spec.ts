/**
 * E2E — change `add-dashboard-profile-filter` (D1 a D5): filtro por perfil y período anterior del
 * agregado de visitas contra la base real. Requiere Postgres arriba, la base migrada y seedeada, y
 * debe correr contra una base DESCARTABLE. Las visitas viven en una ventana propia del pasado
 * (diciembre de 2020) para no mezclarse con las de otras suites; todo lo que se crea lleva el
 * prefijo `df-e2e` y se borra al final.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { healthViewsWindowStart } from '../src/modules/cv-consistency/domain/health/views-window';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createE2eAdmin, createTestApp, deleteE2eAdmin, login } from './e2e-helpers';

const PREFIX = 'df-e2e';
const DAY_MS = 24 * 60 * 60 * 1000;

interface Views {
  from: string;
  to: string;
  total: number;
  byProfile: { profileId: string; slug: string; views: number }[];
  byLocale: { locale: string; views: number }[];
  byDay: { day: string; views: number }[];
  byReferrer: { referrer: string; views: number }[];
  byKind: { kind: string; views: number }[];
  byShareLink: { shareLinkId: string; label: string; views: number }[];
  bySource: { source: string; views: number }[];
  previous: { from: string; to: string; total: number };
}

describe('Agregado de visitas por perfil y período anterior (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let alfa: { id: string; slug: string };
  let beta: { id: string; slug: string };
  let linkId: string;

  const server = () => app.getHttpServer();
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`);
  const views = (query: string) =>
    auth(request(server()).get(`/api/admin/analytics/views${query}`));

  async function createProfile(slug: string): Promise<{ id: string; slug: string }> {
    const res = await auth(request(server()).post('/api/admin/curated-profiles')).send({
      slug,
      title: { es: `Título ${slug}`, en: `Title ${slug}` },
      headline: { es: 'Titular', en: 'Headline' },
      description: { es: 'Descripción', en: 'Description' },
      roleType: { es: 'Rol', en: 'Role' },
    });
    expect(res.status).toBe(201);
    return { id: res.body.id as string, slug };
  }

  const visit = (
    curatedProfileId: string,
    viewedAt: string,
    extra: {
      kind?: 'HUMAN' | 'OWNER' | 'BOT';
      locale?: string;
      shareLinkId?: string;
      source?: string;
    } = {},
  ) =>
    prisma.profileView.create({
      data: {
        curatedProfileId,
        viewedAt: new Date(viewedAt),
        kind: extra.kind ?? 'HUMAN',
        locale: extra.locale ?? 'es',
        referrer: 'https://www.linkedin.com/feed/',
        shareLinkId: extra.shareLinkId ?? null,
        source: extra.source ?? null,
      },
    });

  const cleanup = async () => {
    await prisma.curatedProfile.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await createE2eAdmin(prisma);
    token = await login(app);
    await cleanup();
    alfa = await createProfile(`${PREFIX}-alfa`);
    beta = await createProfile(`${PREFIX}-beta`);
    const link = await prisma.shareLink.create({
      data: {
        code: 'dfe2ecode1',
        label: 'Acme df-e2e',
        portal: 'linkedin',
        curatedProfileId: alfa.id,
      },
    });
    linkId = link.id;

    // Rango pedido en los tests: 2020-12-08 a 2020-12-14 (7 días). Anterior: 2020-12-01 a 2020-12-07.
    // alfa: 3 HUMAN en el rango (una con enlace y portal), 1 OWNER y 1 BOT; 2 HUMAN en el anterior.
    await visit(alfa.id, '2020-12-08T00:00:00.000Z', { shareLinkId: linkId, source: 'linkedin' });
    await visit(alfa.id, '2020-12-10T12:00:00.000Z', { locale: 'en' });
    await visit(alfa.id, '2020-12-14T23:59:59.999Z');
    await visit(alfa.id, '2020-12-09T10:00:00.000Z', { kind: 'OWNER' });
    await visit(alfa.id, '2020-12-09T11:00:00.000Z', { kind: 'BOT' });
    await visit(alfa.id, '2020-12-01T00:00:00.000Z');
    await visit(alfa.id, '2020-12-07T23:59:59.999Z', { locale: 'en' });
    // beta: 2 HUMAN en el rango y 1 en el anterior.
    await visit(beta.id, '2020-12-11T09:00:00.000Z');
    await visit(beta.id, '2020-12-12T09:00:00.000Z', { source: 'indeed' });
    await visit(beta.id, '2020-12-03T09:00:00.000Z');
    // Fuera de los dos períodos: no cuenta en ningún lado.
    await visit(beta.id, '2020-11-30T23:59:59.999Z');
    await visit(beta.id, '2020-12-15T00:00:00.000Z');
  });

  afterAll(async () => {
    await cleanup();
    await deleteE2eAdmin(prisma);
    await app.close();
  });

  it('401 sin sesión', async () => {
    await request(server()).get('/api/admin/analytics/views').expect(401);
  });

  describe('Filtro por perfil', () => {
    const RANGE = 'from=2020-12-08&to=2020-12-14';

    it('con profileId, todo el agregado cuenta solo ese perfil', async () => {
      const res = await views(`?${RANGE}&profileId=${alfa.id}`).expect(200);
      const body = res.body as Views;
      expect(body.total).toBe(3);
      expect(body.byProfile).toEqual([{ profileId: alfa.id, slug: alfa.slug, views: 3 }]);
      expect(body.byLocale).toEqual(
        expect.arrayContaining([
          { locale: 'es', views: 2 },
          { locale: 'en', views: 1 },
        ]),
      );
      expect(body.byDay.map((row) => row.day)).toEqual(['2020-12-08', '2020-12-10', '2020-12-14']);
      expect(body.byDay.reduce((sum, row) => sum + row.views, 0)).toBe(3);
      expect(body.byReferrer).toEqual([{ referrer: 'linkedin.com', views: 3 }]);
      expect(body.byShareLink).toEqual([
        expect.objectContaining({ shareLinkId: linkId, views: 1 }),
      ]);
      expect(body.bySource).toEqual([{ source: 'linkedin', views: 1 }]);
      // `byKind` cuenta los tres tipos, pero solo del perfil.
      expect(body.byKind).toEqual([
        { kind: 'HUMAN', views: 3 },
        { kind: 'OWNER', views: 1 },
        { kind: 'BOT', views: 1 },
      ]);
    });

    it('sin profileId, suma los perfiles y cada fila de byProfile trae su id', async () => {
      const res = await views(`?${RANGE}`).expect(200);
      const body = res.body as Views;
      const mine = body.byProfile.filter((row) => row.slug.startsWith(PREFIX));
      expect(mine).toEqual(
        expect.arrayContaining([
          { profileId: alfa.id, slug: alfa.slug, views: 3 },
          { profileId: beta.id, slug: beta.slug, views: 2 },
        ]),
      );
      expect(body.total).toBe(5);
    });

    it('un perfil archivado responde 200 con sus visitas', async () => {
      await auth(request(server()).post(`/api/admin/curated-profiles/${beta.id}/archive`)).expect(
        (res) => expect([200, 201, 204]).toContain(res.status),
      );
      try {
        const res = await views(`?${RANGE}&profileId=${beta.id}`).expect(200);
        expect((res.body as Views).total).toBe(2);
      } finally {
        await auth(
          request(server()).post(`/api/admin/curated-profiles/${beta.id}/unarchive`),
        ).expect((res) => expect([200, 201, 204]).toContain(res.status));
      }
    });

    it('un id que no existe responde 404 con el cuerpo de error estándar', async () => {
      const res = await views(`?${RANGE}&profileId=no-existe`).expect(404);
      expect(res.body).toEqual(expect.objectContaining({ statusCode: 404 }));
    });

    it('el rango inválido responde 400 antes que el 404 del perfil', async () => {
      await views('?from=2020-12-14&to=2020-12-08&profileId=no-existe').expect(400);
    });

    it('un profileId de más de 64 caracteres responde 400', async () => {
      await views(`?profileId=${'a'.repeat(65)}`).expect(400);
    });
  });

  describe('Período anterior', () => {
    it('previous trae los bordes y el total del período inmediatamente anterior', async () => {
      const res = await views('?from=2020-12-08&to=2020-12-14').expect(200);
      const body = res.body as Views;
      expect(body.previous.from).toBe('2020-12-01T00:00:00.000Z');
      expect(body.previous.to).toBe('2020-12-07T23:59:59.999Z');
      // alfa: 2 HUMAN y beta: 1 en el anterior; las visitas del 30/11 y del 15/12 quedan fuera.
      expect(body.previous.total).toBe(3);
    });

    it('con profileId, el anterior cuenta solo ese perfil', async () => {
      const res = await views(`?from=2020-12-08&to=2020-12-14&profileId=${alfa.id}`).expect(200);
      expect((res.body as Views).previous.total).toBe(2);
      const other = await views(`?from=2020-12-08&to=2020-12-14&profileId=${beta.id}`).expect(200);
      expect((other.body as Views).previous.total).toBe(1);
    });

    it('una visita en el borde cuenta en un solo período', async () => {
      // 2020-12-07T23:59:59.999Z es el último milisegundo del anterior; 2020-12-08T00:00:00.000Z, el primero del pedido.
      const current = await views(`?from=2020-12-08&to=2020-12-14&profileId=${alfa.id}`).expect(
        200,
      );
      const previous = await views(`?from=2020-12-01&to=2020-12-07&profileId=${alfa.id}`).expect(
        200,
      );
      expect((current.body as Views).total).toBe(3);
      expect((previous.body as Views).total).toBe(2);
      expect((current.body as Views).previous.total).toBe((previous.body as Views).total);
    });

    it('un período anterior sin visitas da 0', async () => {
      const res = await views(`?from=2020-12-01&to=2020-12-07&profileId=${alfa.id}`).expect(200);
      expect((res.body as Views).previous.total).toBe(0);
    });
  });

  describe('Igual que la salud del perfil (change 11)', () => {
    it('las visitas de 30 días del Dashboard filtrado coinciden con humanViews30d', async () => {
      const now = new Date();
      const profile = await createProfile(`${PREFIX}-ventana`);
      // Una visita en el primer instante de la ventana, una hoy y una un milisegundo antes (afuera).
      const start = healthViewsWindowStart(now);
      await visit(profile.id, start.toISOString());
      await visit(profile.id, new Date(start.getTime() + 5 * DAY_MS).toISOString());
      await visit(profile.id, new Date(now.getTime() - 1000).toISOString());
      await visit(profile.id, new Date(start.getTime() - 1).toISOString());
      await visit(profile.id, new Date(now.getTime() - 2000).toISOString(), { kind: 'BOT' });

      // El Dashboard pide el rango cerrado de `rangeOfDays(30)`: de la medianoche de hace 29 días a hoy.
      const today = now.toISOString().slice(0, 10);
      const dashboard = await views(
        `?from=${start.toISOString()}&to=${today}&profileId=${profile.id}`,
      ).expect(200);
      const health = await auth(
        request(server()).get(`/api/admin/consistency/curated-profiles/${profile.id}`),
      ).expect(200);
      expect((dashboard.body as Views).total).toBe(3);
      expect((health.body as { humanViews30d: number }).humanViews30d).toBe(
        (dashboard.body as Views).total,
      );
    });
  });
});
