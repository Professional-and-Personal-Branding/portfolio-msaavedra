/**
 * E2E — traducción asistida con IA (change `add-ai-translation-assist`, D7 a D13): estimación sin
 * gasto, propuesta con dos muestras y reserva doble, frontera de datos, caché, tope y aplicación por
 * los `PATCH` existentes. Todo contra Postgres real y con el proveedor `fake` o la IA apagada:
 * ninguna prueba llama a Anthropic ni usa una clave.
 */
import request from 'supertest';
import { budgetMonthOf } from '../src/modules/ai/application/services/budget-guard';
import { AiTestApp, cleanAi, createAiApp } from './ai-helpers';
import { createE2eAdmin, deleteE2eAdmin, loginCookie } from './e2e-helpers';

const ESTIMATE = '/api/admin/translations/estimate';
const PROPOSALS = '/api/admin/translations/proposals';
const SUMMARY_ES = 'Desde 2019 lideré 30 personas con CI/CD en E2E Traducción SA.';
const AI_OFF_MESSAGE = 'La IA está apagada en este servidor';

interface FakeApp {
  ctx: AiTestApp;
  cookie: string;
  fixture: Fixture;
}

interface Fixture {
  id: string;
  profileEmail: string;
}

function authed(ctx: AiTestApp, cookie: string) {
  const http = () => request(ctx.app.getHttpServer());
  return {
    get: (url: string) => http().get(url).set('Cookie', cookie),
    post: (url: string) => http().post(url).set('Cookie', cookie),
    patch: (url: string) => http().patch(url).set('Cookie', cookie),
  };
}

const estimateUrl = (id: string, fields = ['summary']) =>
  `${ESTIMATE}?targetLocale=en&items=${fields.map((f) => `experience:${id}:${f}`).join(',')}`;

const body = (id: string, fields = ['summary'], extra: Record<string, unknown> = {}) => ({
  targetLocale: 'en',
  items: fields.map((field) => ({ entity: 'experience', id, field })),
  ...extra,
});

/** Una experiencia propia del e2e con el inglés vacío (y el resto de los datos de prueba). */
async function createFixture(ctx: AiTestApp): Promise<Fixture> {
  const created = await ctx.prisma.experience.create({
    data: {
      company: 'E2E Traducción SA',
      role: { es: 'Líder', en: 'Lead' },
      startDate: '2099-01',
      location: 'Remoto',
      summary: { es: SUMMARY_ES, en: '' },
      highlights: { es: ['Reduje el costo un 40 %', 'Migré a Kubernetes'], en: [] },
      technologies: ['Kubernetes'],
      tags: ['e2e-traduccion'],
      sector: [],
    },
  });
  const profile = await ctx.prisma.profile.findFirstOrThrow();
  return { id: created.id, profileEmail: profile.email };
}

async function runsSnapshot(ctx: AiTestApp) {
  const month = await ctx.prisma.aiBudgetMonth.findUnique({
    where: { month: budgetMonthOf(new Date()) },
  });
  return {
    runs: await ctx.prisma.aiRun.count(),
    spent: month?.spentMicroUsd ?? 0,
    reserved: month?.reservedMicroUsd ?? 0,
  };
}

describe('traducción asistida con la IA apagada (e2e)', () => {
  let ctx: AiTestApp;
  let cookie: string;
  let fixture: Fixture;

  beforeAll(async () => {
    ctx = await createAiApp({});
    await createE2eAdmin(ctx.prisma);
    cookie = await loginCookie(ctx.app);
    fixture = await createFixture(ctx);
  });

  afterAll(async () => {
    await ctx.prisma.experience.delete({ where: { id: fixture.id } });
    await cleanAi(ctx.prisma);
    await deleteE2eAdmin(ctx.prisma);
    await ctx.close();
  });

  it('la estimación y la propuesta dan 422 con el texto de la IA apagada y no tocan nada', async () => {
    const before = await runsSnapshot(ctx);
    const estimate = await authed(ctx, cookie).get(estimateUrl(fixture.id));
    const proposal = await authed(ctx, cookie).post(PROPOSALS).send(body(fixture.id));
    for (const res of [estimate, proposal]) {
      expect(res.status).toBe(422);
      expect(res.body.message).toBe(AI_OFF_MESSAGE);
    }
    expect(await runsSnapshot(ctx)).toEqual(before);
    expect(ctx.clientFactory).not.toHaveBeenCalled();
    expect(ctx.completeSpy).not.toHaveBeenCalled();
    expect(ctx.countSpy).not.toHaveBeenCalled();
  });
});

/**
 * Cada grupo arma su propia app: la propuesta tiene un límite de 5 por minuto y los grupos
 * repartidos no pueden agotárselo unos a otros.
 */
function describeWithFakeApp(title: string, define: (get: () => FakeApp) => void): void {
  describe(title, () => {
    let ctx: AiTestApp;
    let cookie: string;
    let fixture: Fixture;
    const get = (): FakeApp => ({ ctx, cookie, fixture });

    beforeAll(async () => {
      ctx = await createAiApp({ AI_ENABLED: 'true', AI_PROVIDER: 'fake' });
      await createE2eAdmin(ctx.prisma);
      cookie = await loginCookie(ctx.app);
      fixture = await createFixture(ctx);
    });

    beforeEach(async () => {
      await cleanAi(ctx.prisma);
      ctx.completeSpy.mockClear();
      ctx.countSpy.mockClear();
    });

    afterAll(async () => {
      await ctx.prisma.experience.delete({ where: { id: fixture.id } });
      await cleanAi(ctx.prisma);
      await deleteE2eAdmin(ctx.prisma);
      await ctx.close();
    });

    define(get);
  });
}

describeWithFakeApp(
  'traducción asistida con el proveedor fake: forma, estimación y datos (e2e)',
  (get) => {
    const ctx = (): AiTestApp => get().ctx;
    const cookie = (): string => get().cookie;
    const fixture = (): Fixture => get().fixture;

    it('exige sesión: sin cookie() las dos rutas dan 401 y el adaptador no recibe nada', async () => {
      const http = () => request(ctx().app.getHttpServer());
      expect((await http().get(estimateUrl(fixture().id))).status).toBe(401);
      expect((await http().post(PROPOSALS).send(body(fixture().id))).status).toBe(401);
      expect(ctx().completeSpy).not.toHaveBeenCalled();
      expect(ctx().countSpy).not.toHaveBeenCalled();
    });

    it('la estimación no gasta: sin AiRun nuevos, sin cambios en el mes y sin llamadas a complete', async () => {
      const before = await runsSnapshot(ctx());
      const res = await authed(ctx(), cookie()).get(
        estimateUrl(fixture().id, ['summary', 'highlights']),
      );
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body).toMatchObject({
        targetLocale: 'en',
        samples: 2,
        cachedSamples: 0,
        fits: true,
        skipped: [],
      });
      expect(res.body.maxUsd).toBeGreaterThan(0);
      expect(res.body.remainingUsd).toBeGreaterThan(0);
      expect(res.body.items.map((i: { field: string }) => i.field)).toEqual([
        'summary',
        'highlights',
      ]);
      expect(await runsSnapshot(ctx())).toEqual(before);
      expect(ctx().countSpy).toHaveBeenCalledTimes(2);
      expect(ctx().completeSpy).not.toHaveBeenCalled();
    });

    it('la propuesta da 201 con dos AiRun y la estimación es igual a la reserva', async () => {
      const estimate = await authed(ctx(), cookie()).get(estimateUrl(fixture().id));
      const res = await authed(ctx(), cookie()).post(PROPOSALS).send(body(fixture().id));
      expect(res.status).toBe(201);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(
        res.body.samples.map((s: { sample: number; status: string }) => [s.sample, s.status]),
      ).toEqual([
        [1, 'SUCCEEDED'],
        [2, 'SUCCEEDED'],
      ]);
      const [item] = res.body.items;
      expect(item).toMatchObject({
        entity: 'experience',
        id: fixture().id,
        field: 'summary',
        kind: 'text',
        label: 'Experiencias · Resumen',
        name: 'E2E Traducción SA — Líder',
        source: SUMMARY_ES,
      });
      expect(item.candidates.some((c: { selected: boolean }) => c.selected)).toBe(true);

      const runs = await ctx().prisma.aiRun.findMany({ where: { task: 'translation.propose-en' } });
      expect(runs).toHaveLength(2);
      expect(new Set(runs.map((r) => r.inputHash)).size).toBe(2);
      const reservedUsd = runs.reduce((sum, r) => sum + r.reservedMicroUsd, 0) / 1_000_000;
      expect(estimate.body.maxUsd).toBe(reservedUsd);
      expect(ctx().completeSpy).toHaveBeenCalledTimes(2);
    });

    it('el payload que recibe el adaptador no lleva ids, URLs ni el email del perfil', async () => {
      await authed(ctx(), cookie())
        .post(PROPOSALS)
        .send(body(fixture().id, ['summary', 'highlights']));
      expect(ctx().completeSpy).toHaveBeenCalledTimes(2);
      for (const [request_] of ctx().completeSpy.mock.calls as Array<
        [{ user: string; system: string }]
      >) {
        const sent = `${request_.system}\n${request_.user}`;
        expect(sent).not.toContain(fixture().id);
        expect(sent).not.toContain(fixture().profileEmail);
        expect(sent).not.toMatch(/https?:\/\//);
        expect(sent).toContain('"ref":"c1"');
        expect(sent).toContain(SUMMARY_ES);
      }
    });

    it('un campo que ya tiene inglés va a skipped y su texto no llega al adaptador', async () => {
      const res = await authed(ctx(), cookie())
        .post(PROPOSALS)
        .send(body(fixture().id, ['role', 'summary']));
      expect(res.status).toBe(201);
      expect(res.body.skipped).toEqual([
        { entity: 'experience', id: fixture().id, field: 'role', reason: 'not-missing' },
      ]);
      expect(res.body.items).toHaveLength(1);
      for (const [request_] of ctx().completeSpy.mock.calls as Array<[{ user: string }]>) {
        expect(request_.user).not.toContain('Líder');
      }
    });

    it('si todo está omitido responde 422 y no crea AiRun', async () => {
      const res = await authed(ctx(), cookie())
        .post(PROPOSALS)
        .send(body(fixture().id, ['role']));
      expect(res.status).toBe(422);
      expect(await ctx().prisma.aiRun.count()).toBe(0);
    });
  },
);

describeWithFakeApp(
  'traducción asistida con el proveedor fake: caché, datos prohibidos y catálogo (e2e)',
  (get) => {
    const ctx = (): AiTestApp => get().ctx;
    const cookie = (): string => get().cookie;
    const fixture = (): Fixture => get().fixture;

    it('repetir la propuesta trae las dos muestras CACHED sin llamadas nuevas; regenerate vuelve a llamar', async () => {
      await authed(ctx(), cookie()).post(PROPOSALS).send(body(fixture().id));
      ctx().completeSpy.mockClear();

      const again = await authed(ctx(), cookie()).post(PROPOSALS).send(body(fixture().id));
      expect(again.status).toBe(201);
      expect(again.body.samples.map((s: { cached: boolean }) => s.cached)).toEqual([true, true]);
      expect(again.body.costUsd).toBe(0);
      expect(ctx().completeSpy).not.toHaveBeenCalled();

      const estimate = await authed(ctx(), cookie()).get(estimateUrl(fixture().id));
      expect(estimate.body).toMatchObject({ cachedSamples: 2, maxUsd: 0, fits: true });

      const regenerated = await authed(ctx(), cookie())
        .post(PROPOSALS)
        .send(body(fixture().id, ['summary'], { regenerate: true }));
      expect(regenerated.status).toBe(201);
      expect(ctx().completeSpy).toHaveBeenCalledTimes(2);
    });

    it('un email en el resumen da 422 con el rótulo del campo, sin el valor y sin llamadas', async () => {
      const email = 'persona.privada@ejemplo.test';
      await ctx().prisma.experience.update({
        where: { id: fixture().id },
        data: { summary: { es: `Escribime a ${email} por dudas.`, en: '' } },
      });
      try {
        const res = await authed(ctx(), cookie()).post(PROPOSALS).send(body(fixture().id));
        expect(res.status).toBe(422);
        expect(res.body.message).toContain('Experiencias · Resumen');
        expect(JSON.stringify(res.body)).not.toContain(email);
        expect(ctx().completeSpy).not.toHaveBeenCalled();
        expect(ctx().countSpy).not.toHaveBeenCalled();
      } finally {
        await ctx().prisma.experience.update({
          where: { id: fixture().id },
          data: { summary: { es: SUMMARY_ES, en: '' } },
        });
      }
    });

    it('un campo fuera del catálogo da 400 y no crea AiRun', async () => {
      const res = await authed(ctx(), cookie())
        .post(PROPOSALS)
        .send(body(fixture().id, ['company']));
      expect(res.status).toBe(400);
      expect(await ctx().prisma.aiRun.count()).toBe(0);
      const query = await authed(ctx(), cookie()).get(estimateUrl(fixture().id, ['company']));
      expect(query.status).toBe(400);
    });
  },
);

describeWithFakeApp(
  'traducción asistida con el proveedor fake: límites de ítems y aplicación (e2e)',
  (get) => {
    const ctx = (): AiTestApp => get().ctx;
    const cookie = (): string => get().cookie;
    const fixture = (): Fixture => get().fixture;

    it('26 ítems dan 400, otro idioma también', async () => {
      const many = Array.from({ length: 26 }, () => ({
        entity: 'experience',
        id: fixture().id,
        field: 'summary',
      }));
      const res = await authed(ctx(), cookie())
        .post(PROPOSALS)
        .send({ targetLocale: 'en', items: many });
      expect(res.status).toBe(400);
      const items = many.map((i) => `${i.entity}:${i.id}:${i.field}`).join(',');
      expect(
        (await authed(ctx(), cookie()).get(`${ESTIMATE}?targetLocale=en&items=${items}`)).status,
      ).toBe(400);
      expect(
        (
          await authed(ctx(), cookie()).get(
            `${ESTIMATE}?targetLocale=fr&items=experience:${fixture().id}:summary`,
          )
        ).status,
      ).toBe(400);
    });

    it('proponer no cambia el contenido y aplicar con el PATCH existente quita el faltante del preview', async () => {
      const before = await ctx().prisma.experience.findUniqueOrThrow({
        where: { id: fixture().id },
      });
      const proposal = await authed(ctx(), cookie()).post(PROPOSALS).send(body(fixture().id));
      expect(proposal.status).toBe(201);
      const after = await ctx().prisma.experience.findUniqueOrThrow({
        where: { id: fixture().id },
      });
      expect(after.summary).toEqual(before.summary);
      expect(after.updatedAt).toEqual(before.updatedAt);

      const preview = () =>
        authed(ctx(), cookie())
          .post('/api/admin/curated-profiles/preview?locale=en')
          .send({ filterTags: ['e2e-traduccion'] });
      const missing = (res: {
        body: { missingTranslations: Array<{ id: string; field: string }> };
      }) =>
        res.body.missingTranslations.filter((m) => m.id === fixture().id && m.field === 'summary');
      expect(missing(await preview())).toHaveLength(1);

      const candidate = proposal.body.items[0].candidates.find(
        (c: { selected: boolean }) => c.selected,
      );
      const applied = await authed(ctx(), cookie())
        .patch(`/api/admin/experiences/${fixture().id}`)
        .send({ summary: { es: proposal.body.items[0].source, en: candidate.value } });
      expect(applied.status).toBe(200);
      expect(missing(await preview())).toEqual([]);
    });
  },
);

describe('traducción asistida: límites del servidor (e2e)', () => {
  let cookie: string;
  let fixture: Fixture;

  it('la sexta propuesta del minuto da 429', async () => {
    const ctx = await createAiApp({ AI_ENABLED: 'true', AI_PROVIDER: 'fake' });
    try {
      await createE2eAdmin(ctx.prisma);
      cookie = await loginCookie(ctx.app);
      fixture = await createFixture(ctx);
      const statuses: number[] = [];
      for (let i = 0; i < 6; i += 1) {
        statuses.push((await authed(ctx, cookie).post(PROPOSALS).send(body(fixture.id))).status);
      }
      expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
    } finally {
      await ctx.prisma.experience.deleteMany({ where: { tags: { has: 'e2e-traduccion' } } });
      await cleanAi(ctx.prisma);
      await deleteE2eAdmin(ctx.prisma);
      await ctx.close();
    }
  });

  it('con AI_MONTHLY_BUDGET_USD=0 la propuesta da 422 y el adaptador no recibe llamadas', async () => {
    const ctx = await createAiApp({
      AI_ENABLED: 'true',
      AI_PROVIDER: 'fake',
      AI_MONTHLY_BUDGET_USD: '0',
    });
    try {
      await createE2eAdmin(ctx.prisma);
      cookie = await loginCookie(ctx.app);
      fixture = await createFixture(ctx);
      const estimate = await authed(ctx, cookie).get(estimateUrl(fixture.id));
      expect(estimate.body).toMatchObject({ fits: false, remainingUsd: 0 });
      const res = await authed(ctx, cookie).post(PROPOSALS).send(body(fixture.id));
      expect(res.status).toBe(422);
      expect(res.body.message).toBe('Se alcanzó el tope de IA del mes');
      expect(ctx.completeSpy).not.toHaveBeenCalled();
    } finally {
      await ctx.prisma.experience.deleteMany({ where: { tags: { has: 'e2e-traduccion' } } });
      await cleanAi(ctx.prisma);
      await deleteE2eAdmin(ctx.prisma);
      await ctx.close();
    }
  });

  it('con AI_MAX_CONCURRENCY=1 las muestras corren en serie y el adaptador recibe exactamente dos llamadas', async () => {
    const ctx = await createAiApp({
      AI_ENABLED: 'true',
      AI_PROVIDER: 'fake',
      AI_MAX_CONCURRENCY: '1',
    });
    try {
      await createE2eAdmin(ctx.prisma);
      cookie = await loginCookie(ctx.app);
      fixture = await createFixture(ctx);
      const res = await authed(ctx, cookie).post(PROPOSALS).send(body(fixture.id));
      expect(res.status).toBe(201);
      expect(res.body.samples.map((s: { status: string }) => s.status)).toEqual([
        'SUCCEEDED',
        'SUCCEEDED',
      ]);
      expect(ctx.completeSpy).toHaveBeenCalledTimes(2);
    } finally {
      await ctx.prisma.experience.deleteMany({ where: { tags: { has: 'e2e-traduccion' } } });
      await cleanAi(ctx.prisma);
      await deleteE2eAdmin(ctx.prisma);
      await ctx.close();
    }
  });
});
