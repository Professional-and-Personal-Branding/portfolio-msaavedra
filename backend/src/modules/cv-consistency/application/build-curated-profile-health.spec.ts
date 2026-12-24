import { CuratedProfileInspection } from '../../curated-profile/application/ports/curated-profile-inspector';
import { CuratedProfile } from '../../curated-profile/domain/entities/curated-profile.entity';
import { AccessToken } from '../../curated-profile/domain/value-objects/access-token.vo';
import { SECTION_IDS, SectionId } from '../../curated-profile/domain/services/resolve-sections';
import { buildCuratedProfileHealth, toHealthSummary } from './build-curated-profile-health';
import { CvConsistencyReport, CvIssueOutput } from './cv-consistency.output';

const profile = (archivedAt: Date | null = null): CuratedProfile =>
  CuratedProfile.create({
    id: 'cp1',
    slug: 'ejemplo-dirigido',
    title: { es: 'T', en: 'T' },
    headline: { es: 'H', en: 'H' },
    description: null,
    roleType: null,
    techFocus: null,
    filterTags: [],
    includeIds: [],
    excludeIds: [],
    themeId: null,
    themeOverrides: null,
    layout: 'classic',
    sectionsOrder: [],
    sectionsHidden: [],
    visibility: 'PUBLIC',
    accessToken: AccessToken.none(),
    sourceJobPostingId: null,
    views: 0,
    archivedAt,
  });

const items = (over: Partial<Record<SectionId, number>> = {}): Record<SectionId, number> => ({
  ...(Object.fromEntries(SECTION_IDS.map((id) => [id, 0])) as Record<SectionId, number>),
  ...over,
});

const inspection = (over: Partial<CuratedProfileInspection> = {}): CuratedProfileInspection => ({
  profileId: 'cp1',
  requestedSections: [],
  renderedSections: ['experience'],
  sectionItems: items({ experience: 3 }),
  selectedIds: {
    experience: ['exp1'],
    skillCategory: [],
    skill: [],
    project: [],
    repository: [],
    education: [],
    certification: [],
    socialLink: [],
  },
  activeShareLinks: 2,
  ...over,
});

const issue = (over: Partial<CvIssueOutput>): CvIssueOutput => ({
  code: 'i18n.missing-translation',
  severity: 'warning',
  entityType: 'experience',
  entityId: 'exp1',
  entityLabel: 'Acme',
  field: 'highlights',
  message: 'Falta el texto en inglés de highlights.',
  params: { locale: 'en' },
  ...over,
});

const report = (issues: CvIssueOutput[]): CvConsistencyReport => ({
  asOf: '2026-12',
  experience: null,
  summary: { error: 0, warning: 0, info: 0 },
  issues,
});

const build = (
  issues: CvIssueOutput[],
  over: Partial<Parameters<typeof buildCuratedProfileHealth>[0]> = {},
) =>
  buildCuratedProfileHealth({
    profile: profile(),
    report: report(issues),
    inspection: inspection(),
    humanViews30d: 12,
    locale: 'es',
    ...over,
  });

describe('buildCuratedProfileHealth', () => {
  it('Falta el inglés de un logro: translations { es: 0, en: 1 } y un solo chequeo', () => {
    const health = build([issue({})]);
    expect(health.translations).toEqual({ es: 0, en: 1 });
    expect(health.checks).toHaveLength(1);
    expect(health.checks[0]).toMatchObject({
      code: 'i18n.missing-translation',
      field: 'highlights',
    });
    expect(health.level).toBe('warning');
    expect(health.summary).toEqual({ error: 0, warning: 1, info: 0 });
  });

  it('cuenta los faltantes de cada idioma por separado', () => {
    const health = build([
      issue({ params: { locale: 'es' }, entityId: 'exp1', field: 'role' }),
      issue({ params: { locale: 'en' }, field: 'role' }),
      issue({ params: { locale: 'en' }, field: 'summary' }),
    ]);
    expect(health.translations).toEqual({ es: 1, en: 2 });
  });

  it('un hallazgo de una experiencia que el perfil no muestra no cuenta', () => {
    const health = build([issue({ entityId: 'exp-otra' })]);
    expect(health.checks).toEqual([]);
    expect(health.level).toBe('ok');
    expect(health.translations).toEqual({ es: 0, en: 0 });
  });

  it('Solo sugerencias: un section.empty y un perfil frío dan ok con 2 sugerencias', () => {
    const health = build(
      [
        issue({
          code: 'curated.no-recent-views',
          severity: 'info',
          entityType: 'curatedProfile',
          entityId: 'cp1',
          entityLabel: 'ejemplo-dirigido',
          field: null,
          params: { days: 30 },
        }),
      ],
      { inspection: inspection({ requestedSections: ['projects'] }) },
    );
    expect(health.level).toBe('ok');
    expect(health.summary).toEqual({ error: 0, warning: 0, info: 2 });
    expect(health.checks.map((c) => c.code)).toEqual(['curated.no-recent-views', 'section.empty']);
  });

  it('Una sola experiencia suma el aviso de sección con el mensaje de la sección', () => {
    const health = build([], {
      inspection: inspection({ sectionItems: items({ experience: 1 }) }),
    });
    expect(health.level).toBe('warning');
    expect(health.checks).toEqual([
      expect.objectContaining({
        code: 'section.single-item',
        severity: 'warning',
        entityType: 'curatedProfile',
        entityId: 'cp1',
        entityLabel: 'ejemplo-dirigido',
        message: 'La sección Experiencia muestra un solo ítem.',
      }),
    ]);
  });

  it('los chequeos salen en el orden de Revisión (severidad primero)', () => {
    const health = build(
      [
        issue({
          code: 'curated.no-recent-views',
          severity: 'info',
          entityType: 'curatedProfile',
          entityId: 'cp1',
          entityLabel: 'ejemplo-dirigido',
          field: null,
          params: { days: 30 },
        }),
        issue({ params: { locale: 'en' } }),
      ],
      { inspection: inspection({ sectionItems: items({ experience: 1 }) }) },
    );
    expect(health.checks.map((c) => `${c.severity}|${c.code}`)).toEqual([
      'warning|i18n.missing-translation',
      'warning|section.single-item',
      'info|curated.no-recent-views',
    ]);
  });

  it('Mensajes en inglés para los chequeos de sección', () => {
    const health = build([], {
      locale: 'en',
      inspection: inspection({ sectionItems: items({ experience: 1 }) }),
    });
    expect(health.checks[0].message).toBe('The Experience section shows a single item.');
  });

  it('Archivado: level archived, sin chequeos, summary en cero, pero con visitas y enlaces', () => {
    const health = build([issue({ entityType: 'curatedProfile', entityId: 'cp1' })], {
      profile: profile(new Date('2026-12-01T00:00:00Z')),
      inspection: inspection({ sectionItems: items({ experience: 1 }) }),
    });
    expect(health.level).toBe('archived');
    expect(health.checks).toEqual([]);
    expect(health.summary).toEqual({ error: 0, warning: 0, info: 0 });
    expect(health.translations).toEqual({ es: 0, en: 0 });
    expect(health.humanViews30d).toBe(12);
    expect(health.activeShareLinks).toBe(2);
  });

  it('informa el mes de referencia, las visitas y los enlaces sin cambiar el nivel', () => {
    const health = build([]);
    expect(health).toMatchObject({
      id: 'cp1',
      slug: 'ejemplo-dirigido',
      asOf: '2026-12',
      level: 'ok',
      activeShareLinks: 2,
      humanViews30d: 12,
    });
  });

  it('toHealthSummary conserva id, slug, nivel y resumen', () => {
    const health = build([issue({})]);
    expect(toHealthSummary(health)).toEqual({
      id: 'cp1',
      slug: 'ejemplo-dirigido',
      level: 'warning',
      summary: { error: 0, warning: 1, info: 0 },
    });
  });
});
