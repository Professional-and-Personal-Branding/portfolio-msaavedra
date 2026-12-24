import { collectProtectedTerms, containsTerm, technicalTokens } from './protected-terms';

describe('términos protegidos (D6)', () => {
  it('conserva el nombre de la empresa si aparece en el texto', () => {
    const terms = collectProtectedTerms([], ['Acme Pagos'], 'Lideré el equipo de Acme Pagos.');
    expect(terms).toContain('Acme Pagos');
  });

  it('conserva las siglas y nombres técnicos del propio texto', () => {
    const terms = collectProtectedTerms(
      [],
      [],
      'Armé CI/CD en AWS con .NET, C#, Node.js y K8s, y usé S3.',
    );
    for (const expected of ['CI/CD', 'AWS', '.NET', 'C#', 'Node.js', 'K8s', 'S3']) {
      expect(terms).toContain(expected);
    }
  });

  it('una palabra común con mayúscula no cuenta', () => {
    expect(collectProtectedTerms([], [], 'Coordiné el equipo de Plataforma.')).toEqual([]);
  });

  it('un término del catálogo ausente del original no cuenta', () => {
    const terms = collectProtectedTerms(['Kafka', 'Spring Boot'], [], 'Migré servicios a Kafka.');
    expect(terms).toEqual(['Kafka']);
  });

  it('respeta el límite de palabra: Java no aparece dentro de JavaScript', () => {
    expect(collectProtectedTerms(['Java'], [], 'Escribí JavaScript todos los días.')).not.toContain(
      'Java',
    );
    expect(collectProtectedTerms(['Java'], [], 'Escribí Java y JavaScript.')).toEqual([
      'Java',
      'JavaScript',
    ]);
    expect(containsTerm('ASP.NET', '.NET')).toBe(false);
    expect(containsTerm('usé .NET hoy', '.NET')).toBe(true);
    expect(containsTerm('usé C#, luego Go', 'C#')).toBe(true);
  });

  it('no repite términos y los devuelve en orden de aparición', () => {
    const terms = collectProtectedTerms(['AWS', 'Kafka'], ['AWS'], 'Kafka sobre AWS y más AWS.');
    expect(terms).toEqual(['Kafka', 'AWS']);
  });

  it('ignora las cifras, las abreviaturas en minúscula y los ordinales', () => {
    expect(technicalTokens('En 2019 hice 1.500 pruebas, p. ej. y/o 3er trimestre')).toEqual([]);
  });

  it('descarta la puntuación final de la oración', () => {
    expect(technicalTokens('Usé Node.js. Luego AWS.')).toEqual(['Node.js', 'AWS']);
  });
});
