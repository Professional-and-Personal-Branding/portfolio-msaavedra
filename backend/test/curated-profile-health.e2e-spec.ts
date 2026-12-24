/**
 * E2E — change `add-curated-profile-health` (D1 a D8): salud de los perfiles curados contra la
 * base real (el inspector, el `groupBy` de enlaces y los dos agregados de visitas incluidos).
 * Requiere Postgres arriba, la base migrada y seedeada con `docs/cv-data.json`, y debe correr
 * contra una base DESCARTABLE. Todo lo que crea lleva el prefijo `hl-e2e` y se borra al final; lo
 * sembrado que toca (un perfil, para el tag `cobol`) se restaura en `afterAll`.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createE2eAdmin, createTestApp, deleteE2eAdmin, login } from './e2e-helpers';

const PREFIX = 'hl-e2e';
const DAY_MS = 24 * 60 * 60 * 1000;

interface Check {
  code: string;
  severity: 'error' | 'warning' | 'info';
  entityType: string;
  entityId: string;
  entityLabel: string;
  field: string | null;
  message: string;
  params: Record<string, string | number>;
}
interface Summary {
  id: string;
  slug: string;
  level: 'ok' | 'warning' | 'error' | 'archived';
  summary: { error: number; warning: number; info: number };
}
interface Health extends Summary {
  asOf: string;
  checks: Check[];
  translations: { es: number; en: number };
  activeShareLinks: number;
  humanViews30d: number;
}

describe('Salud de los perfiles curados (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let seeded: { id: string; slug: string; filterTags: string[] };
  const educationIds: string[] = [];

  const server = () => app.getHttpServer();
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`);
  const adminGet = (url: string) => auth(request(server()).get(url));
  const adminPost = (url: string) => auth(request(server()).post(url));
  const adminPatch = (url: string) => auth(request(server()).patch(url));

  const health = async (id: string, query = ''): Promise<Health> => {
    const res = await adminGet(`/api/admin/consistency/curated-profiles/${id}${query}`);
    expect(res.status).toBe(200);
    return res.body as Health;
  };
  const list = async (): Promise<Summary[]> => {
    const res = await adminGet('/api/admin/consistency/curated-profiles');
    expect(res.status).toBe(200);
    return res.body as Summary[];
  };

  /** Crea un perfil de prueba y devuelve su id. */
  async function create(slug: string, extra: Record<string, unknown> = {}): Promise<string> {
    const res = await adminPost('/api/admin/curated-profiles').send({
      slug,
      title: { es: `Título ${slug}`, en: `Title ${slug}` },
      headline: { es: 'Titular', en: 'Headline' },
      description: { es: 'Descripción', en: 'Description' },
      roleType: { es: 'Rol', en: 'Role' },
      ...extra,
    });
    expect(res.status).toBe(201);
    return res.body.id as string;
  }

  const cleanup = async () => {
    await prisma.curatedProfile.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.education.deleteMany({ where: { institution: { startsWith: PREFIX } } });
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await createE2eAdmin(prisma);
    token = await login(app);
    await cleanup();
    const row = await prisma.curatedProfile.findFirstOrThrow({
      where: { archivedAt: null, slug: { not: 'all' } },
      orderBy: { slug: 'asc' },
    });
    seeded = { id: row.id, slug: row.slug, filterTags: row.filterTags };
  });

  afterAll(async () => {
    await prisma.curatedProfile.update({
      where: { id: seeded.id },
      data: { filterTags: seeded.filterTags, archivedAt: null },
    });
    await cleanup();
    await deleteE2eAdmin(prisma);
    await app.close();
  });

  it('Sin sesión: el listado y el detalle responden 401', async () => {
    await request(server()).get('/api/admin/consistency/curated-profiles').expect(401);
    await request(server()).get(`/api/admin/consistency/curated-profiles/${seeded.id}`).expect(401);
  });

  it('Perfil inexistente: 404', async () => {
    await adminGet('/api/admin/consistency/curated-profiles/no-existe').expect(404);
  });

  it('no usa caché y devuelve la forma completa del detalle', async () => {
    const res = await adminGet(`/api/admin/consistency/curated-profiles/${seeded.id}`).expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const body = res.body as Health;
    expect(body).toMatchObject({
      id: seeded.id,
      slug: seeded.slug,
      asOf: expect.stringMatching(/^\d{4}-(0[1-9]|1[0-2])$/),
      translations: { es: expect.any(Number), en: expect.any(Number) },
      activeShareLinks: expect.any(Number),
      humanViews30d: expect.any(Number),
    });
    expect(['ok', 'warning', 'error']).toContain(body.level);
  });

  it('Tag sin coincidencias: el PATCH con cobol aparece como aviso y al quitarlo desaparece', async () => {
    await adminPatch(`/api/admin/curated-profiles/${seeded.id}`)
      .send({ filterTags: [...seeded.filterTags, 'cobol'] })
      .expect(200);
    const found = (await health(seeded.id)).checks.filter(
      (c) => c.code === 'curated.unmatched-filter-tag',
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ severity: 'warning', params: { tag: 'cobol' } });
    expect((await health(seeded.id)).level).toBe('warning');

    await adminPatch(`/api/admin/curated-profiles/${seeded.id}`)
      .send({ filterTags: seeded.filterTags })
      .expect(200);
    expect(
      (await health(seeded.id)).checks.filter((c) => c.code === 'curated.unmatched-filter-tag'),
    ).toEqual([]);
  });

  it('Mensajes en inglés: cambia el message y no el code', async () => {
    const id = await create(`${PREFIX}-en`, { filterTags: ['cobol'] });
    const es = await health(id);
    const en = await health(id, '?locale=en');
    const pick = (h: Health) => h.checks.find((c) => c.code === 'curated.unmatched-filter-tag');
    expect(pick(es)?.message).toBe(
      'El tag «cobol» no coincide con ninguna experiencia, skill ni proyecto visible.',
    );
    expect(pick(en)?.message).toMatch(/^The tag “cobol” does not match/);
    expect(en.checks.map((c) => c.code)).toEqual(es.checks.map((c) => c.code));
  });

  it('Archivado: level archived, sin chequeos, y desarchivar lo revisa de nuevo', async () => {
    const id = await create(`${PREFIX}-arch`, { filterTags: ['cobol'] });
    expect((await health(id)).level).toBe('warning');
    await adminPost(`/api/admin/curated-profiles/${id}/archive`).expect(200);
    const archived = await health(id);
    expect(archived).toMatchObject({
      level: 'archived',
      checks: [],
      summary: { error: 0, warning: 0, info: 0 },
    });
    expect((await list()).find((row) => row.id === id)?.level).toBe('archived');
    await adminPost(`/api/admin/curated-profiles/${id}/unarchive`).expect(200);
    expect((await health(id)).level).toBe('warning');
  });

  it('Sección oculta: una formación sin inglés solo cuenta si el perfil pinta Educación', async () => {
    const row = await prisma.education.create({
      data: {
        degree: { es: 'Título sin inglés', en: '' },
        institution: `${PREFIX}-universidad`,
        startDate: '2010-01',
        endDate: '2014-01',
        visible: true,
        order: 999,
      },
    });
    educationIds.push(row.id);
    const shown = await create(`${PREFIX}-edu-visible`);
    const hidden = await create(`${PREFIX}-edu-oculta`, { sectionsHidden: ['education'] });
    const missing = (h: Health) =>
      h.checks.filter((c) => c.entityType === 'education' && c.entityId === row.id);
    expect(missing(await health(shown))).toHaveLength(1);
    expect((await health(shown)).translations.en).toBeGreaterThanOrEqual(1);
    expect(missing(await health(hidden))).toEqual([]);
    await prisma.education.delete({ where: { id: row.id } });
  });

  it('Una sola experiencia: un perfil con una experiencia incluida avisa section.single-item', async () => {
    const experience = await prisma.experience.findFirstOrThrow({ where: { visible: true } });
    const id = await create(`${PREFIX}-una`, {
      filterTags: ['hl-e2e-ningun-item'],
      includeIds: [experience.id],
    });
    const found = (await health(id)).checks.find((c) => c.code === 'section.single-item');
    expect(found).toMatchObject({
      severity: 'warning',
      entityType: 'curatedProfile',
      entityId: id,
      field: 'sections',
      params: { section: 'experience', items: 1 },
      message: 'La sección Experiencia muestra un solo ítem.',
    });
  });

  it('Igual que el preview: las secciones pedidas que el preview no pinta son los section.empty', async () => {
    const draft = {
      slug: `${PREFIX}-preview`,
      title: { es: 'T', en: 'T' },
      headline: { es: 'H', en: 'H' },
      sectionsOrder: ['hero', 'repositories', 'experience', 'projects'],
    };
    const id = await create(draft.slug, { sectionsOrder: draft.sectionsOrder });
    const preview = await adminPost('/api/admin/curated-profiles/preview').send(draft).expect(200);
    const rendered = (preview.body as { sections: string[] }).sections;
    const emptyOnes = (await health(id)).checks
      .filter((c) => c.code === 'section.empty')
      .map((c) => c.params.section as string)
      .sort();
    expect(emptyOnes).toEqual(draft.sectionsOrder.filter((s) => !rendered.includes(s)).sort());
    // El seed no tiene repositorios destacados: con menos de 2 la sección no se pinta.
    expect(emptyOnes).toContain('repositories');
  });

  it('Orden vacío: sin sectionsOrder no hay ningún section.empty', async () => {
    const id = await create(`${PREFIX}-orden-vacio`);
    expect((await health(id)).checks.filter((c) => c.code === 'section.empty')).toEqual([]);
  });

  it('Igual que el detalle: el listado va en el orden de la lista y coincide con cada detalle', async () => {
    const admin = (await adminGet('/api/admin/curated-profiles').expect(200)).body as {
      id: string;
    }[];
    const rows = await list();
    expect(rows.map((row) => row.id)).toEqual(admin.map((row) => row.id));
    for (const row of rows.filter((r) => r.slug.startsWith(PREFIX) || r.id === seeded.id)) {
      const detail = await health(row.id);
      expect({ level: detail.level, summary: detail.summary }).toEqual({
        level: row.level,
        summary: row.summary,
      });
    }
  });

  it('Visitas que no cuentan y Borde de la ventana: solo las HUMAN desde la medianoche UTC de hace 29 días', async () => {
    const id = await create(`${PREFIX}-visitas`);
    const before = await health(id);
    expect(before.humanViews30d).toBe(0);
    const now = new Date();
    const from = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 29 * DAY_MS;
    const view = (kind: 'HUMAN' | 'OWNER' | 'BOT', viewedAt: Date) => ({
      curatedProfileId: id,
      kind,
      viewedAt,
    });
    await prisma.profileView.createMany({
      data: [
        view('HUMAN', new Date(from)), // justo en el borde: cuenta
        view('HUMAN', new Date(from + 5 * DAY_MS)), // cuenta
        view('HUMAN', new Date(from - 1)), // un milisegundo antes: no cuenta
        view('OWNER', new Date(from + DAY_MS)),
        view('OWNER', new Date(from + 2 * DAY_MS)),
        view('OWNER', new Date(from + 3 * DAY_MS)),
        view('BOT', new Date(from + DAY_MS)),
      ],
    });
    const detail = await health(id);
    expect(detail.humanViews30d).toBe(2);
    // La cifra no cambia el nivel ni los hallazgos.
    expect(detail.level).toBe(before.level);
    expect(detail.summary).toEqual(before.summary);
  });

  it('Enlace revocado: con tres enlaces y uno revocado hay 2 activos y el nivel no cambia', async () => {
    const id = await create(`${PREFIX}-enlaces`);
    const before = await health(id);
    expect(before.activeShareLinks).toBe(0);
    const ids: string[] = [];
    for (const label of ['uno', 'dos', 'tres']) {
      const res = await adminPost(`/api/admin/curated-profiles/${id}/share-links`)
        .send({ label })
        .expect(201);
      ids.push(res.body.id as string);
    }
    expect((await health(id)).activeShareLinks).toBe(3);
    await adminPost(`/api/admin/curated-profiles/${id}/share-links/${ids[0]}/revoke`).expect(200);
    const after = await health(id);
    expect(after.activeShareLinks).toBe(2);
    expect(after.level).toBe(before.level);
  });

  it('Sin escrituras: pedir la salud no cambia ninguna tabla', async () => {
    const counts = async () => ({
      curated: await prisma.curatedProfile.count(),
      views: await prisma.profileView.count(),
      links: await prisma.shareLink.count(),
      experiences: await prisma.experience.count(),
    });
    const before = await counts();
    const updatedAt = (await prisma.curatedProfile.findUniqueOrThrow({ where: { id: seeded.id } }))
      .updatedAt;
    await list();
    await health(seeded.id);
    expect(await counts()).toEqual(before);
    expect(
      (await prisma.curatedProfile.findUniqueOrThrow({ where: { id: seeded.id } })).updatedAt,
    ).toEqual(updatedAt);
  });

  it('Revisión sin cambios: GET /api/admin/consistency no trae códigos section.*', async () => {
    const res = await adminGet('/api/admin/consistency').expect(200);
    const codes = (res.body as { issues: { code: string }[] }).issues.map((i) => i.code);
    expect(codes.filter((code) => code.startsWith('section.'))).toEqual([]);
  });
});
