/**
 * E2E — change `add-admin-session-reauth`: `expiresAt` en `GET /api/auth/me` (solo ese dato, sin
 * renovación) y el contrato que hace seguro reintentar `PATCH`/`PUT` y volver a ofrecer
 * `POST`/`DELETE` (D7). Usa administradores PROPIOS (`reauth-e2e-*`) y un perfil propio
 * (`reauth-e2e-perfil`), creados y borrados acá, para no tocar la sesión de `E2E_ADMIN`.
 */
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createE2eAdmin, createTestApp, deleteE2eAdmin, sessionCookieOf } from './e2e-helpers';

const EMAILS = {
  main: 'reauth-e2e-main@example.com',
  other: 'reauth-e2e-other@example.com',
};
const PASSWORD = 'Reauth-e2e-pass-123!';
const SLUG = 'reauth-e2e-perfil';
const APPLICATION_COMPANY = 'Reauth E2E SA';

describe('Reautenticación de la sesión del panel (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminId: string;
  let profileId: string;

  const server = () => app.getHttpServer();
  const jwt = () => new JwtService({ secret: process.env.JWT_SECRET as string });
  const login = (email = EMAILS.main) =>
    request(server()).post('/api/auth/login').send({ email, password: PASSWORD });
  const cookieOf = (res: request.Response): string => {
    const cookie = sessionCookieOf(res.get('Set-Cookie'));
    if (!cookie) throw new Error('el login no emitió la cookie de sesión');
    return cookie.split(';')[0];
  };
  const expOf = (token: string): number => jwt().decode(token).exp;
  const iso = (exp: number) => new Date(exp * 1000).toISOString();

  /** Token con `exp` ya vencido, firmado con el secreto, para el administrador principal. */
  const expiredCookie = (): string => {
    const token = jwt().sign(
      { email: EMAILS.main, name: 'Reauth', sv: 0, exp: Math.floor(Date.now() / 1000) - 60 },
      { subject: adminId },
    );
    return `portfolio_session=${token}`;
  };

  const wipe = async () => {
    await prisma.application.deleteMany({ where: { company: APPLICATION_COMPANY } });
    await prisma.curatedProfile.deleteMany({ where: { slug: SLUG } });
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    for (const email of Object.values(EMAILS)) await deleteE2eAdmin(prisma, email);
    await wipe();
    ({ id: adminId } = await createE2eAdmin(prisma, {
      email: EMAILS.main,
      password: PASSWORD,
      name: 'Reauth E2E',
    }));
    await createE2eAdmin(prisma, { email: EMAILS.other, password: PASSWORD, name: 'Otro' });
    const cookie = cookieOf(await login());
    const created = await request(server())
      .post('/api/admin/curated-profiles')
      .set('Cookie', cookie)
      .send({
        slug: SLUG,
        title: { es: 'Título original', en: 'Original title' },
        headline: { es: 'Titular', en: 'Headline' },
        filterTags: [],
      });
    expect(created.status).toBe(201);
    profileId = created.body.id as string;
  });

  afterAll(async () => {
    await wipe();
    for (const email of Object.values(EMAILS)) await deleteE2eAdmin(prisma, email);
    await app.close();
  });

  describe('expiresAt en GET /api/auth/me', () => {
    it('vencimiento desde la cookie: es el exp del token, en ISO UTC', async () => {
      const res = await login();
      const cookie = cookieOf(res);
      const me = await request(server()).get('/api/auth/me').set('Cookie', cookie);
      expect(me.status).toBe(200);
      expect(me.body.expiresAt).toBe(iso(expOf(res.body.accessToken as string)));
    });

    it('el header tiene prioridad sobre la cookie', async () => {
      const first = await login();
      const cookie = cookieOf(first);
      // Un segundo login con otra duración de reloj: se firma a mano uno posterior con otro exp.
      const later = jwt().sign(
        { email: EMAILS.main, name: 'Reauth', sv: 0 },
        { subject: adminId, expiresIn: '3d' },
      );
      const me = await request(server())
        .get('/api/auth/me')
        .set('Cookie', cookie)
        .set('Authorization', `Bearer ${later}`);
      expect(me.status).toBe(200);
      expect(me.body.expiresAt).toBe(iso(expOf(later)));
      expect(me.body.expiresAt).not.toBe(iso(expOf(first.body.accessToken as string)));
    });

    it('solo cuatro claves y ningún valor contiene el JWT', async () => {
      const res = await login();
      const me = await request(server()).get('/api/auth/me').set('Cookie', cookieOf(res));
      expect(Object.keys(me.body).sort()).toEqual(['email', 'expiresAt', 'id', 'name']);
      const token = res.body.accessToken as string;
      expect(JSON.stringify(me.body)).not.toContain(token);
      expect(JSON.stringify(me.body)).not.toContain('sessionVersion');
      expect(JSON.stringify(me.body)).not.toContain('iat');
    });

    it('consultar no prolonga: mismo expiresAt y sin Set-Cookie', async () => {
      const cookie = cookieOf(await login());
      const a = await request(server()).get('/api/auth/me').set('Cookie', cookie);
      await new Promise((resolve) => setTimeout(resolve, 1100));
      const b = await request(server()).get('/api/auth/me').set('Cookie', cookie);
      expect(a.body.expiresAt).toBe(b.body.expiresAt);
      expect(a.get('Set-Cookie')).toBeUndefined();
      expect(b.get('Set-Cookie')).toBeUndefined();
    });

    it('sin ruta de renovación: POST /api/auth/refresh da 404 y no emite cookie', async () => {
      const cookie = cookieOf(await login());
      const res = await request(server()).post('/api/auth/refresh').set('Cookie', cookie);
      expect(res.status).toBe(404);
      expect(res.get('Set-Cookie')).toBeUndefined();
    });
  });

  describe('una escritura rechazada por sesión vencida no tiene efecto', () => {
    it('PATCH con la cookie vencida: 401 y el perfil conserva título y updatedAt', async () => {
      const before = await prisma.curatedProfile.findUniqueOrThrow({ where: { id: profileId } });
      const res = await request(server())
        .patch(`/api/admin/curated-profiles/${profileId}`)
        .set('Cookie', expiredCookie())
        .send({ title: { es: 'Cambiado', en: 'Changed' } });
      expect(res.status).toBe(401);
      const after = await prisma.curatedProfile.findUniqueOrThrow({ where: { id: profileId } });
      expect(after.title).toEqual(before.title);
      expect(after.updatedAt.getTime()).toBe(before.updatedAt.getTime());
    });

    it('POST con la cookie vencida: 401 y no cambia la cantidad de enlaces ni de postulaciones', async () => {
      const links = await prisma.shareLink.count({ where: { curatedProfileId: profileId } });
      const apps = await prisma.application.count({ where: { company: APPLICATION_COMPANY } });
      const link = await request(server())
        .post(`/api/admin/curated-profiles/${profileId}/share-links`)
        .set('Cookie', expiredCookie())
        .send({ label: 'No debería crearse' });
      const application = await request(server())
        .post('/api/admin/applications')
        .set('Cookie', expiredCookie())
        .send({ company: APPLICATION_COMPANY, role: 'Backend' });
      expect(link.status).toBe(401);
      expect(application.status).toBe(401);
      expect(await prisma.shareLink.count({ where: { curatedProfileId: profileId } })).toBe(links);
      expect(await prisma.application.count({ where: { company: APPLICATION_COMPANY } })).toBe(
        apps,
      );
    });

    it('reintento del PATCH después de volver a entrar: dos 200 con el mismo estado', async () => {
      const body = { title: { es: 'Reintentado', en: 'Retried' } };
      const stale = await request(server())
        .patch(`/api/admin/curated-profiles/${profileId}`)
        .set('Cookie', expiredCookie())
        .send(body);
      expect(stale.status).toBe(401);

      const cookie = cookieOf(await login());
      const first = await request(server())
        .patch(`/api/admin/curated-profiles/${profileId}`)
        .set('Cookie', cookie)
        .send(body);
      const second = await request(server())
        .patch(`/api/admin/curated-profiles/${profileId}`)
        .set('Cookie', cookie)
        .send(body);
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body.title).toEqual(first.body.title);
      expect(await prisma.curatedProfile.count({ where: { slug: SLUG } })).toBe(1);
      const row = await prisma.curatedProfile.findUniqueOrThrow({ where: { id: profileId } });
      expect(row.title).toEqual(body.title);
    });

    it('un POST repetido duplica: por eso el panel no reintenta los POST', async () => {
      const cookie = cookieOf(await login());
      const before = await prisma.shareLink.count({ where: { curatedProfileId: profileId } });
      const send = () =>
        request(server())
          .post(`/api/admin/curated-profiles/${profileId}/share-links`)
          .set('Cookie', cookie)
          .send({ label: 'Mismo cuerpo' });
      const first = await send();
      const second = await send();
      expect(first.status).toBe(201);
      expect(second.status).toBe(201);
      expect(second.body.id).not.toBe(first.body.id);
      expect(await prisma.shareLink.count({ where: { curatedProfileId: profileId } })).toBe(
        before + 2,
      );
    });
  });
});
