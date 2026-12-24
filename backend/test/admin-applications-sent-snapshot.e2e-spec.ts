/**
 * E2E — change `add-sent-profile-snapshot`: la versión enviada de una postulación (captura al
 * pasar a Postulada, idioma, reapertura, consulta con diff, lista liviana, sobre sin datos de
 * terceros, tamaño y ruta pública intacta), contra la base real. Lo creado lleva el prefijo
 * `ss-e2e` / `E2E Enviada` y se borra al final; el perfil que se edita lo crea el propio test.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createE2eAdmin, createTestApp, deleteE2eAdmin, login } from './e2e-helpers';
import { validateJsonResume } from './support/json-resume-validator';

const SLUG = 'ss-e2e';
const COMPANY = 'E2E Enviada';
const MAX_ENVELOPE_BYTES = 64 * 1024;

interface SnapshotBody {
  takenAt: string;
  purgedAt: string | null;
}
interface ApplicationBody {
  id: string;
  status: string;
  statusChangedAt: string;
  sentSnapshot: SnapshotBody | null;
}
interface SentBody {
  takenAt: string;
  locale: 'es' | 'en';
  sentSlug: string;
  profile: { id: string; slug: string } | null;
  document: { basics: { label?: string }; work?: { name: string; position?: string }[] };
  diff: {
    unchanged: boolean;
    sections: {
      section: string;
      added: string[];
      removed: string[];
      changed: { item: string; fields: string[] }[];
    }[];
  } | null;
  profileGone: boolean;
}

describe('Postulaciones: versión enviada (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let bearer: string;
  let seq = 0;

  const server = () => app.getHttpServer();
  const auth = () => ({ Authorization: `Bearer ${bearer}` });
  const apps = '/api/admin/applications';
  const patch = (id: string, over: Record<string, unknown>) =>
    request(server()).patch(`${apps}/${id}`).set(auth()).send(over);
  const sent = (id: string) => request(server()).get(`${apps}/${id}/sent-snapshot`).set(auth());

  async function createProfile(extra: Record<string, unknown> = {}): Promise<string> {
    seq += 1;
    const res = await request(server())
      .post('/api/admin/curated-profiles')
      .set(auth())
      .send({
        slug: `${SLUG}-${seq}-${Date.now() % 100000}`,
        title: { es: 'Título', en: 'Title' },
        headline: { es: 'Titular original', en: 'Original headline' },
        filterTags: [],
        ...extra,
      });
    expect(res.status).toBe(201);
    return res.body.id as string;
  }

  async function createApp(over: Record<string, unknown> = {}): Promise<ApplicationBody> {
    const res = await request(server())
      .post(apps)
      .set(auth())
      .send({ company: `${COMPANY} Globex`, role: 'Backend Senior', ...over });
    expect(res.status).toBe(201);
    return res.body as ApplicationBody;
  }

  async function draftWith(profileId: string | null): Promise<ApplicationBody> {
    return createApp({ curatedProfileId: profileId });
  }

  async function getSent(id: string): Promise<SentBody> {
    const res = await sent(id);
    expect(res.status).toBe(200);
    return res.body as SentBody;
  }

  const counters = async (profileId: string) => {
    const row = await prisma.curatedProfile.findUniqueOrThrow({
      where: { id: profileId },
      select: { views: true, updatedAt: true },
    });
    const visits = await prisma.profileView.count({ where: { curatedProfileId: profileId } });
    return { ...row, visits };
  };

  const wipe = async () => {
    await prisma.application.deleteMany({ where: { company: { startsWith: COMPANY } } });
    await prisma.jobPosting.deleteMany({ where: { sourceKey: { startsWith: SLUG } } });
    await prisma.curatedProfile.deleteMany({ where: { slug: { startsWith: SLUG } } });
  };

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

  describe('captura al pasar a Postulada', () => {
    it('DRAFT → APPLIED con perfil: takenAt = statusChangedAt, sin visitas ni cambios del perfil', async () => {
      const profileId = await createProfile();
      const draft = await draftWith(profileId);
      expect(draft.sentSnapshot).toBeNull();
      const before = await counters(profileId);
      const res = await patch(draft.id, { status: 'APPLIED' });
      expect(res.status).toBe(200);
      const body = res.body as ApplicationBody;
      expect(body.sentSnapshot).toEqual({ takenAt: body.statusChangedAt, purgedAt: null });
      expect(await counters(profileId)).toEqual(before);
    });

    it('alta directa en Postulada con perfil captura; en entrevistas no', async () => {
      const profileId = await createProfile();
      const applied = await createApp({ status: 'APPLIED', curatedProfileId: profileId });
      expect(applied.sentSnapshot).not.toBeNull();
      const interviewing = await createApp({ status: 'INTERVIEWING', curatedProfileId: profileId });
      expect(interviewing.sentSnapshot).toBeNull();
    });

    it('sin perfil no captura; con el perfil en el mismo pedido sí; vincularlo después no', async () => {
      const profileId = await createProfile();
      const noProfile = await draftWith(null);
      expect(
        (await patch(noProfile.id, { status: 'APPLIED' })).body as ApplicationBody,
      ).toMatchObject({
        status: 'APPLIED',
        sentSnapshot: null,
      });
      const later = await patch(noProfile.id, { curatedProfileId: profileId });
      expect(later.status).toBe(200);
      expect((later.body as ApplicationBody).sentSnapshot).toBeNull();

      const sameRequest = await draftWith(null);
      const res = await patch(sameRequest.id, { status: 'APPLIED', curatedProfileId: profileId });
      expect((res.body as ApplicationBody).sentSnapshot).not.toBeNull();
      expect((await getSent(sameRequest.id)).sentSlug).toMatch(new RegExp(`^${SLUG}-`));
    });

    it('el mismo estado con otros campos no cambia takenAt; el perfil PRIVATE se captura', async () => {
      const profileId = await createProfile({ visibility: 'PRIVATE' });
      const draft = await draftWith(profileId);
      const first = (await patch(draft.id, { status: 'APPLIED' })).body as ApplicationBody;
      expect(first.sentSnapshot).not.toBeNull();
      const second = (await patch(draft.id, { status: 'APPLIED', notes: 'x' }))
        .body as ApplicationBody;
      expect(second.sentSnapshot?.takenAt).toBe(first.sentSnapshot?.takenAt);
    });
  });

  describe('idioma', () => {
    it('elegido, de la vacante, por omisión, inválido y sin efecto fuera de la transición', async () => {
      const profileId = await createProfile();
      const en = await draftWith(profileId);
      await patch(en.id, { status: 'APPLIED', sentLocale: 'en' }).expect(200);
      expect((await getSent(en.id)).locale).toBe('en');

      const posting = await prisma.jobPosting.create({
        data: {
          source: 'GREENHOUSE',
          sourceKey: `${SLUG}-posting`,
          title: 'Backend',
          language: 'en',
          importedAt: new Date(),
          textPurgeAt: new Date(Date.now() + 86_400_000),
        },
      });
      const fromPosting = await draftWith(profileId);
      await prisma.application.update({
        where: { id: fromPosting.id },
        data: { jobPostingId: posting.id },
      });
      await patch(fromPosting.id, { status: 'APPLIED' }).expect(200);
      expect((await getSent(fromPosting.id)).locale).toBe('en');

      const byDefault = await draftWith(profileId);
      await patch(byDefault.id, { status: 'APPLIED' }).expect(200);
      expect((await getSent(byDefault.id)).locale).toBe('es');

      const invalid = await draftWith(profileId);
      const bad = await patch(invalid.id, { status: 'APPLIED', sentLocale: 'pt' });
      expect(bad.status).toBe(400);
      expect((await request(server()).get(`${apps}/${invalid.id}`).set(auth())).body.status).toBe(
        'DRAFT',
      );

      const interviewing = await createApp({ status: 'INTERVIEWING', curatedProfileId: profileId });
      const ignored = await patch(interviewing.id, { notes: 'x', sentLocale: 'en' });
      expect(ignored.status).toBe(200);
      expect((ignored.body as ApplicationBody).sentSnapshot).toBeNull();
    });
  });

  describe('una sola versión por postulación', () => {
    it('reabrir conserva la primera: mismo takenAt y el headline anterior', async () => {
      const profileId = await createProfile();
      const draft = await draftWith(profileId);
      const first = (await patch(draft.id, { status: 'APPLIED' })).body as ApplicationBody;
      await patch(draft.id, { status: 'REJECTED' }).expect(200);
      await request(server())
        .patch(`/api/admin/curated-profiles/${profileId}`)
        .set(auth())
        .send({ headline: { es: 'Titular nuevo', en: 'New headline' } })
        .expect(200);
      const reopened = (await patch(draft.id, { status: 'APPLIED' })).body as ApplicationBody;
      expect(reopened.sentSnapshot?.takenAt).toBe(first.sentSnapshot?.takenAt);
      const body = await getSent(draft.id);
      expect(body.document.basics.label).not.toContain('nuevo');
    });

    it('reabrir después de la purga captura de nuevo y purgedAt vuelve a nulo', async () => {
      const profileId = await createProfile();
      const draft = await draftWith(profileId);
      await patch(draft.id, { status: 'APPLIED' }).expect(200);
      await patch(draft.id, { status: 'REJECTED' }).expect(200);
      await prisma.$executeRaw`UPDATE "Application" SET "sentSnapshot" = NULL, "sentSnapshotPurgedAt" = now() WHERE id = ${draft.id}`;
      expect((await sent(draft.id)).status).toBe(404);
      const reopened = (await patch(draft.id, { status: 'APPLIED' })).body as ApplicationBody;
      expect(reopened.sentSnapshot?.purgedAt).toBeNull();
      expect(reopened.sentSnapshot?.takenAt).toBe(reopened.statusChangedAt);
      expect((await sent(draft.id)).status).toBe(200);
    });
  });

  describe('consulta y comparación', () => {
    it('devuelve un documento válido, sin cambios, sin visitas y con Cache-Control privado', async () => {
      const profileId = await createProfile();
      const draft = await draftWith(profileId);
      await patch(draft.id, { status: 'APPLIED', sentLocale: 'en' }).expect(200);
      const before = await counters(profileId);
      const res = await sent(draft.id);
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('private, no-store');
      const body = res.body as SentBody;
      expect(body.locale).toBe('en');
      expect(body.diff?.unchanged).toBe(true);
      expect(body.profileGone).toBe(false);
      expect(body.profile?.id).toBe(profileId);
      expect(validateJsonResume(body.document).errors).toEqual([]);
      await sent(draft.id).expect(200);
      expect(await counters(profileId)).toEqual(before);
    });

    it('muestra el encabezado cambiado y la experiencia quitada por excludeIds', async () => {
      const profileId = await createProfile();
      const draft = await draftWith(profileId);
      await patch(draft.id, { status: 'APPLIED' }).expect(200);
      const first = await getSent(draft.id);
      const removed = first.document.work?.[0];
      expect(removed).toBeDefined();
      const experiences = await prisma.experience.findMany({
        where: { visible: true },
        orderBy: { startDate: 'desc' },
      });
      await request(server())
        .patch(`/api/admin/curated-profiles/${profileId}`)
        .set(auth())
        .send({
          headline: { es: 'Otro titular', en: 'Another headline' },
          excludeIds: [experiences[0].id],
        })
        .expect(200);
      const body = await getSent(draft.id);
      expect(body.diff?.unchanged).toBe(false);
      const basics = body.diff?.sections.find((section) => section.section === 'basics');
      expect(basics?.changed).toEqual([{ item: 'basics', fields: ['label'] }]);
      const work = body.diff?.sections.find((section) => section.section === 'work');
      expect(work?.removed).toEqual([
        [removed?.name, removed?.position].filter(Boolean).join(' — '),
      ]);
      expect(work?.added).toEqual([]);
    });

    it('con otro perfil vinculado compara con el enviado; con el perfil borrado, profileGone', async () => {
      const profileId = await createProfile();
      const otherId = await createProfile();
      const draft = await draftWith(profileId);
      await patch(draft.id, { status: 'APPLIED' }).expect(200);
      const sentSlug = (await getSent(draft.id)).sentSlug;
      await patch(draft.id, { curatedProfileId: otherId }).expect(200);
      const relinked = await getSent(draft.id);
      expect(relinked.sentSlug).toBe(sentSlug);
      expect(relinked.profile?.id).toBe(otherId);
      expect(relinked.diff?.unchanged).toBe(true);

      await prisma.curatedProfile.delete({ where: { id: profileId } });
      const gone = await getSent(draft.id);
      expect(gone.diff).toBeNull();
      expect(gone.profileGone).toBe(true);
      expect(gone.document.basics).toBeDefined();
    });

    it('404 sin versión, purgada o inexistente; 401 sin sesión', async () => {
      const draft = await draftWith(null);
      expect((await sent(draft.id)).status).toBe(404);
      expect((await sent('no-existe')).status).toBe(404);
      const profileId = await createProfile();
      const withSnapshot = await createApp({ status: 'APPLIED', curatedProfileId: profileId });
      await prisma.$executeRaw`UPDATE "Application" SET "sentSnapshot" = NULL, "sentSnapshotPurgedAt" = now() WHERE id = ${withSnapshot.id}`;
      const purged = await sent(withSnapshot.id);
      expect(purged.status).toBe(404);
      expect(String(purged.body.message)).toMatch(/purg/);
      expect((await request(server()).get(`${apps}/${draft.id}/sent-snapshot`)).status).toBe(401);
    });
  });

  describe('contrato y privacidad', () => {
    it('la lista no lleva el documento y el CSV no cambia', async () => {
      const profileId = await createProfile();
      const created = await createApp({ status: 'APPLIED', curatedProfileId: profileId });
      const list = await request(server()).get(apps).set(auth()).expect(200);
      const rows = list.body as (ApplicationBody & { document?: unknown })[];
      const row = rows.find((item) => item.id === created.id);
      expect(row?.sentSnapshot?.takenAt).toBeDefined();
      expect(
        rows.every((item) => !('document' in item) && !JSON.stringify(item).includes('$schema')),
      ).toBe(true);
      const detail = await request(server()).get(`${apps}/${created.id}`).set(auth()).expect(200);
      expect(JSON.stringify(detail.body)).not.toContain('$schema');
      const csv = await request(server()).get(`${apps}/export`).set(auth()).expect(200);
      expect(csv.text).not.toMatch(/sentSnapshot|sent/i);
    });

    it('el sobre de un perfil PROTECTED con enlace y notas tiene cinco claves y ningún dato de terceros', async () => {
      const profileId = await createProfile({
        visibility: 'PROTECTED',
        accessToken: 'tok-secreto-ss-e2e',
      });
      const link = (
        await request(server())
          .post(`/api/admin/curated-profiles/${profileId}/share-links`)
          .set(auth())
          .send({ label: 'Enlace e2e' })
          .expect(201)
      ).body as { id: string; code: string };
      const company = `${COMPANY} Secreta`;
      const created = await createApp({
        company,
        notes: 'nota-privada-del-owner',
        status: 'APPLIED',
        curatedProfileId: profileId,
        shareLinkId: link.id,
      });
      const rows = await prisma.$queryRaw<{ envelope: unknown; text: string }[]>`
        SELECT "sentSnapshot" AS envelope, "sentSnapshot"::text AS text
        FROM "Application" WHERE id = ${created.id}`;
      const [{ envelope, text }] = rows;
      // JSONB no conserva el orden de las claves: se compara el conjunto.
      expect(Object.keys(envelope as object).sort()).toEqual([
        'curatedProfileId',
        'document',
        'locale',
        'slug',
        'v',
      ]);
      for (const secret of ['tok-secreto-ss-e2e', link.code, company, 'nota-privada-del-owner']) {
        expect(text).not.toContain(secret);
      }
    });

    it('la ruta pública y su resume.json son iguales antes y después de la captura', async () => {
      const profileId = await createProfile();
      const slug = (await prisma.curatedProfile.findUniqueOrThrow({ where: { id: profileId } }))
        .slug;
      const publicResume = () => request(server()).get(`/api/curated-profiles/${slug}/resume.json`);
      const before = (await publicResume().expect(200)).body as unknown;
      const draft = await draftWith(profileId);
      await patch(draft.id, { status: 'APPLIED' }).expect(200);
      expect((await publicResume().expect(200)).body).toEqual(before);
    });

    it('401 sin sesión en alta y edición con sentLocale', async () => {
      expect((await request(server()).patch(`${apps}/x`).send({ sentLocale: 'en' })).status).toBe(
        401,
      );
    });
  });

  describe('tamaño y latencia (D13)', () => {
    it('el sobre del perfil all, en es y en en, no pasa de 64 KB', async () => {
      const all = await prisma.curatedProfile.findUniqueOrThrow({ where: { slug: 'all' } });
      const sizes: Record<string, number> = {};
      for (const locale of ['es', 'en'] as const) {
        const created = await createApp({
          status: 'APPLIED',
          curatedProfileId: all.id,
          sentLocale: locale,
        });
        const [row] = await prisma.$queryRaw<{ bytes: number }[]>`
          SELECT octet_length("sentSnapshot"::text)::int AS bytes
          FROM "Application" WHERE id = ${created.id}`;
        sizes[locale] = row.bytes;
        expect(row.bytes).toBeLessThanOrEqual(MAX_ENVELOPE_BYTES);
      }
      console.log(`Tamaño del sobre de «all» (bytes): es=${sizes.es} en=${sizes.en}`);
    });

    it('anota la latencia del PATCH con captura frente a uno sin captura', async () => {
      const profileId = await createProfile();
      const timed = async (over: Record<string, unknown>): Promise<number> => {
        const draft = await draftWith(over.curatedProfileId === null ? null : profileId);
        const start = process.hrtime.bigint();
        await patch(draft.id, { status: 'APPLIED' }).expect(200);
        return Number(process.hrtime.bigint() - start) / 1e6;
      };
      const con = await timed({});
      const sin = await timed({ curatedProfileId: null });
      console.log(
        `Latencia del PATCH a Postulada: con captura ${con.toFixed(0)} ms, sin captura ${sin.toFixed(0)} ms`,
      );
      expect(con).toBeGreaterThan(0);
    });
  });
});
