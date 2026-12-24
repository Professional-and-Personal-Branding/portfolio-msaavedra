/**
 * E2E — change `add-application-from-job-posting`: `POST /api/admin/applications/register`.
 * Crea sus perfiles y vacantes de prueba (prefijo `reg-e2e`; las vacantes se importan por texto
 * pegado, sin red) y lo borra todo al final.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createE2eAdmin, createTestApp, deleteE2eAdmin, login } from './e2e-helpers';

const SLUG = 'reg-e2e-perfil';
const SLUG_BORRAR = 'reg-e2e-borrar';
const SLUGS = [SLUG, SLUG_BORRAR];
const COMPANY_PREFIX = 'E2E Reg';
const OWN_APPLICATIONS = { company: { startsWith: COMPANY_PREFIX } };
const KEY_A = '11111111-1111-4111-8111-111111111111';
const KEY_B = '22222222-2222-4222-8222-222222222222';
const KEY_C = '33333333-3333-4333-8333-333333333333';
const KEY_D = '44444444-4444-4444-8444-444444444444';
const KEYS = [KEY_A, KEY_B, KEY_C, KEY_D];

interface ApplicationBody {
  id: string;
  company: string;
  role: string;
  status: string;
  appliedAt: string | null;
  curatedProfileId: string | null;
  portal: string | null;
  jobPosting: { id: string; title: string } | null;
  shareLink: { id: string; code: string; label: string } | null;
  registrationKey?: unknown;
}

interface RegisterBody {
  created: boolean;
  application: ApplicationBody;
}

describe('Registrar la postulación en un paso (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let bearer: string;
  let profileId: string;
  let postingId: string;

  const server = () => app.getHttpServer();
  const auth = () => ({ Authorization: `Bearer ${bearer}` });
  const register = (over: Record<string, unknown> = {}) =>
    request(server())
      .post('/api/admin/applications/register')
      .set(auth())
      .send({
        company: `${COMPANY_PREFIX} Globex`,
        role: 'Backend Senior',
        createShareLink: false,
        registrationKey: KEY_A,
        ...over,
      });
  const links = (slug = SLUG) => prisma.shareLink.findMany({ where: { curatedProfile: { slug } } });

  async function createProfile(slug: string): Promise<string> {
    const res = await request(server())
      .post('/api/admin/curated-profiles')
      .set(auth())
      .send({
        slug,
        title: { es: slug, en: slug },
        headline: { es: 'Titular', en: 'Headline' },
        filterTags: [],
      });
    expect(res.status).toBe(201);
    return (res.body as { id: string }).id;
  }

  async function importPosting(extra: string): Promise<string> {
    const res = await request(server())
      .post('/api/admin/job-postings')
      .set(auth())
      .send({
        text: `Backend Senior\nBuscamos una persona con Java, Spring Boot y Kubernetes para el equipo. ${extra}`,
      });
    expect(res.status).toBe(201);
    return (res.body as { id: string }).id;
  }

  const wipeApplications = async () => {
    await prisma.application.deleteMany({
      where: { OR: [OWN_APPLICATIONS, { registrationKey: { in: KEYS } }] },
    });
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await wipeApplications();
    await prisma.curatedProfile.deleteMany({ where: { slug: { in: SLUGS } } });
    await createE2eAdmin(prisma);
    bearer = await login(app);
    profileId = await createProfile(SLUG);
    postingId = await importPosting('Vacante para registrar postulaciones e2e.');
  });

  afterAll(async () => {
    await wipeApplications();
    await prisma.jobPosting.deleteMany({ where: { id: postingId } });
    await prisma.curatedProfile.deleteMany({ where: { slug: { in: SLUGS } } });
    await deleteE2eAdmin(prisma);
    await app.close();
  });

  afterEach(async () => {
    await wipeApplications();
    await prisma.shareLink.deleteMany({ where: { curatedProfile: { slug: { in: SLUGS } } } });
  });

  describe('Registro de una postulación en un paso', () => {
    it('con enlace: 201, DRAFT sin fecha, vacante y enlace con la etiqueta «empresa · puesto»', async () => {
      const res = await register({
        curatedProfileId: profileId,
        jobPostingId: postingId,
        createShareLink: true,
        portal: 'Lever',
      });
      expect(res.status).toBe(201);
      const body = res.body as RegisterBody;
      expect(body.created).toBe(true);
      expect(body.application).toMatchObject({
        status: 'DRAFT',
        appliedAt: null,
        curatedProfileId: profileId,
        portal: 'lever',
        jobPosting: { id: postingId, title: expect.any(String) as string },
        shareLink: { label: `${COMPANY_PREFIX} Globex · Backend Senior` },
      });
      expect(body.application.shareLink?.code).toHaveLength(10);
      expect(body.application).not.toHaveProperty('registrationKey');
      const created = await links();
      expect(created).toHaveLength(1);
      expect(created[0]).toMatchObject({ kind: 'MANUAL', portal: 'lever' });
    });

    it('sin enlace ni perfil: 201 con shareLink null y la vacante', async () => {
      const res = await register({ jobPostingId: postingId });
      expect(res.status).toBe(201);
      expect((res.body as RegisterBody).application).toMatchObject({
        shareLink: null,
        curatedProfileId: null,
        jobPosting: { id: postingId },
      });
    });

    it.each([
      ['enlace sin perfil', { createShareLink: true }],
      ['vacante inexistente', { jobPostingId: 'no-existe' }],
      ['perfil inexistente', { curatedProfileId: 'no-existe', createShareLink: true }],
      ['status en el cuerpo', { status: 'APPLIED' }],
      ['appliedAt en el cuerpo', { appliedAt: '2026-12-01' }],
      ['shareLinkId en el cuerpo', { shareLinkId: 'x' }],
      ['clave que no es UUID', { registrationKey: 'abc' }],
    ])('%s: 400 y no se crea nada', async (_name, over) => {
      const res = await register(over);
      expect(res.status).toBe(400);
      expect(await prisma.application.count({ where: OWN_APPLICATIONS })).toBe(0);
      expect(await links()).toHaveLength(0);
    });

    it('sin sesión: 401 y no se crea nada', async () => {
      const res = await request(server())
        .post('/api/admin/applications/register')
        .send({
          company: `${COMPANY_PREFIX} Sin sesión`,
          role: 'x',
          createShareLink: false,
          registrationKey: KEY_A,
        });
      expect(res.status).toBe(401);
      expect(await prisma.application.count({ where: OWN_APPLICATIONS })).toBe(0);
    });
  });

  describe('Registro idempotente', () => {
    it('doble clic: 201 y luego 200 con el mismo id y código, y un solo enlace', async () => {
      const over = { curatedProfileId: profileId, createShareLink: true };
      const first = await register(over);
      const second = await register({ ...over, company: `${COMPANY_PREFIX} Distinta` });
      expect(first.status).toBe(201);
      expect(second.status).toBe(200);
      const a = first.body as RegisterBody;
      const b = second.body as RegisterBody;
      expect(b.created).toBe(false);
      expect(b.application.id).toBe(a.application.id);
      expect(b.application.shareLink?.code).toBe(a.application.shareLink?.code);
      expect(b.application.company).toBe(`${COMPANY_PREFIX} Globex`);
      expect(await links()).toHaveLength(1);
    });

    it('carrera: dos POST en paralelo dejan una postulación, un enlace y ningún 500', async () => {
      const over = { curatedProfileId: profileId, createShareLink: true, registrationKey: KEY_B };
      const [a, b] = await Promise.all([register(over), register(over)]);
      expect([a.status, b.status].sort()).toEqual([200, 201]);
      expect(await prisma.application.count({ where: { registrationKey: KEY_B } })).toBe(1);
      expect(await links()).toHaveLength(1);
      expect((a.body as RegisterBody).application.id).toBe((b.body as RegisterBody).application.id);
    });

    it('reanudar: una fila sin enlace con la clave se completa al repetir', async () => {
      const half = await register({
        curatedProfileId: profileId,
        createShareLink: false,
        registrationKey: KEY_C,
      });
      expect(half.status).toBe(201);
      expect(await links()).toHaveLength(0);
      const res = await register({
        curatedProfileId: profileId,
        createShareLink: true,
        registrationKey: KEY_C,
      });
      expect(res.status).toBe(200);
      const body = res.body as RegisterBody;
      expect(body.created).toBe(false);
      expect(body.application.shareLink?.code).toHaveLength(10);
      expect(await links()).toHaveLength(1);
    });
  });

  describe('Vínculo de la postulación con su vacante', () => {
    it('borrar la vacante deja la postulación con jobPosting null y su perfil y enlace', async () => {
      const id = await importPosting('Vacante que se borra.');
      const res = await register({
        curatedProfileId: profileId,
        jobPostingId: id,
        createShareLink: true,
        registrationKey: KEY_D,
      });
      expect(res.status).toBe(201);
      const made = (res.body as RegisterBody).application;
      await request(server()).delete(`/api/admin/job-postings/${id}`).set(auth()).expect(204);
      const read = await request(server()).get(`/api/admin/applications/${made.id}`).set(auth());
      expect(read.status).toBe(200);
      expect(read.body).toMatchObject({
        jobPosting: null,
        company: made.company,
        role: made.role,
        curatedProfileId: profileId,
        shareLink: { id: made.shareLink?.id },
      });
    });

    it('la purga perezosa del texto no quita el vínculo', async () => {
      const id = await importPosting('Vacante cuyo texto vence.');
      const res = await register({ jobPostingId: id });
      expect(res.status).toBe(201);
      await prisma.jobPosting.update({
        where: { id },
        data: { textPurgeAt: new Date('2020-01-01T00:00:00Z') },
      });
      await request(server()).get('/api/admin/job-postings').set(auth()).expect(200);
      const row = await prisma.jobPosting.findUnique({ where: { id } });
      expect(row?.description).toBeNull();
      const read = await request(server())
        .get(`/api/admin/applications/${(res.body as RegisterBody).application.id}`)
        .set(auth());
      expect((read.body as ApplicationBody).jobPosting).toMatchObject({ id });
      await prisma.application.deleteMany({ where: OWN_APPLICATIONS });
      await prisma.jobPosting.delete({ where: { id } });
    });

    it('el alta manual con jobPostingId o registrationKey: 400 por campo desconocido', async () => {
      for (const extra of [{ jobPostingId: postingId }, { registrationKey: KEY_A }]) {
        const res = await request(server())
          .post('/api/admin/applications')
          .set(auth())
          .send({ company: `${COMPANY_PREFIX} Manual`, role: 'x', ...extra });
        expect(res.status).toBe(400);
      }
    });

    it('el PATCH tampoco acepta jobPostingId', async () => {
      const made = (await register({ jobPostingId: postingId })).body as RegisterBody;
      const res = await request(server())
        .patch(`/api/admin/applications/${made.application.id}`)
        .set(auth())
        .send({ jobPostingId: null });
      expect(res.status).toBe(400);
    });

    it('la lista trae el título de la vacante de cada postulación', async () => {
      await register({ jobPostingId: postingId, registrationKey: KEY_A });
      const list = await request(server()).get('/api/admin/applications').set(auth()).expect(200);
      const mine = (list.body as ApplicationBody[]).filter((row) =>
        row.company.startsWith(COMPANY_PREFIX),
      );
      expect(mine).toHaveLength(1);
      expect(mine[0].jobPosting?.id).toBe(postingId);
    });
  });

  describe('Borrar el perfil', () => {
    it('la postulación queda sin perfil ni enlace', async () => {
      const id = await createProfile(SLUG_BORRAR);
      const res = await register({ curatedProfileId: id, createShareLink: true });
      expect(res.status).toBe(201);
      await request(server()).delete(`/api/admin/curated-profiles/${id}`).set(auth()).expect(204);
      const read = await request(server())
        .get(`/api/admin/applications/${(res.body as RegisterBody).application.id}`)
        .set(auth());
      expect(read.status).toBe(200);
      expect(read.body).toMatchObject({
        curatedProfileId: null,
        shareLink: null,
        profileSlug: null,
      });
    });
  });

  describe('Ruta pública', () => {
    it('el cuerpo de GET /api/curated-profiles/:slug no cambia con el registro', async () => {
      const url = `/api/curated-profiles/${SLUG}`;
      const before = await request(server()).get(url).expect(200);
      await register({
        curatedProfileId: profileId,
        createShareLink: true,
        jobPostingId: postingId,
      });
      const after = await request(server()).get(url).expect(200);
      expect(after.body).toEqual(before.body);
    });
  });
});
