import { SECTION_IDS, SectionId } from '../../../curated-profile/domain/services/resolve-sections';
import { sectionChecks, SectionInspection } from './section-checks';

const items = (over: Partial<Record<SectionId, number>> = {}): Record<SectionId, number> => ({
  ...(Object.fromEntries(SECTION_IDS.map((id) => [id, 0])) as Record<SectionId, number>),
  ...over,
});

const inspection = (over: Partial<SectionInspection> = {}): SectionInspection => ({
  profileId: 'cp1',
  requestedSections: [],
  renderedSections: [],
  sectionItems: items(),
  ...over,
});

describe('sectionChecks', () => {
  it('Una sola experiencia: warning con la sección y 1 ítem', () => {
    const found = sectionChecks(
      inspection({ renderedSections: ['experience'], sectionItems: items({ experience: 1 }) }),
    );
    expect(found).toEqual([
      expect.objectContaining({
        code: 'section.single-item',
        severity: 'warning',
        entityType: 'curatedProfile',
        entityId: 'cp1',
        field: 'sections',
        params: { section: 'experience', items: 1 },
      }),
    ]);
  });

  it('Skills cuenta skills: una skill en dos categorías no emite, y una sola skill sí', () => {
    const twoCategories = sectionChecks(
      inspection({ renderedSections: ['skills'], sectionItems: items({ skills: 2 }) }),
    );
    expect(twoCategories).toEqual([]);
    const one = sectionChecks(
      inspection({ renderedSections: ['skills'], sectionItems: items({ skills: 1 }) }),
    );
    expect(one.map((i) => i.params)).toEqual([{ section: 'skills', items: 1 }]);
  });

  it('Proyectos con un solo ítem también avisa', () => {
    const found = sectionChecks(
      inspection({ renderedSections: ['projects'], sectionItems: items({ projects: 1 }) }),
    );
    expect(found.map((i) => i.code)).toEqual(['section.single-item']);
  });

  it('Una sola formación, certificación o enlace no emite single-item', () => {
    const found = sectionChecks(
      inspection({
        renderedSections: ['education', 'certifications', 'presence'],
        sectionItems: items({ education: 1, certifications: 1, presence: 1 }),
      }),
    );
    expect(found).toEqual([]);
  });

  it('una sección oculta con un ítem no emite (no está en las pintadas)', () => {
    expect(sectionChecks(inspection({ sectionItems: items({ experience: 1 }) }))).toEqual([]);
  });

  it('Un solo repositorio: section.empty con items 1 y min 2', () => {
    const found = sectionChecks(
      inspection({
        requestedSections: ['repositories'],
        sectionItems: items({ repositories: 1 }),
      }),
    );
    expect(found).toEqual([
      expect.objectContaining({
        code: 'section.empty',
        severity: 'info',
        params: { section: 'repositories', items: 1, min: 2 },
      }),
    ]);
  });

  it('section.empty de Proyectos usa min 1 y respeta el orden pedido', () => {
    const found = sectionChecks(inspection({ requestedSections: ['projects', 'repositories'] }));
    expect(found.map((i) => i.params)).toEqual([
      { section: 'projects', items: 0, min: 1 },
      { section: 'repositories', items: 0, min: 2 },
    ]);
  });

  it('Orden vacío: sin secciones pedidas no emite section.empty', () => {
    expect(sectionChecks(inspection({ requestedSections: [] }))).toEqual([]);
  });

  it('una sección pedida que sí se pinta no emite section.empty', () => {
    const found = sectionChecks(
      inspection({
        requestedSections: ['education'],
        renderedSections: ['education'],
        sectionItems: items({ education: 1 }),
      }),
    );
    expect(found).toEqual([]);
  });
});
