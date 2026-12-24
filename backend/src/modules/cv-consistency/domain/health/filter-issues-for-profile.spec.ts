import { CvEntityType } from '../cv-issue';
import { filterIssuesForProfile, ProfileSelection } from './filter-issues-for-profile';

interface Found {
  readonly entityType: CvEntityType;
  readonly entityId: string;
  readonly tag?: string;
}
const found = (entityType: CvEntityType, entityId: string, tag?: string): Found => ({
  entityType,
  entityId,
  tag,
});

const selection = (over: Partial<ProfileSelection> = {}): ProfileSelection => ({
  profileId: 'cp1',
  renderedSections: ['experience', 'skills', 'projects', 'repositories', 'presence'],
  selectedIds: {
    experience: ['exp1'],
    skillCategory: ['cat1'],
    skill: ['sk1'],
    project: ['pr1'],
    repository: ['re1'],
    education: ['ed1'],
    certification: ['ce1'],
    socialLink: ['sl1'],
  },
  ...over,
});

describe('filterIssuesForProfile', () => {
  it('Tag sin coincidencias: conserva los hallazgos del propio perfil curado', () => {
    const issues = [found('curatedProfile', 'cp1'), found('curatedProfile', 'cp2')];
    expect(filterIssuesForProfile(issues, selection())).toEqual([issues[0]]);
  });

  it('el perfil base y los idiomas se conservan siempre, aun sin secciones pintadas', () => {
    const issues = [found('profile', 'p1'), found('language', 'l1')];
    expect(filterIssuesForProfile(issues, selection({ renderedSections: [] }))).toEqual(issues);
  });

  it('Experiencia que el perfil no muestra: fuera de la selección no se conserva', () => {
    const issues = [found('experience', 'exp1'), found('experience', 'exp-otra')];
    expect(filterIssuesForProfile(issues, selection())).toEqual([issues[0]]);
  });

  it('Sección oculta: una formación seleccionada de una sección que no se pinta no se conserva', () => {
    const issues = [found('education', 'ed1'), found('certification', 'ce1')];
    expect(filterIssuesForProfile(issues, selection())).toEqual([]);
    expect(
      filterIssuesForProfile(
        issues,
        selection({ renderedSections: ['education', 'certifications'] }),
      ),
    ).toEqual(issues);
  });

  it('skillCategory y skill se conservan por su id y solo si skills se pinta', () => {
    const issues = [found('skillCategory', 'cat1'), found('skill', 'sk1'), found('skill', 'x')];
    expect(filterIssuesForProfile(issues, selection())).toEqual([issues[0], issues[1]]);
    expect(filterIssuesForProfile(issues, selection({ renderedSections: ['experience'] }))).toEqual(
      [],
    );
  });

  it('proyectos, repositorios y enlaces dependen de su sección', () => {
    const issues = [
      found('project', 'pr1'),
      found('repository', 're1'),
      found('socialLink', 'sl1'),
    ];
    expect(filterIssuesForProfile(issues, selection())).toEqual(issues);
    expect(filterIssuesForProfile(issues, selection({ renderedSections: ['projects'] }))).toEqual([
      issues[0],
    ]);
  });

  it('respeta el orden de entrada', () => {
    const issues = [
      found('socialLink', 'sl1'),
      found('profile', 'p1'),
      found('experience', 'exp1'),
    ];
    expect(filterIssuesForProfile(issues, selection()).map((i) => i.entityId)).toEqual([
      'sl1',
      'p1',
      'exp1',
    ]);
  });
});
