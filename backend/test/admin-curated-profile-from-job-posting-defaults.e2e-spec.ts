/**
 * E2E — change `add-intake-smart-defaults`: perfiles base sugeridos, borrador desde un perfil
 * base, slug neutro y vínculo `sourceJobPostingId`, contra la base real (la migración, la clave
 * foránea `SET NULL` y el adaptador Prisma incluidos). Las vacantes se crean por texto pegado o
 * como filas directas: ningún caso sale a internet. Todo lo creado lleva el prefijo `df-e2e` o el
 * tag `e2e-defaults-*` y se borra al final.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { BROWSER_UA, createE2eAdmin, createTestApp, deleteE2eAdmin, login } from './e2e-helpers';

const PREFIX = 'df-e2e';
const TAG_A = 'e2e-defaults-alfa';
const TAG_B = 'e2e-defaults-beta';
const TAG_C = 'e2e-defaults-gamma';
const TAG_D = 'e2e-defaults-delta';
const TEXT = `Backend Engineer\nBuscamos experiencia en e2e defaults alfa, e2e defaults beta, e2e defaults gamma y e2e defaults delta. Equipo remoto. ${PREFIX}.`;

interface Candidate {
  id: string;
  slug: string;
  visibility: string;
  matchedTags: string[];
  matchedCount: number;
  filterTagCount: number;
}

interface ProfileBody {
  id: string;
  slug: string;
  visibility: string;
  listed: boolean;
  accessToken: string | null;
  headline: unknown;
  filterTags: string[];
  includeIds: string[];
  excludeIds: string[];
  themeId: string | null;
  themeOverrides: unknown;
  layout: string;
  sectionsOrder: string[];
  sectionsHidden: string[];
  sourceJobPostingId: string | null;
  updatedAt: string;
  message?: string;
}

describe('Defaults al crear desde una vacante (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let bearer: string;
  let experienceId: string;
  let themeId: string;
  let publicBefore: unknown;
  const postingIds: string[] = [];
  /** Borradores creados desde vacantes: su slug sale de la vacante, no lleva el prefijo. */
  const draftIds: string[] = [];

  const server = () => app.getHttpServer();
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${bearer}`);
  const adminGet = (url: string) => auth(request(server()).get(url));
  const adminPost = (url: string) => auth(request(server()).post(url));
  const adminPatch = (url: string) => auth(request(server()).patch(url));

  const cleanup = async () => {
    await prisma.curatedProfile.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.curatedProfile.deleteMany({
      where: { title: { path: ['es'], string_starts_with: PREFIX } },
    });
  };

  async function createProfile(
    slug: string,
    extra: Record<string, unknown> = {},
  ): Promise<ProfileBody> {
    const res = await adminPost('/api/admin/curated-profiles').send({
      slug,
      title: { es: `${PREFIX} ${slug}`, en: `${PREFIX} ${slug}` },
      headline: { es: 'Titular propio', en: 'Own headline' },
      visibility: 'PRIVATE',
      listed: false,
      ...extra,
    });
    expect(res.status).toBe(201);
    return res.body as ProfileBody;
  }

  async function importPosting(text = TEXT): Promise<string> {
    const res = await adminPost('/api/admin/job-postings').send({ text });
    expect([200, 201]).toContain(res.status);
    const id = (res.body as { id: string }).id;
    postingIds.push(id);
    return id;
  }

  /** Vacante con empresa declarada, sin pasar por la importación (el texto pegado no la trae). */
  async function insertPosting(title: string, company: string | null): Promise<string> {
    const now = new Date();
    const row = await prisma.jobPosting.create({
      data: {
        source: 'PASTED',
        sourceKey: `${PREFIX}:${Math.random().toString(36).slice(2)}`,
        title,
        company,
        detectedTerms: [TAG_A],
        importedAt: now,
        textPurgeAt: new Date(now.getTime() + 90 * 86_400_000),
      },
    });
    postingIds.push(row.id);
    return row.id;
  }

  const fromPosting = async (body: Record<string, unknown>) => {
    const res = await adminPost('/api/admin/curated-profiles/from-job-posting').send(body);
    if (res.status === 201) draftIds.push((res.body as ProfileBody).id);
    return res;
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await cleanup();
    await createE2eAdmin(prisma);
    bearer = await login(app);
    const experience = await prisma.experience.create({
      data: {
        company: 'ACME E2E Defaults',
        role: { es: 'Rol', en: 'Role' },
        startDate: '2020-01',
        location: 'Remoto',
        summary: { es: 'x', en: 'x' },
        highlights: { es: [], en: [] },
        technologies: [],
        tags: [TAG_A, TAG_B, TAG_C, TAG_D],
        sector: [],
        visible: true,
      },
    });
    experienceId = experience.id;
    themeId = (await prisma.theme.findFirstOrThrow()).id;
    publicBefore = (await request(server()).get('/api/curated-profiles/tech-lead-dotnet')).body;
  });

  afterAll(async () => {
    // Perfiles primero: así la clave foránea no mueve nada que ya se quiere borrar.
    await cleanup();
    await prisma.curatedProfile.deleteMany({ where: { id: { in: draftIds } } });
    await prisma.jobPosting.deleteMany({ where: { id: { in: postingIds } } });
    await prisma.experience.delete({ where: { id: experienceId } });
    await deleteE2eAdmin(prisma);
    await app.close();
  });

  describe('perfiles base sugeridos', () => {
    let postingId: string;
    let archivedId: string;

    beforeAll(async () => {
      postingId = await importPosting();
      await createProfile(`${PREFIX}-p1`, { filterTags: [TAG_A, TAG_B, 'otro-x'] });
      await createProfile(`${PREFIX}-p2`, { filterTags: [TAG_A, 'otro-x'] });
      await createProfile(`${PREFIX}-p3`, {
        filterTags: [TAG_D, 'otro-y'],
        visibility: 'PROTECTED',
        accessToken: 'token-e2e-defaults-1234',
      });
      archivedId = (
        await createProfile(`${PREFIX}-archivado`, { filterTags: [TAG_A, TAG_B, TAG_C] })
      ).id;
      await adminPost(`/api/admin/curated-profiles/${archivedId}/archive`);
      await createProfile(`${PREFIX}-todo`, { filterTags: [] });
      await createProfile(`${PREFIX}-ajeno`, { filterTags: ['sin-relacion-e2e'] });
    });

    it('orden determinístico, privados incluidos y descartes', async () => {
      const res = await adminGet(
        `/api/admin/curated-profiles/base-candidates?jobPostingId=${postingId}`,
      );
      expect(res.status).toBe(200);
      const { candidates } = res.body as { candidates: Candidate[] };
      expect(candidates.map((c) => c.slug)).toEqual([
        `${PREFIX}-p1`,
        `${PREFIX}-p2`,
        `${PREFIX}-p3`,
      ]);
      expect(candidates[0]).toMatchObject({
        visibility: 'PRIVATE',
        matchedTags: [TAG_A, TAG_B],
        matchedCount: 2,
        filterTagCount: 3,
      });
      expect(candidates[2]).toMatchObject({ visibility: 'PROTECTED', matchedTags: [TAG_D] });
      expect(Object.keys(candidates[0]).sort()).toEqual([
        'filterTagCount',
        'id',
        'matchedCount',
        'matchedTags',
        'slug',
        'title',
        'visibility',
      ]);
    });

    it('errores: sin jobPostingId 400, vacante inexistente 404, sin sesión 401', async () => {
      expect((await adminGet('/api/admin/curated-profiles/base-candidates')).status).toBe(400);
      expect(
        (await adminGet('/api/admin/curated-profiles/base-candidates?jobPostingId=no-existe'))
          .status,
      ).toBe(404);
      expect(
        (
          await request(server()).get(
            `/api/admin/curated-profiles/base-candidates?jobPostingId=${postingId}`,
          )
        ).status,
      ).toBe(401);
    });

    it('la ruta va antes del id: no se interpreta base-candidates como un id', async () => {
      const res = await adminGet(
        `/api/admin/curated-profiles/base-candidates?jobPostingId=${postingId}`,
      );
      expect(res.body).toHaveProperty('candidates');
      expect((await adminGet('/api/admin/curated-profiles/base-candidates-x')).status).toBe(404);
    });
  });

  describe('borrador desde un perfil base', () => {
    it('hereda la estructura, nace privado aunque la base sea protegida y no toca la base', async () => {
      const base = await createProfile(`${PREFIX}-base`, {
        filterTags: [TAG_A],
        visibility: 'PROTECTED',
        listed: true,
        accessToken: 'token-e2e-defaults-5678',
        themeId,
        themeOverrides: { colors: { accent: '#5B2C87' } },
        layout: 'sidebar',
        sectionsOrder: ['skills', 'experience'],
        sectionsHidden: ['education'],
        excludeIds: ['exp-excluida-e2e'],
      });
      const postingId = await importPosting(`${TEXT} Con base.`);

      const res = await fromPosting({
        jobPostingId: postingId,
        filterTags: [TAG_B],
        baseProfileId: base.id,
      });
      expect(res.status).toBe(201);
      const body = res.body as ProfileBody;
      expect(body).toMatchObject({
        visibility: 'PRIVATE',
        listed: false,
        accessToken: null,
        headline: {},
        filterTags: [TAG_B],
        themeId,
        themeOverrides: { colors: { accent: '#5B2C87' } },
        layout: 'sidebar',
        sectionsOrder: ['skills', 'experience'],
        sectionsHidden: ['education'],
        excludeIds: ['exp-excluida-e2e'],
        includeIds: [],
        sourceJobPostingId: postingId,
      });
      const baseAfter = (await adminGet(`/api/admin/curated-profiles/${base.id}`))
        .body as ProfileBody;
      expect(baseAfter).toEqual(base);
    });

    it('un perfil base inexistente da 400 y no crea nada', async () => {
      const postingId = await importPosting(`${TEXT} Base inexistente.`);
      const before = await prisma.curatedProfile.count();
      const res = await fromPosting({
        jobPostingId: postingId,
        filterTags: [TAG_A],
        baseProfileId: 'no-existe',
      });
      expect(res.status).toBe(400);
      expect((res.body as ProfileBody).message).toBe('El perfil base ya no existe');
      expect(await prisma.curatedProfile.count()).toBe(before);
    });

    it('sin baseProfileId, o con uno vacío, usa los valores por defecto (vacío da 400)', async () => {
      const postingId = await importPosting(`${TEXT} Sin base.`);
      const res = await fromPosting({ jobPostingId: postingId, filterTags: [TAG_A] });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        layout: 'classic',
        themeId: null,
        themeOverrides: null,
        sectionsOrder: [],
        sectionsHidden: [],
        includeIds: [],
        excludeIds: [],
      });
      expect(
        (await fromPosting({ jobPostingId: postingId, filterTags: [TAG_A], baseProfileId: '' }))
          .status,
      ).toBe(400);
    });
  });

  describe('slug neutro', () => {
    it('quita la empresa del título y no la nombra', async () => {
      const id = await insertPosting('Tech Lead Java en Acme Ejemplo', 'Acme Ejemplo');
      const res = await fromPosting({ jobPostingId: id, filterTags: [TAG_A] });
      expect(res.status).toBe(201);
      expect((res.body as ProfileBody).slug).toBe('tech-lead-java');
      await prisma.curatedProfile.delete({ where: { id: (res.body as ProfileBody).id } });
    });

    it('solo la empresa: el primer tag; empresa pegada; alias ocupado y slug elegido ocupado', async () => {
      const onlyCompany = await insertPosting('Globex', 'Globex');
      const fromTag = await fromPosting({ jobPostingId: onlyCompany, filterTags: [TAG_B, TAG_A] });
      expect((fromTag.body as ProfileBody).slug).toBe(TAG_B);

      const glued = await insertPosting('Backend Mercado Libre', 'MercadoLibre');
      const gluedRes = await fromPosting({ jobPostingId: glued, filterTags: [TAG_A] });
      expect((gluedRes.body as ProfileBody).slug).toBe('backend');

      // Un alias ocupa el slug: la base cae al primer sufijo libre.
      const owner = await createProfile(`${PREFIX}-dueno`, { filterTags: [TAG_A] });
      await prisma.curatedProfileSlugAlias.create({
        data: { slug: 'backend-2', curatedProfileId: owner.id },
      });
      const again = await insertPosting('Backend Mercado Libre', 'MercadoLibre');
      const aliasRes = await fromPosting({ jobPostingId: again, filterTags: [TAG_A] });
      expect((aliasRes.body as ProfileBody).slug).toBe('backend-3');

      const busy = await fromPosting({
        jobPostingId: again,
        filterTags: [TAG_A],
        slug: `${PREFIX}-dueno`,
      });
      expect(busy.status).toBe(409);

      await prisma.curatedProfile.deleteMany({
        where: {
          id: {
            in: [
              (fromTag.body as ProfileBody).id,
              (gluedRes.body as ProfileBody).id,
              (aliasRes.body as ProfileBody).id,
            ],
          },
        },
      });
    });

    it('la sugerencia usa la misma base que el borrador', async () => {
      const id = await insertPosting('Senior Backend Engineer @ Globex', 'Globex');
      const suggestion = (await adminGet(`/api/admin/job-postings/${id}/suggestion`)).body as {
        suggestedSlugBase: string;
        suggestedFilterTags: string[];
      };
      expect(suggestion.suggestedSlugBase).toBe('senior-backend-engineer');
      const res = await fromPosting({
        jobPostingId: id,
        filterTags: suggestion.suggestedFilterTags,
      });
      expect(res.status).toBe(201);
      expect((res.body as ProfileBody).slug).toBe(suggestion.suggestedSlugBase);
      await prisma.curatedProfile.delete({ where: { id: (res.body as ProfileBody).id } });
    });
  });

  describe('vínculo con la vacante de origen', () => {
    it('no se edita, guardar no lo pisa, duplicar no lo copia y la vacante borrada lo anula', async () => {
      const postingId = await importPosting(`${TEXT} Vínculo.`);
      const created = (await fromPosting({ jobPostingId: postingId, filterTags: [TAG_A] }))
        .body as ProfileBody;
      expect(created.sourceJobPostingId).toBe(postingId);
      const path = `/api/admin/curated-profiles/${created.id}`;

      // No se acepta en el alta manual ni en el PATCH.
      expect((await adminPatch(path).send({ sourceJobPostingId: 'otro' })).status).toBe(400);
      expect(
        (
          await adminPost('/api/admin/curated-profiles').send({
            slug: `${PREFIX}-manual`,
            title: { es: `${PREFIX} manual` },
            sourceJobPostingId: postingId,
          })
        ).status,
      ).toBe(400);

      // Guardar desde el constructor (PATCH) no lo pisa.
      const patched = await adminPatch(path).send({ title: { es: `${PREFIX} editado`, en: 'x' } });
      expect(patched.status).toBe(200);
      expect((patched.body as ProfileBody).sourceJobPostingId).toBe(postingId);

      // Duplicar no lo copia.
      const dup = await adminPost(`${path}/duplicate`).send({});
      expect(dup.status).toBe(201);
      expect((dup.body as ProfileBody).sourceJobPostingId).toBeNull();
      await prisma.curatedProfile.delete({ where: { id: (dup.body as ProfileBody).id } });

      // Publicado, ni la ruta pública ni el JSON Resume lo exponen.
      await adminPatch(path).send({ visibility: 'PUBLIC', listed: true });
      const slug = created.slug;
      const publicRes = await request(server()).get(`/api/curated-profiles/${slug}`);
      const resume = await request(server())
        .get(`/api/curated-profiles/${slug}/resume.json`)
        .set('User-Agent', BROWSER_UA);
      for (const res of [publicRes, resume]) {
        expect(res.status).toBe(200);
        expect(JSON.stringify(res.body)).not.toContain('sourceJobPostingId');
        expect(JSON.stringify(res.body)).not.toContain(postingId);
      }

      // Borrar la vacante: el perfil sigue, sin vínculo y sin mover updatedAt.
      const before = (await adminGet(path)).body as ProfileBody;
      expect((await adminDelete(`/api/admin/job-postings/${postingId}`)).status).toBe(204);
      const after = (await adminGet(path)).body as ProfileBody;
      expect(after.sourceJobPostingId).toBeNull();
      expect(after.updatedAt).toBe(before.updatedAt);
      expect(after.slug).toBe(before.slug);
    });

    const adminDelete = (url: string) => auth(request(server()).delete(url));
  });

  it('la ruta pública de un perfil sembrado no cambió', async () => {
    const after = (await request(server()).get('/api/curated-profiles/tech-lead-dotnet')).body;
    expect(after).toEqual(publicBefore);
  });
});
