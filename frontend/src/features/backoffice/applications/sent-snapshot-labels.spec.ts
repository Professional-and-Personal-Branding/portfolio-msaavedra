import { describe, expect, it } from 'vitest';
import type { SentResumeSection } from '../shared/admin-types';
import {
  fieldLabel,
  keptMessage,
  purgedMessage,
  SECTION_LABELS,
  sentSnapshotFileName,
} from './sent-snapshot-labels';

describe('sent-snapshot-labels', () => {
  it('cada sección tiene su nombre', () => {
    const sections: SentResumeSection[] = [
      'basics',
      'work',
      'education',
      'certificates',
      'skills',
      'languages',
      'projects',
    ];
    expect(sections.map((section) => SECTION_LABELS[section])).toEqual([
      'Encabezado',
      'Experiencia',
      'Educación',
      'Certificaciones',
      'Skills',
      'Idiomas',
      'Proyectos',
    ]);
  });

  it('los campos conocidos se traducen y uno desconocido queda con su nombre crudo', () => {
    expect(fieldLabel('label')).toBe('titular');
    expect(fieldLabel('summary')).toBe('resumen');
    expect(fieldLabel('highlights')).toBe('logros');
    expect(fieldLabel('keywords')).toBe('tecnologías');
    expect(fieldLabel('campoNuevo')).toBe('campoNuevo');
  });

  it('el nombre del archivo lleva slug, idioma y el día de la captura', () => {
    expect(sentSnapshotFileName('ejemplo-backend', 'en', '2027-01-12T09:30:00.000Z')).toBe(
      'ejemplo-backend.en.enviado-2027-01-12.resume.json',
    );
  });

  it('los avisos llevan la fecha', () => {
    expect(keptMessage('12/01/2027')).toBe('Se conserva la versión enviada el 12/01/2027.');
    expect(purgedMessage('12/07/2027')).toBe(
      'La versión enviada se purgó el 12/07/2027, 180 días después de cerrar la postulación.',
    );
  });
});
