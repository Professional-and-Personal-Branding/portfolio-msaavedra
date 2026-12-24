import { NotFoundError } from '../../../../shared/domain/errors';
import { Clock } from '../../../../shared/domain/clock';
import { CuratedProfileInspection } from '../../../curated-profile/application/ports/curated-profile-inspector';
import { CuratedProfile } from '../../../curated-profile/domain/entities/curated-profile.entity';
import { AccessToken } from '../../../curated-profile/domain/value-objects/access-token.vo';
import { SECTION_IDS, SectionId } from '../../../curated-profile/domain/services/resolve-sections';
import { LoadCvContent } from '../load-cv-content';
import { GetCuratedProfileHealthUseCase } from './get-curated-profile-health.use-case';
import { ListCuratedProfileHealthUseCase } from './list-curated-profile-health.use-case';

const curated = (id: string, over: { filterTags?: string[]; archivedAt?: Date } = {}) =>
  CuratedProfile.create({
    id,
    slug: `perfil-${id}`,
    title: { es: 'T', en: 'T' },
    headline: { es: 'H', en: 'H' },
    description: { es: 'D', en: 'D' },
    roleType: { es: 'R', en: 'R' },
    techFocus: null,
    filterTags: over.filterTags ?? [],
    // Con `includeIds` la selección tiene una experiencia aunque el tag no coincida con nada.
    includeIds: over.filterTags ? ['exp1'] : [],
    excludeIds: [],
    themeId: null,
    themeOverrides: null,
    layout: 'classic',
    sectionsOrder: [],
    sectionsHidden: [],
    visibility: 'PRIVATE',
    accessToken: AccessToken.none(),
    sourceJobPostingId: null,

    views: 0,
    archivedAt: over.archivedAt ?? null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  });

const zeroItems = Object.fromEntries(SECTION_IDS.map((id) => [id, 0])) as Record<SectionId, number>;

const inspectionOf = (profile: CuratedProfile): CuratedProfileInspection => ({
  profileId: profile.id,
  requestedSections: [],
  renderedSections: [],
  sectionItems: zeroItems,
  selectedIds: {
    experience: [],
    skillCategory: [],
    skill: [],
    project: [],
    repository: [],
    education: [],
    certification: [],
    socialLink: [],
  },
  activeShareLinks: 1,
});

const NOW = new Date('2026-12-23T10:00:00Z');

function build(profiles: CuratedProfile[], humanViews: Record<string, number[]> = {}) {
  const read = () => ({ findAll: jest.fn().mockResolvedValue([]) });
  const repos = {
    profile: { findOne: jest.fn().mockResolvedValue(null) },
    experience: {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 'exp1',
          company: 'Acme',
          startDate: '2020-01',
          endDate: '2020-12',
          current: false,
          visible: true,
          tags: ['java'],
          role: { es: 'Dev', en: 'Dev' },
          summary: { es: 'Resumen', en: 'Summary' },
          highlights: { es: ['a'], en: ['a'] },
        },
      ]),
    },
    skills: read(),
    education: read(),
    certifications: read(),
    projects: read(),
    repositories: read(),
    socialLinks: read(),
    curated: { findAll: jest.fn().mockResolvedValue(profiles) },
  };
  const content = new LoadCvContent(
    repos.profile as never,
    repos.experience as never,
    repos.skills as never,
    repos.education as never,
    repos.certifications as never,
    repos.projects as never,
    repos.repositories as never,
    repos.socialLinks as never,
    repos.curated as never,
  );
  // La primera llamada es la del perfil frío (`now − 30 días`) y la segunda, la de la salud.
  let call = 0;
  const views = {
    countHumanViewsByProfileSince: jest.fn(() => {
      const pick = call++ % 2;
      return Promise.resolve(
        Object.entries(humanViews).map(([curatedProfileId, rows]) => ({
          curatedProfileId,
          views: rows[pick],
        })),
      );
    }),
  };
  const inspector = {
    inspect: jest.fn((list: readonly CuratedProfile[]) => Promise.resolve(list.map(inspectionOf))),
  };
  const clock: Clock = { now: () => NOW };
  return {
    repos,
    views,
    inspector,
    list: new ListCuratedProfileHealthUseCase(content, inspector, views as never, clock),
    get: new GetCuratedProfileHealthUseCase(content, inspector, views as never, clock),
  };
}

const profiles = (count: number) => Array.from({ length: count }, (_, i) => curated(`cp-${i}`));

describe('ListCuratedProfileHealthUseCase', () => {
  it.each([2, 14])(
    'Consultas fijas: con %i perfiles cada repositorio, las visitas y el inspector se llaman lo mismo',
    async (count) => {
      const { list, repos, views, inspector } = build(profiles(count));
      const result = await list.execute({ locale: 'es' });
      expect(result.value).toHaveLength(count);
      for (const repo of [
        repos.experience,
        repos.skills,
        repos.education,
        repos.certifications,
        repos.projects,
        repos.repositories,
        repos.socialLinks,
        repos.curated,
      ]) {
        expect(repo.findAll).toHaveBeenCalledTimes(1);
      }
      expect(repos.profile.findOne).toHaveBeenCalledTimes(1);
      expect(views.countHumanViewsByProfileSince).toHaveBeenCalledTimes(2);
      expect(inspector.inspect).toHaveBeenCalledTimes(1);
    },
  );

  it('Sin escrituras: solo se llaman métodos de lectura', async () => {
    const { list, repos, views } = build(profiles(2));
    await list.execute({ locale: 'es' });
    for (const repo of Object.values(repos)) {
      for (const [method, fn] of Object.entries(repo)) {
        if (method !== 'findAll' && method !== 'findOne') {
          expect(fn).not.toHaveBeenCalled();
        }
      }
    }
    expect(Object.keys(views)).toEqual(['countHumanViewsByProfileSince']);
  });

  it('devuelve id, slug, nivel y resumen de cada perfil en el orden de la lista, archivados incluidos', async () => {
    const all = [
      curated('a', { filterTags: ['cobol'] }),
      curated('b', { archivedAt: new Date('2026-12-01T00:00:00Z') }),
      curated('c'),
    ];
    const { list } = build(all);
    const { value } = await list.execute({ locale: 'es' });
    expect(value.map((row) => `${row.id}:${row.level}`)).toEqual([
      'a:warning',
      'b:archived',
      'c:ok',
    ]);
    expect(value[0]).toEqual({
      id: 'a',
      slug: 'perfil-a',
      level: 'warning',
      summary: { error: 0, warning: 1, info: 0 },
    });
  });
});

describe('GetCuratedProfileHealthUseCase', () => {
  it('Tag sin coincidencias: un curated.unmatched-filter-tag con el tag y severidad warning', async () => {
    const { get } = build([curated('a', { filterTags: ['cobol'] })]);
    const result = await get.execute({ id: 'a', locale: 'es' });
    if (!result.ok) throw result.error;
    expect(result.value.checks).toEqual([
      expect.objectContaining({
        code: 'curated.unmatched-filter-tag',
        severity: 'warning',
        params: { tag: 'cobol' },
        message: 'El tag «cobol» no coincide con ninguna experiencia, skill ni proyecto visible.',
      }),
    ]);
    expect(result.value.level).toBe('warning');
  });

  it('Mensajes en inglés: el message cambia y el code no', async () => {
    const { get } = build([curated('a', { filterTags: ['cobol'] })]);
    const result = await get.execute({ id: 'a', locale: 'en' });
    if (!result.ok) throw result.error;
    expect(result.value.checks[0]).toMatchObject({ code: 'curated.unmatched-filter-tag' });
    expect(result.value.checks[0].message).toMatch(/^The tag “cobol” does not match/);
  });

  it('un id inexistente devuelve NotFoundError', async () => {
    const { get, inspector } = build(profiles(2));
    const result = await get.execute({ id: 'no-existe', locale: 'es' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBeInstanceOf(NotFoundError);
    expect(inspector.inspect).not.toHaveBeenCalled();
  });

  it('Borde de la ventana: con el reloj en 2026-12-23 10:00 UTC la salud cuenta desde 2026-11-24 00:00 UTC', async () => {
    const { get, views } = build([curated('a')], { a: [1, 7] });
    const result = await get.execute({ id: 'a', locale: 'es' });
    if (!result.ok) throw result.error;
    const sinceArgs = views.countHumanViewsByProfileSince.mock.calls.map(
      (args) => (args as unknown as [Date])[0],
    );
    // La del perfil frío no cambia (`now − 30 días`) y la de la cifra empieza en la medianoche UTC.
    expect(sinceArgs).toEqual([new Date('2026-11-23T10:00:00Z'), new Date('2026-11-24T00:00:00Z')]);
    expect(result.value.humanViews30d).toBe(7);
  });

  it('un perfil sin visitas en la ventana informa 0 y las visitas no cambian el nivel', async () => {
    const { get } = build([curated('a')]);
    const result = await get.execute({ id: 'a', locale: 'es' });
    if (!result.ok) throw result.error;
    expect(result.value.humanViews30d).toBe(0);
    expect(result.value.activeShareLinks).toBe(1);
    expect(result.value.level).toBe('ok');
  });

  it('Igual que el detalle: el listado y el detalle coinciden en nivel y resumen', async () => {
    const all = [curated('a', { filterTags: ['cobol'] }), curated('b')];
    const { list, get } = build(all);
    const { value } = await list.execute({ locale: 'es' });
    for (const row of value) {
      const detail = await get.execute({ id: row.id, locale: 'es' });
      if (!detail.ok) throw detail.error;
      expect({ level: detail.value.level, summary: detail.value.summary }).toEqual({
        level: row.level,
        summary: row.summary,
      });
    }
  });

  it('Archivado: level archived y checks vacío', async () => {
    const { get } = build([
      curated('a', { filterTags: ['cobol'], archivedAt: new Date('2026-12-01T00:00:00Z') }),
    ]);
    const result = await get.execute({ id: 'a', locale: 'es' });
    if (!result.ok) throw result.error;
    expect(result.value).toMatchObject({
      level: 'archived',
      checks: [],
      summary: { error: 0, warning: 0, info: 0 },
    });
  });

  it('Sin escrituras: no llama métodos de escritura', async () => {
    const { get, repos } = build([curated('a')]);
    await get.execute({ id: 'a', locale: 'es' });
    for (const repo of Object.values(repos)) {
      for (const [method, fn] of Object.entries(repo)) {
        if (method !== 'findAll' && method !== 'findOne') expect(fn).not.toHaveBeenCalled();
      }
    }
  });
});
