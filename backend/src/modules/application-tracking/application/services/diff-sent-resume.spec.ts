import { ExportedResumeDocument } from '../../../curated-profile/application/ports/curated-profile-resume-exporter';
import { diffSentResume } from './diff-sent-resume';

const NOW = new Date('2026-12-24T12:00:00Z');

/** Documento con la forma que arma `toJsonResume`; `over` pisa claves de primer nivel. */
function doc(over: Partial<ExportedResumeDocument> = {}): ExportedResumeDocument {
  return {
    $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
    basics: {
      name: 'Ada Ejemplo',
      label: 'Ingeniera backend',
      summary: 'Resumen.',
      profiles: [{ network: 'GitHub', url: 'https://github.com/ada' }],
    },
    work: [
      {
        name: 'Acme',
        position: 'Tech Lead',
        startDate: '2022-03',
        highlights: ['Redujo la latencia'],
      },
      { name: 'Globex', position: 'Dev', startDate: '2018', endDate: '2022-02' },
    ],
    education: [{ institution: 'UMSA', area: 'Sistemas', startDate: '2010' }],
    certificates: [{ name: 'AWS SAA', issuer: 'AWS' }],
    skills: [{ name: 'Backend', keywords: ['NestJS', 'Postgres'] }],
    languages: [{ language: 'Español', fluency: 'Nativo' }],
    projects: [
      { name: 'Portafolio', type: 'project', keywords: ['React'] },
      { name: 'repo-x', type: 'repository' },
    ],
    meta: {
      canonical: 'https://sitio.example/ejemplo-backend',
      version: 'v1.0.0',
      lastModified: '2026-12-01T00:00:00.000Z',
    },
    ...over,
  };
}

describe('diffSentResume (D6)', () => {
  it('Encabezado cambiado: basics con el campo label', () => {
    const current = doc({ basics: { ...doc().basics, label: 'Ingeniera líder' } });
    const diff = diffSentResume(doc(), current, NOW);
    expect(diff.unchanged).toBe(false);
    expect(diff.comparedAt).toBe(NOW.toISOString());
    expect(diff.sections).toEqual([
      {
        section: 'basics',
        added: [],
        removed: [],
        changed: [{ item: 'basics', fields: ['label'] }],
      },
    ]);
  });

  it('Experiencia quitada: work.removed con «empresa — puesto»', () => {
    const current = doc({ work: [doc().work![0]] });
    const diff = diffSentResume(doc(), current, NOW);
    expect(diff.sections).toEqual([
      { section: 'work', added: [], removed: ['Globex — Dev'], changed: [] },
    ]);
  });

  it('Logro editado: la experiencia cambia con fields highlights', () => {
    const work = [
      { ...doc().work![0], highlights: ['Redujo la latencia a la mitad'] },
      doc().work![1],
    ];
    const diff = diffSentResume(doc(), doc({ work }), NOW);
    expect(diff.sections).toEqual([
      {
        section: 'work',
        added: [],
        removed: [],
        changed: [{ item: 'Acme — Tech Lead', fields: ['highlights'] }],
      },
    ]);
  });

  it('Solo el orden o la fecha de modificación: sin cambios', () => {
    const base = doc();
    const current = doc({
      projects: [...base.projects!].reverse(),
      work: [...base.work!].reverse(),
      meta: { ...base.meta, lastModified: '2027-01-01T00:00:00.000Z' },
      $schema: 'otro',
    });
    const diff = diffSentResume(base, current, NOW);
    expect(diff.unchanged).toBe(true);
    expect(diff.sections).toEqual([]);
  });

  it('una skill con un keyword nuevo cambia por su nombre', () => {
    const skills = [{ name: 'Backend', keywords: ['NestJS', 'Postgres', 'Redis'] }];
    const diff = diffSentResume(doc(), doc({ skills }), NOW);
    expect(diff.sections).toEqual([
      {
        section: 'skills',
        added: [],
        removed: [],
        changed: [{ item: 'Backend', fields: ['keywords'] }],
      },
    ]);
  });

  it('un idioma agregado figura en added', () => {
    const languages = [...doc().languages!, { language: 'Inglés', fluency: 'C1' }];
    const diff = diffSentResume(doc(), doc({ languages }), NOW);
    expect(diff.sections).toEqual([
      { section: 'languages', added: ['Inglés'], removed: [], changed: [] },
    ]);
  });

  it('cambiar la fecha de inicio (identidad) se ve como quitada más agregada', () => {
    const work = [{ ...doc().work![0], startDate: '2022-04' }, doc().work![1]];
    const diff = diffSentResume(doc(), doc({ work }), NOW);
    expect(diff.sections).toEqual([
      { section: 'work', added: ['Acme — Tech Lead'], removed: ['Acme — Tech Lead'], changed: [] },
    ]);
  });

  it('una sección ausente en uno de los dos documentos: todo agregado o quitado', () => {
    const sentWithout = doc({ certificates: undefined });
    const added = diffSentResume(sentWithout, doc(), NOW);
    expect(added.sections).toEqual([
      { section: 'certificates', added: ['AWS SAA — AWS'], removed: [], changed: [] },
    ]);
    const removed = diffSentResume(doc(), sentWithout, NOW);
    expect(removed.sections).toEqual([
      { section: 'certificates', added: [], removed: ['AWS SAA — AWS'], changed: [] },
    ]);
  });

  it('las secciones salen en el orden fijo', () => {
    const current = doc({
      projects: [],
      basics: { ...doc().basics, name: 'Otra' },
      skills: [],
    });
    expect(diffSentResume(doc(), current, NOW).sections.map((s) => s.section)).toEqual([
      'basics',
      'skills',
      'projects',
    ]);
  });
});
