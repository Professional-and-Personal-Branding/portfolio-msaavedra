import { Experience } from '../../../experience/domain/entities/experience.entity';
import { Profile } from '../../../profile/domain/entities/profile.entity';
import { Availability } from '../../../profile/domain/value-objects/availability.vo';
import { SkillCategory } from '../../../skill/domain/entities/skill-category.entity';
import { Skill } from '../../../skill/domain/entities/skill.entity';
import { Theme } from '../../../theme/domain/entities/theme.entity';
import { CuratedProfile } from '../../domain/entities/curated-profile.entity';
import { AccessToken } from '../../domain/value-objects/access-token.vo';
import { CuratedProfileComposer } from './curated-profile.composer';
import { PortfolioSections } from './portfolio-sections.loader';

const exp = (id: string, tags: string[], visible = true): Experience =>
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
    visible,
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

const CATEGORIES = [
  SkillCategory.create({
    id: 'c1',
    name: { es: 'Lenguajes', en: 'Languages' },
    order: 0,
    skills: [
      Skill.create({ id: 's-java', name: 'Java', tags: ['java'], order: 0 }),
      Skill.create({ id: 's-cs', name: 'C#', tags: ['dotnet'], order: 1 }),
    ],
  }),
];

const THEME = Theme.create({
  id: 't1',
  name: 'Modern Dark',
  slug: 'modern-dark',
  isPreset: true,
  tokens: { mode: 'dark', colors: { bg: '#000000', accent: '#38bdf8' } },
});

const PORTFOLIO: PortfolioSections = {
  education: [],
  certifications: [],
  projects: [],
  repositories: [],
  socialLinks: [],
};

function curated(): CuratedProfile {
  return CuratedProfile.create({
    id: 'cp1',
    slug: 'java',
    title: { es: 'Java', en: 'Java' },
    headline: { es: 'Titular', en: 'Headline' },
    description: null,
    roleType: null,
    techFocus: null,
    filterTags: ['java'],
    includeIds: ['exp-dotnet'],
    excludeIds: ['exp-java-2'],
    themeId: 't1',
    themeOverrides: { colors: { accent: '#ff0000' } },
    layout: 'classic',
    sectionsOrder: ['experience', 'skills', 'education'],
    sectionsHidden: ['skills'],
    visibility: 'PUBLIC',
    accessToken: AccessToken.none(),
    sourceJobPostingId: null,
    views: 0,
  });
}

function build() {
  const experiences = [
    exp('exp-java-1', ['java']),
    exp('exp-java-2', ['java']),
    exp('exp-dotnet', ['dotnet']),
    exp('exp-oculta', ['java'], false),
  ].filter((e) => e.visible);
  const profiles = { findOne: jest.fn().mockResolvedValue(PROFILE) };
  const experienceRepo = { findAllVisible: jest.fn().mockResolvedValue(experiences) };
  const skills = { findAll: jest.fn().mockResolvedValue(CATEGORIES) };
  const themes = {
    findById: jest.fn().mockResolvedValue(THEME),
    findBySlug: jest.fn().mockResolvedValue(THEME),
  };
  const loader = { load: jest.fn().mockResolvedValue(PORTFOLIO) };
  const composer = new CuratedProfileComposer(
    profiles as never,
    experienceRepo as never,
    skills as never,
    themes as never,
    loader as never,
  );
  return { composer, profiles, experienceRepo, skills, themes, loader };
}

describe('CuratedProfileComposer (separación de lectura y composición)', () => {
  it.each(['es', 'en'] as const)(
    'composeWithResolution y composeFrom(loadSources) devuelven lo mismo en %s',
    async (locale) => {
      const { composer } = build();
      const profile = curated();
      const direct = await composer.composeWithResolution(profile, locale);
      const sources = await composer.loadSources();
      const split = composer.composeFrom(sources, profile, locale, THEME);
      expect(split).toEqual(direct);
      // La selección aplicó filtro, include y exclude, y las secciones ocultas no figuran.
      expect(direct.resolution.experiences.map((e) => e.id).sort()).toEqual([
        'exp-dotnet',
        'exp-java-1',
      ]);
      expect(direct.output.sections).not.toContain('skills');
    },
  );

  it('compose devuelve la salida de composeWithResolution', async () => {
    const { composer } = build();
    const profile = curated();
    expect(await composer.compose(profile, 'es')).toEqual(
      (await composer.composeWithResolution(profile, 'es')).output,
    );
  });

  it('loadSources no lee el tema y lee cada fuente una vez', async () => {
    const { composer, themes, profiles, experienceRepo, skills, loader } = build();
    await composer.loadSources();
    expect(themes.findById).not.toHaveBeenCalled();
    expect(themes.findBySlug).not.toHaveBeenCalled();
    for (const read of [
      profiles.findOne,
      experienceRepo.findAllVisible,
      skills.findAll,
      loader.load,
    ]) {
      expect(read).toHaveBeenCalledTimes(1);
    }
  });
});
