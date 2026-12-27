/**
 * E2E — change `add-application-follow-up`: próxima acción (`nextActionAt`) y postulación
 * estancada (`stale`) en `/api/admin/applications`. Las fechas se calculan a partir del día UTC de
 * la corrida; `statusChangedAt` se mueve con Prisma para no esperar días. Borra todo al final.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createE2eAdmin, createTestApp, deleteE2eAdmin, login } from './e2e-helpers';

const COMPANY_PREFIX = 'E2E Seguimiento';
const DAY_MS = 86_400_000;

interface FollowUpBody {
  id: string;
  status: string;
  nextActionAt: string | null;
  stale: boolean;
  statusChangedAt: string;
}

/** `AAAA-MM-DD` del día UTC de la corrida desplazado `days` días. */
function day(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);
}

describe('Postulaciones: seguimiento (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let bearer: string;

  const server = () => app.getHttpServer();
  const auth = () => ({ Authorization: `Bearer ${bearer}` });
  const apps = '/api/admin/applications';
  const create = (over: Record<string, unknown> = {}) =>
    request(server())
      .post(apps)
      .set(auth())
      .send({ company: `${COMPANY_PREFIX} Globex`, role: 'Backend Senior', ...over });
  const patch = (id: string, over: Record<string, unknown>) =>
    request(server()).patch(`${apps}/${id}`).set(auth()).send(over);

  async function created(over: Record<string, unknown> = {}): Promise<FollowUpBody> {
    const res = await create(over);
    expect(res.status).toBe(201);
    return res.body as FollowUpBody;
  }

  const wipe = () =>
    prisma.application.deleteMany({ where: { company: { startsWith: COMPANY_PREFIX } } });

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await wipe();
    await createE2eAdmin(prisma);
    bearer = await login(app);
  });

  afterAll(async () => {
    await wipe();
    await deleteE2eAdmin(prisma);
    await app.close();
  });

  afterEach(wipe);

  describe('Próxima acción de una postulación', () => {
    it('Sin campo: el alta trae nextActionAt null', async () => {
      expect((await created()).nextActionAt).toBeNull();
    });

    it('Fecha válida: queda guardada y no cambia statusChangedAt', async () => {
      const made = await created({ status: 'APPLIED' });
      const res = await patch(made.id, { nextActionAt: day(3) });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ nextActionAt: day(3), status: 'APPLIED' });
      expect((res.body as FollowUpBody).statusChangedAt).toBe(made.statusChangedAt);
    });

    it('Fecha vencida: se admite', async () => {
      const made = await created({ status: 'APPLIED' });
      const res = await patch(made.id, { nextActionAt: day(-20) });
      expect(res.status).toBe(200);
      expect((res.body as FollowUpBody).nextActionAt).toBe(day(-20));
    });

    it('Fecha inválida o lejana: 400 y la postulación no cambia', async () => {
      const made = await created({ status: 'APPLIED', nextActionAt: day(2) });
      for (const nextActionAt of ['2026-02-30', day(366), 'mañana']) {
        await patch(made.id, { nextActionAt }).expect(400);
      }
      const read = await request(server()).get(`${apps}/${made.id}`).set(auth()).expect(200);
      expect((read.body as FollowUpBody).nextActionAt).toBe(day(2));
    });

    it('el borde de 365 días es válido', async () => {
      const made = await created({ status: 'APPLIED' });
      await patch(made.id, { nextActionAt: day(365) }).expect(200);
    });

    it('null la quita', async () => {
      const made = await created({ status: 'APPLIED', nextActionAt: day(2) });
      const res = await patch(made.id, { nextActionAt: null }).expect(200);
      expect((res.body as FollowUpBody).nextActionAt).toBeNull();
    });

    it('Cerrada con fecha: el PATCH y el alta dan 400 y no escriben nada', async () => {
      const made = await created({ status: 'APPLIED' });
      await patch(made.id, { status: 'WITHDRAWN', nextActionAt: day(4) }).expect(400);
      const read = await request(server()).get(`${apps}/${made.id}`).set(auth()).expect(200);
      expect((read.body as FollowUpBody).status).toBe('APPLIED');
      await create({ status: 'ACCEPTED', nextActionAt: day(1) }).expect(400);
    });

    it('el vaciado ocurre exactamente al pasar a ACCEPTED, REJECTED y WITHDRAWN', async () => {
      const closing: [string, string][] = [
        ['OFFER', 'ACCEPTED'],
        ['APPLIED', 'REJECTED'],
        ['INTERVIEWING', 'WITHDRAWN'],
      ];
      for (const [from, to] of closing) {
        const made = await created({ status: from, nextActionAt: day(5) });
        const res = await patch(made.id, { status: to }).expect(200);
        expect(res.body).toMatchObject({ status: to, nextActionAt: null });
      }
    });

    it('Otro cambio de estado la conserva y reabrir la deja nula', async () => {
      const made = await created({ status: 'APPLIED', nextActionAt: day(5) });
      const moved = await patch(made.id, { status: 'INTERVIEWING' }).expect(200);
      expect((moved.body as FollowUpBody).nextActionAt).toBe(day(5));
      await patch(made.id, { status: 'REJECTED' }).expect(200);
      const reopened = await patch(made.id, { status: 'APPLIED' }).expect(200);
      expect((reopened.body as FollowUpBody).nextActionAt).toBeNull();
    });

    it('401 sin sesión', async () => {
      await request(server())
        .patch(`${apps}/x`)
        .send({ nextActionAt: day(1) })
        .expect(401);
    });
  });

  describe('Postulación estancada', () => {
    async function moveStatusChange(id: string, days: number): Promise<void> {
      await prisma.application.update({
        where: { id },
        data: { statusChangedAt: new Date(Date.now() - days * DAY_MS) },
      });
    }

    it('APPLIED hace 15 días está estancada; hace 13, no', async () => {
      const old = await created({ status: 'APPLIED' });
      const recent = await created({ status: 'APPLIED' });
      await moveStatusChange(old.id, 15);
      await moveStatusChange(recent.id, 13);
      const list = await request(server()).get(apps).set(auth()).expect(200);
      const byId = new Map((list.body as FollowUpBody[]).map((a) => [a.id, a]));
      expect(byId.get(old.id)?.stale).toBe(true);
      expect(byId.get(recent.id)?.stale).toBe(false);
      const one = await request(server()).get(`${apps}/${old.id}`).set(auth()).expect(200);
      expect((one.body as FollowUpBody).stale).toBe(true);
    });

    it('una cerrada con 90 días no está estancada y cambiar de estado reinicia', async () => {
      const closed = await created({ status: 'REJECTED' });
      await moveStatusChange(closed.id, 90);
      const read = await request(server()).get(`${apps}/${closed.id}`).set(auth()).expect(200);
      expect((read.body as FollowUpBody).stale).toBe(false);

      const stuck = await created({ status: 'APPLIED' });
      await moveStatusChange(stuck.id, 20);
      const moved = await patch(stuck.id, { status: 'INTERVIEWING' }).expect(200);
      expect((moved.body as FollowUpBody).stale).toBe(false);
    });
  });
});
