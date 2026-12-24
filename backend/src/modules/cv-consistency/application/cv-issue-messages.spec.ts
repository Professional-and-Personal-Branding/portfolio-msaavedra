import { SUPPORTED_LOCALES } from '../../../shared/domain/i18n';
import { SECTION_IDS, SectionId } from '../../curated-profile/domain/services/resolve-sections';
import { CV_ISSUE_CODES, CvIssue } from '../domain/cv-issue';
import { AS_OF, cleanSnapshot, SEEDED_MUTATIONS } from '../domain/cv-rules.seeded.fixture';
import {
  CURATED_HEALTH_CHECK_CODES,
  CURATED_HEALTH_SECTION_CODES,
  sectionIssue,
} from '../domain/health/curated-health';
import { noRecentViewsRule } from '../domain/rules/no-recent-views.rule';
import { runCvRules } from '../domain/run-cv-rules';
import {
  CV_ISSUE_TEMPLATES,
  cvEntityLabel,
  cvIssueMessage,
  CURATED_HEALTH_TEMPLATES,
  DERIVED_TEMPLATE_VARIABLES,
  healthIssueMessage,
  SECTION_NAMES,
  templateVariables,
} from './cv-issue-messages';

const COLD_PROFILE = {
  id: 'cp-1',
  visibility: 'PUBLIC',
  listed: true,
  archived: false,
  isHome: false,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  humanViewsInWindow: 0,
} as const;

const emitted = (code: (typeof CV_ISSUE_CODES)[number]): CvIssue => {
  if (code === 'curated.no-recent-views') {
    return noRecentViewsRule({
      now: new Date('2026-12-24T00:00:00Z'),
      curatedProfiles: [COLD_PROFILE],
    })[0];
  }
  const found = runCvRules(SEEDED_MUTATIONS[code].mutate(cleanSnapshot()), { asOf: AS_OF }).find(
    (i) => i.code === code,
  );
  if (found === undefined) throw new Error(`la mutación de ${code} no produjo el código`);
  return found;
};

describe('cv-issue-messages', () => {
  it('cada código tiene plantilla en español e inglés', () => {
    for (const code of CV_ISSUE_CODES) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(CV_ISSUE_TEMPLATES[code][locale].trim().length).toBeGreaterThan(0);
      }
    }
    expect(Object.keys(CV_ISSUE_TEMPLATES).sort()).toEqual([...CV_ISSUE_CODES].sort());
  });

  it.each(CV_ISSUE_CODES.map((code) => [code]))(
    '%s: cada {variable} existe en los params que emite la regla (o es derivada)',
    (code) => {
      const found = emitted(code);
      const known = new Set<string>([...Object.keys(found.params), ...DERIVED_TEMPLATE_VARIABLES]);
      for (const locale of SUPPORTED_LOCALES) {
        for (const name of templateVariables(code, locale)) expect(known).toContain(name);
      }
    },
  );

  it.each(CV_ISSUE_CODES.flatMap((code) => SUPPORTED_LOCALES.map((l) => [code, l] as const)))(
    '%s (%s): el mensaje no deja variables sin interpolar',
    (code, locale) => {
      expect(cvIssueMessage(emitted(code), locale)).not.toMatch(/[{}]/);
    },
  );

  it('mensajes literales en español del diseño (D8)', () => {
    const msg = (code: (typeof CV_ISSUE_CODES)[number]) => cvIssueMessage(emitted(code), 'es');
    expect(msg('i18n.missing-translation')).toBe('Falta el texto en inglés de summary.');
    expect(msg('certification.expired')).toBe(
      'Venció en 2025-12: el sitio la muestra como «Vencida».',
    );
    expect(msg('date.invalid-format')).toBe(
      'startDate no tiene un formato válido (AAAA-MM): «2024-13».',
    );
    expect(msg('url.invalid')).toBe('url no es una URL válida.');
    expect(msg('url.not-https')).toBe('url usa http; conviene https.');
    expect(msg('curated.no-experiences')).toBe(
      'Con sus criterios actuales no muestra ninguna experiencia.',
    );
    expect(msg('curated.no-recent-views')).toBe(
      'Es público y figura en los listados, pero nadie lo visitó en 30 días: considerá archivarlo.',
    );
    expect(cvIssueMessage(emitted('curated.no-recent-views'), 'en')).toBe(
      'It is public and listed, but nobody visited it in 30 days: consider archiving it.',
    );
    expect(msg('curated.orphan-reference')).toBe(
      'excludeIds incluye el id no-existe, que no corresponde a ninguna experiencia, skill ni proyecto.',
    );
  });

  it('la URL de una certificación aclara que tiene que ser https', () => {
    const found: CvIssue = {
      code: 'url.invalid',
      severity: 'error',
      entityType: 'certification',
      entityId: 'c1',
      field: 'verificationUrl',
      params: {},
    };
    expect(cvIssueMessage(found, 'es')).toBe(
      'verificationUrl no es una URL válida (tiene que ser https).',
    );
    expect(cvIssueMessage(found, 'en')).toBe('verificationUrl is not a valid URL (must be https).');
  });

  describe('cvEntityLabel', () => {
    const snapshot = cleanSnapshot();
    const label = (
      entityType: CvIssue['entityType'],
      entityId: string,
      locale: 'es' | 'en' = 'es',
    ) =>
      cvEntityLabel(
        snapshot,
        { code: 'url.invalid', severity: 'error', entityType, entityId, field: null, params: {} },
        locale,
      );

    it('resuelve la etiqueta de cada tipo de entidad', () => {
      expect(label('profile', 'profile-1')).toBe('Ana Ejemplo');
      expect(label('language', 'lang-1')).toBe('Español');
      expect(label('language', 'lang-1', 'en')).toBe('Spanish');
      expect(label('experience', 'exp-a')).toBe('Acme');
      expect(label('skillCategory', 'cat-1')).toBe('Backend');
      expect(label('skill', 'skill-1')).toBe('NestJS');
      expect(label('education', 'edu-1')).toBe('Ingeniería');
      expect(label('education', 'edu-1', 'en')).toBe('Engineering');
      expect(label('certification', 'cert-1', 'en')).toBe('Certification');
      expect(label('project', 'proj-1')).toBe('Portafolio');
      expect(label('repository', 'repo-1')).toBe('reservas-api');
      expect(label('socialLink', 'link-1')).toBe('github');
      expect(label('curatedProfile', 'cp-1')).toBe('backend');
    });

    it('si el ítem ya no está, cae al id', () => {
      expect(label('experience', 'no-esta')).toBe('no-esta');
    });
  });
});

describe('mensajes de los chequeos de secciones de la salud (D5)', () => {
  const single = (section: string, items = 1) =>
    sectionIssue('section.single-item', 'cp1', { section, items });
  const empty = (section: string, items: number, min: number) =>
    sectionIssue('section.empty', 'cp1', { section, items, min });

  it('cada código de sección tiene plantilla en español e inglés', () => {
    for (const code of CURATED_HEALTH_SECTION_CODES) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(CURATED_HEALTH_TEMPLATES[code][locale].trim().length).toBeGreaterThan(0);
      }
    }
    expect(Object.keys(CURATED_HEALTH_TEMPLATES).sort()).toEqual(
      [...CURATED_HEALTH_SECTION_CODES].sort(),
    );
  });

  it('todos los códigos de la salud (15 de Revisión y 2 de secciones) dan mensaje sin variables', () => {
    const issues = [
      ...CV_ISSUE_CODES.map(emitted),
      single('experience'),
      empty('projects', 0, 1),
      empty('repositories', 1, 2),
    ];
    expect(new Set(issues.map((i) => i.code)).size).toBe(CURATED_HEALTH_CHECK_CODES.length);
    for (const found of issues) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(healthIssueMessage(found, locale)).not.toMatch(/[{}]/);
      }
    }
  });

  it('mensajes literales en español', () => {
    expect(healthIssueMessage(single('experience'), 'es')).toBe(
      'La sección Experiencia muestra un solo ítem.',
    );
    expect(healthIssueMessage(empty('projects', 0, 1), 'es')).toBe(
      'La sección Proyectos no se muestra: no tiene ítems.',
    );
    expect(healthIssueMessage(empty('repositories', 1, 2), 'es')).toBe(
      'La sección Repositorios no se muestra: tiene 1 y necesita 2.',
    );
  });

  it('Mensajes en inglés', () => {
    expect(healthIssueMessage(single('skills'), 'en')).toBe(
      'The Skills section shows a single item.',
    );
    expect(healthIssueMessage(empty('projects', 0, 1), 'en')).toBe(
      'The Projects section is not shown: it has no items.',
    );
    expect(healthIssueMessage(empty('repositories', 1, 2), 'en')).toBe(
      'The Repositories section is not shown: it has 1 and needs 2.',
    );
  });

  it('los hallazgos de Revisión salen igual que en cvIssueMessage', () => {
    const found = emitted('curated.unmatched-filter-tag');
    expect(healthIssueMessage(found, 'es')).toBe(cvIssueMessage(found, 'es'));
  });

  // Los nombres en español son los de `SECTION_LABELS` del panel (frontend/src/features/
  // backoffice/curated-profiles/section-labels.ts), copiados acá como fixture: si el panel
  // renombra una sección, este test y el del frontend tienen que cambiar juntos.
  it('los nombres de sección en español son los de SECTION_LABELS del panel', () => {
    const SECTION_LABELS_FIXTURE: Record<SectionId, string> = {
      hero: 'Encabezado',
      stats: 'Estadísticas',
      experience: 'Experiencia',
      skills: 'Skills',
      projects: 'Proyectos',
      repositories: 'Repositorios',
      education: 'Educación',
      certifications: 'Certificaciones',
      presence: 'Presencia',
      contact: 'Contacto',
    };
    expect(Object.keys(SECTION_NAMES).sort()).toEqual([...SECTION_IDS].sort());
    for (const id of SECTION_IDS) expect(SECTION_NAMES[id].es).toBe(SECTION_LABELS_FIXTURE[id]);
  });
});
