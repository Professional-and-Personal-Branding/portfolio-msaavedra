import { CV_ISSUE_CODES } from '../cv-issue';
import {
  CURATED_HEALTH_CHECK_CODES,
  CURATED_HEALTH_SECTION_CODES,
  CURATED_HEALTH_SECTION_SEVERITY,
  healthLevel,
  sectionIssue,
} from './curated-health';

describe('healthLevel', () => {
  it('Solo sugerencias: ok', () => {
    expect(healthLevel({ error: 0, warning: 0, info: 2 }, false)).toBe('ok');
    expect(healthLevel({ error: 0, warning: 0, info: 0 }, false)).toBe('ok');
  });

  it('Un aviso: warning', () => {
    expect(healthLevel({ error: 0, warning: 1, info: 5 }, false)).toBe('warning');
  });

  it('un error gana sobre los avisos', () => {
    expect(healthLevel({ error: 1, warning: 3, info: 0 }, false)).toBe('error');
  });

  it('Archivado: archived, tenga lo que tenga', () => {
    expect(healthLevel({ error: 1, warning: 3, info: 0 }, true)).toBe('archived');
  });
});

describe('catálogo de la salud', () => {
  it('CV_ISSUE_CODES no cambia: 15 valores y sin los códigos de sección', () => {
    expect(CV_ISSUE_CODES).toHaveLength(15);
    for (const code of CURATED_HEALTH_SECTION_CODES) {
      expect(CV_ISSUE_CODES as readonly string[]).not.toContain(code);
    }
  });

  it('los códigos de la salud son los 15 de Revisión más los 2 de secciones', () => {
    expect(CURATED_HEALTH_CHECK_CODES).toHaveLength(17);
    expect(CURATED_HEALTH_CHECK_CODES.slice(-2)).toEqual(['section.single-item', 'section.empty']);
  });

  it('cada chequeo de sección tiene su severidad fija', () => {
    expect(CURATED_HEALTH_SECTION_SEVERITY).toEqual({
      'section.single-item': 'warning',
      'section.empty': 'info',
    });
    expect(sectionIssue('section.empty', 'cp1', { section: 'repositories' })).toMatchObject({
      severity: 'info',
      entityType: 'curatedProfile',
      entityId: 'cp1',
      field: 'sections',
    });
  });
});
