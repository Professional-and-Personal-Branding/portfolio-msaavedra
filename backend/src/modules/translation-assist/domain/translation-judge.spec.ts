import { digitSequences, judgeCandidate } from './translation-judge';

describe('juez determinístico (D8)', () => {
  it('cifras con otro separador: 1.500 y 1,500, 1,5 y 1.5, 30 % y 30%', () => {
    const a = judgeCandidate('1.500 usuarios y 30 %', '1,500 users and 30%', []);
    expect(a.figures.ok).toBe(true);
    const b = judgeCandidate('Un 1,5 de tasa', 'A 1.5 rate', []);
    expect(b.figures.ok).toBe(true);
    expect(digitSequences('1 500 y 2019')).toEqual(['1500', '2019']);
  });

  it('cifra perdida: falla y el detalle nombra 2019', () => {
    const checks = judgeCandidate('Trabajo desde 2019 en el equipo', 'Working on the team', []);
    expect(checks.figures.ok).toBe(false);
    expect(checks.figures.detail).toEqual(['2019']);
  });

  it('cifra de más: falla y la nombra en extra', () => {
    const checks = judgeCandidate('Trabajo en el equipo', 'Working on the team since 2020', []);
    expect(checks.figures.ok).toBe(false);
    expect(checks.figures.detail).toEqual([]);
    expect(checks.figures.extra).toEqual(['2020']);
  });

  it('un término protegido cambiado falla y el detalle nombra .NET', () => {
    const checks = judgeCandidate(
      'Migré a .NET 8 en el equipo',
      'Migrated to dotnet 8 on the team',
      ['.NET'],
    );
    expect(checks.terms.ok).toBe(false);
    expect(checks.terms.detail).toEqual(['.NET']);
    expect(judgeCandidate('Migré a .NET', 'Migrated to .NET', ['.NET']).terms.ok).toBe(true);
  });

  it('lista con otra cantidad de ítems: shape falla', () => {
    const source = ['Uno de los logros', 'Dos de los logros', 'Tres de los logros'];
    const checks = judgeCandidate(source, ['One of the wins', 'Two of the wins'], []);
    expect(checks.shape.ok).toBe(false);
    expect(checks.shape.detail).toContain('count');
    expect(
      judgeCandidate(source, ['One of the wins', 'Two of the wins', 'Three of the wins'], []).shape
        .ok,
    ).toBe(true);
  });

  it('largo fuera de rango desde 20 caracteres; el texto corto pasa', () => {
    const source = 'Lideré la migración de la plataforma de pagos.';
    const long = judgeCandidate(
      source,
      `${'I led the migration of the payments platform. '.repeat(3)}`,
      [],
    );
    expect(long.shape.ok).toBe(false);
    expect(long.shape.detail).toEqual(['length']);
    const short = judgeCandidate(source, 'Led it.', []);
    expect(short.shape.ok).toBe(false);
    expect(judgeCandidate('Líder', 'Lead', []).shape.ok).toBe(true);
    expect(
      judgeCandidate('Tech Lead', 'A very long translation for a short original', []).shape.ok,
    ).toBe(true);
  });

  it('candidata vacía, ausente o de otro tipo: present falla y no evalúa lo demás', () => {
    for (const candidate of [undefined, '', '   ', [] as string[], 'texto' as string | string[]]) {
      const source = Array.isArray(candidate) || candidate === undefined ? 'original' : ['a'];
      const checks = judgeCandidate(source, candidate, []);
      expect(checks.present.ok).toBe(false);
      expect(checks.figures.ok).toBe(false);
    }
  });

  it('lista con un ítem vacío: present falla', () => {
    const checks = judgeCandidate(['uno', 'dos'], ['one', ' '], []);
    expect(checks.present.ok).toBe(false);
    expect(checks.present.detail).toEqual(['item-vacio']);
  });

  it('una candidata correcta pasa los cuatro chequeos', () => {
    const checks = judgeCandidate(
      'Desde 2019 lideré 30 personas con CI/CD.',
      'Since 2019 I led 30 people with CI/CD.',
      ['CI/CD'],
    );
    expect([checks.present.ok, checks.figures.ok, checks.terms.ok, checks.shape.ok]).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});
