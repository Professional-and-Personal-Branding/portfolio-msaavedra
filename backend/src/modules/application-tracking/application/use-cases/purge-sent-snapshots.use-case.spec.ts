import { ApplicationRepository } from '../../domain/repositories/application.repository';
import {
  PurgeSentSnapshotsUseCase,
  SENT_SNAPSHOT_RETENTION_DAYS,
} from './purge-sent-snapshots.use-case';

const NOW = new Date('2026-12-24T12:00:00Z');

function build(affected: number) {
  const purgeSentSnapshots = jest.fn().mockResolvedValue(affected);
  const useCase = new PurgeSentSnapshotsUseCase({
    purgeSentSnapshots,
  } as unknown as ApplicationRepository);
  return { useCase, purgeSentSnapshots };
}

describe('PurgeSentSnapshotsUseCase (D8)', () => {
  it('la retención es de 180 días', () => {
    expect(SENT_SNAPSHOT_RETENTION_DAYS).toBe(180);
  });

  it('corta exactamente 180 días antes del reloj y pasa apply tal cual (simulación)', async () => {
    const { useCase, purgeSentSnapshots } = build(3);
    const result = await useCase.execute({ now: NOW, apply: false });
    const expected = new Date('2026-06-27T12:00:00Z');
    expect(result).toEqual({ cutoff: expected, affected: 3, applied: false });
    expect(purgeSentSnapshots).toHaveBeenCalledWith(expected, NOW, false);
  });

  it('con apply lo pasa tal cual', async () => {
    const { useCase, purgeSentSnapshots } = build(1);
    const result = await useCase.execute({ now: NOW, apply: true });
    expect(result.applied).toBe(true);
    expect(purgeSentSnapshots).toHaveBeenCalledWith(expect.any(Date), NOW, true);
  });
});
