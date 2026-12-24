import { selectTranslation } from './select-translation';

const SOURCE = 'Desde 2019 lideré el equipo de pagos con Kafka.';
const GOOD = 'Since 2019 I led the payments team with Kafka.';
const GOOD_BIS = 'Since 2019 I have led the payments team using Kafka.';
const NO_FIGURES = 'Since then I led the payments team with Kafka.';

describe('selección de la ganadora o empate (D8)', () => {
  it('none: sin candidatas presentes no se muestra ninguna', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 1, value: undefined },
        { sample: 2, value: ' ' },
      ],
      [],
    );
    expect(result).toEqual({ outcome: 'none', candidates: [] });
  });

  it('single: solo una presente', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 1, value: undefined },
        { sample: 2, value: GOOD },
      ],
      [],
    );
    expect(result.outcome).toBe('single');
    expect(result.candidates.map((c) => [c.sample, c.selected])).toEqual([[2, true]]);
  });

  it('agree: las dos iguales salvo espacios, una sola seleccionada', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 1, value: GOOD },
        { sample: 2, value: `  ${GOOD.replace('the payments', 'the   payments')} ` },
      ],
      [],
    );
    expect(result.outcome).toBe('agree');
    expect(result.candidates.map((c) => c.selected)).toEqual([true, false]);
  });

  it('winner por cifras: gana la que conserva 2019', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 1, value: GOOD },
        { sample: 2, value: NO_FIGURES },
      ],
      [],
    );
    expect(result.outcome).toBe('winner');
    expect(result.candidates.map((c) => [c.sample, c.selected])).toEqual([
      [1, true],
      [2, false],
    ]);
  });

  it('winner con la muestra 2 si la 1 pierde las cifras', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 1, value: NO_FIGURES },
        { sample: 2, value: GOOD },
      ],
      [],
    );
    expect(result.candidates.map((c) => [c.sample, c.selected])).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it('winner por términos cuando las cifras empatan', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 1, value: 'Since 2019 I led the payments team with queues.' },
        { sample: 2, value: GOOD },
      ],
      ['Kafka'],
    );
    expect(result.outcome).toBe('winner');
    expect(result.candidates.find((c) => c.selected)?.sample).toBe(2);
  });

  it('tie: mismo resultado y textos distintos; se muestran las dos con la muestra 1 primero', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 2, value: GOOD_BIS },
        { sample: 1, value: GOOD },
      ],
      ['Kafka'],
    );
    expect(result.outcome).toBe('tie');
    expect(result.candidates.map((c) => [c.sample, c.selected])).toEqual([
      [1, true],
      [2, true],
    ]);
  });

  it('la ganadora que falla un chequeo se muestra igual, con su aviso', () => {
    const result = selectTranslation(
      SOURCE,
      [
        { sample: 1, value: 'Since 2019 I led the payments team with queues.' },
        { sample: 2, value: 'I led the payments team with queues.' },
      ],
      ['Kafka'],
    );
    expect(result.outcome).toBe('winner');
    const winner = result.candidates.find((c) => c.selected);
    expect(winner?.sample).toBe(1);
    expect(winner?.checks.terms.ok).toBe(false);
    expect(winner?.checks.terms.detail).toEqual(['Kafka']);
  });

  it('listas: compara por ítems', () => {
    const source = ['Reduje el tiempo un 40 %', 'Migré a Kubernetes'];
    const result = selectTranslation(
      source,
      [
        { sample: 1, value: ['Cut time by 40%', 'Migrated to Kubernetes'] },
        { sample: 2, value: ['Cut time by 40%'] },
      ],
      ['Kubernetes'],
    );
    expect(result.outcome).toBe('winner');
    expect(result.candidates.find((c) => c.selected)?.sample).toBe(1);
  });
});
