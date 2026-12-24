import { Experience } from '../../../experience/domain/entities/experience.entity';
import { Profile } from '../../../profile/domain/entities/profile.entity';
import { Availability } from '../../../profile/domain/value-objects/availability.vo';
import { SkillCategory } from '../../../skill/domain/entities/skill-category.entity';
import { Skill } from '../../../skill/domain/entities/skill.entity';
import { Education } from '../../../education/domain/entities/education.entity';
import { CuratedProfile } from '../../domain/entities/curated-profile.entity';
import { AccessToken } from '../../domain/value-objects/access-token.vo';
import { CuratedProfileComposer } from '../../application/services/curated-profile.composer';
import { PortfolioSections } from '../../application/services/portfolio-sections.loader';
import { ComposerCuratedProfileInspector } from './composer-curated-profile-inspector';

const exp = (id: string, tags: string[]): Experience =>
  Experience.create({
    id,
    company: id,
    role: { es: `Rol ${id}`, en: `Role ${id}` },
    startDate: '2022-01',
    endDate: null,
    current: false,
    location: 'Remoto',
    summary: { es: 'Resumen', en: 'Summary' },
    highlights: { es: ['logro'], en: ['achievement'] },
    technologies: [],
    tags,
    sector: [],
    order: 0,
    visible: true,
  });

const PROFILE = Profile.create({
  id: 'p1',
  fullName: 'Ana Ejemplo',
  headline: { es: 'Ingeniera', en: 'Engineer' },
  location: 'SCZ',
  timezone: 'GMT-4',
  email: 'ana@example.org',
  phone: null,
  summary: { es: 'Resumen', en: 'Summary' },
  yearsOfExperience: 5,
  availability: Availability.create({ modality: null, contractType: null, startDate: null }),
  languages: [],
});

// Una categoría con dos skills: cuenta 2, no 1.
const CATEGORIES = [
  SkillCategory.create({
    id: 'c1',
    name: { es: 'Lenguajes', en: 'Languages' },
    order: 0,
    skills: [
      Skill.create({ id: 's-java', name: 'Java', tags: ['java'], order: 0 }),
      Skill.create({ id: 's-cs', name: 'C#', tags: ['java'], order: 1 }),
    ],
  }),
];

const PORTFOLIO: PortfolioSections = {
  education: [
    Education.create({
      id: 'edu-1',
      degree: { es: 'Grado', en: 'Degree' },
      institution: 'UAGRM',
      startDate: '2010-01',
      endDate: '2014-01',
      inProgress: false,
      order: 0,
      visible: true,
    }),
  ],
  certifications: [],
  projects: [],
  repositories: [],
  socialLinks: [],
};

const curated = (id: string, over: Partial<{ sectionsOrder: string[] }> = {}): CuratedProfile =>
  CuratedProfile.create({
    id,
    slug: `perfil-${id}`,
    title: { es: 'T', en: 'T' },
    headline: { es: 'H', en: 'H' },
    description: null,
    roleType: null,
    techFocus: null,
    filterTags: ['java'],
    includeIds: [],
    excludeIds: [],
    themeId: null,
    themeOverrides: null,
    layout: 'classic',
    sectionsOrder: over.sectionsOrder ?? [],
    sectionsHidden: [],
    visibility: 'PUBLIC',
    accessToken: AccessToken.none(),
    sourceJobPostingId: null,
    views: 0,
  });

function build() {
  const repos = {
    profiles: { findOne: jest.fn().mockResolvedValue(PROFILE) },
    experiences: { findAllVisible: jest.fn().mockResolvedValue([exp('e1', ['java'])]) },
    skills: { findAll: jest.fn().mockResolvedValue(CATEGORIES) },
    themes: { findById: jest.fn(), findBySlug: jest.fn() },
    loader: { load: jest.fn().mockResolvedValue(PORTFOLIO) },
  };
  const composer = new CuratedProfileComposer(
    repos.profiles as never,
    repos.experiences as never,
    repos.skills as never,
    repos.themes as never,
    repos.loader as never,
  );
  const shareLinks = {
    countActiveByProfile: jest.fn().mockResolvedValue([{ curatedProfileId: 'cp-0', count: 2 }]),
  };
  const inspector = new ComposerCuratedProfileInspector(composer, shareLinks as never);
  return { inspector, repos, shareLinks, composer };
}

describe('ComposerCuratedProfileInspector', () => {
  it('con 14 perfiles lee el contenido y cuenta los enlaces una sola vez', async () => {
    const { inspector, repos, shareLinks } = build();
    const profiles = Array.from({ length: 14 }, (_, i) => curated(`cp-${i}`));
    const inspections = await inspector.inspect(profiles);
    expect(inspections).toHaveLength(14);
    expect(repos.loader.load).toHaveBeenCalledTimes(1);
    expect(repos.profiles.findOne).toHaveBeenCalledTimes(1);
    expect(shareLinks.countActiveByProfile).toHaveBeenCalledTimes(1);
    expect(shareLinks.countActiveByProfile).toHaveBeenCalledWith(profiles.map((p) => p.id));
    // No resuelve el tema: no cambia ni la selección ni las secciones.
    expect(repos.themes.findById).not.toHaveBeenCalled();
    expect(repos.themes.findBySlug).not.toHaveBeenCalled();
  });

  it('con sectionsOrder vacío requestedSections queda vacío', async () => {
    const { inspector } = build();
    const [inspection] = await inspector.inspect([curated('cp-0')]);
    expect(inspection.requestedSections).toEqual([]);
  });

  it('requestedSections respeta el orden, descarta ids ajenos al catálogo y ocultas', async () => {
    const { inspector } = build();
    const hidden = CuratedProfile.create({
      ...curated('cp-0', {
        sectionsOrder: ['skills', 'nada', 'repositories', 'skills', 'education'],
      }).toProps(),
      sectionsHidden: ['education'],
    });
    const [inspection] = await inspector.inspect([hidden]);
    expect(inspection.requestedSections).toEqual(['skills', 'repositories']);
  });

  it('sectionItems de Skills cuenta skills, no categorías', async () => {
    const { inspector } = build();
    const [inspection] = await inspector.inspect([curated('cp-0')]);
    expect(inspection.sectionItems.skills).toBe(2);
    expect(inspection.sectionItems.experience).toBe(1);
    expect(inspection.sectionItems.education).toBe(1);
    expect(inspection.sectionItems.hero).toBe(1);
    expect(inspection.sectionItems.contact).toBe(1);
    expect(inspection.sectionItems.repositories).toBe(0);
  });

  it('renderedSections es output.sections y selectedIds coincide con la resolution', async () => {
    const { inspector, composer } = build();
    const profile = curated('cp-0');
    const [inspection] = await inspector.inspect([profile]);
    const sources = await composer.loadSources();
    const { output, resolution } = composer.composeFrom(sources, profile, 'es', null);
    expect(inspection.renderedSections).toEqual(output.sections);
    expect(inspection.selectedIds.experience).toEqual(resolution.experiences.map((e) => e.id));
    expect(inspection.selectedIds.skill).toEqual(['s-java', 's-cs']);
    expect(inspection.selectedIds.skillCategory).toEqual(['c1']);
    expect(inspection.selectedIds.education).toEqual(['edu-1']);
  });

  it('activeShareLinks sale del conteo agrupado y es 0 si el perfil no figura', async () => {
    const { inspector } = build();
    const inspections = await inspector.inspect([curated('cp-0'), curated('cp-1')]);
    expect(inspections.map((i) => i.activeShareLinks)).toEqual([2, 0]);
  });
});
