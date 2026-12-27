import { Application } from '../../domain/entities/application.entity';
import { ApplicationWithRefs } from '../../domain/repositories/application.repository';
import { toApplicationOutput } from './application.mapper';

const T0 = new Date('2026-11-01T10:00:00Z');
const NOW = new Date('2026-11-05T10:00:00Z');

function row(withLink: boolean): ApplicationWithRefs {
  return {
    application: new Application({
      id: 'a1',
      company: 'Globex',
      role: 'Backend Senior',
      jobUrl: null,
      portal: null,
      notes: null,
      status: 'APPLIED',
      appliedAt: '2026-11-01',
      statusChangedAt: T0,
      nextActionAt: '2026-11-25',
      curatedProfileId: 'cp1',
      shareLinkId: withLink ? 'sl1' : null,
      sentSnapshotAt: null,
      sentSnapshotPurgedAt: null,
      createdAt: T0,
      updatedAt: T0,
    }),
    profileSlug: 'ejemplo-backend',
    jobPosting: null,
    shareLink: withLink ? { id: 'sl1', label: 'Enlace', code: 'abcdefghjk', revoked: true } : null,
  };
}

describe('toApplicationOutput', () => {
  it('fechas en ISO, appliedAt como AAAA-MM-DD y nextStatuses de la tabla', () => {
    const out = toApplicationOutput(row(false), undefined, NOW);
    expect(out.statusChangedAt).toBe('2026-11-01T10:00:00.000Z');
    expect(out.createdAt).toBe('2026-11-01T10:00:00.000Z');
    expect(out.appliedAt).toBe('2026-11-01');
    expect(out.profileSlug).toBe('ejemplo-backend');
    expect(out.shareLink).toBeNull();
    expect(out.nextStatuses).toEqual(['INTERVIEWING', 'OFFER', 'REJECTED', 'WITHDRAWN']);
  });

  it('un enlace sin aperturas queda en 0 y null; revoked viaja', () => {
    const out = toApplicationOutput(row(true), undefined, NOW);
    expect(out.shareLink).toEqual({
      id: 'sl1',
      label: 'Enlace',
      code: 'abcdefghjk',
      revoked: true,
      opens: 0,
      firstOpenedAt: null,
      lastOpenedAt: null,
    });
  });

  it('con aperturas, las fechas salen en ISO', () => {
    const out = toApplicationOutput(
      row(true),
      {
        shareLinkId: 'sl1',
        opens: 3,
        firstOpenedAt: new Date('2026-11-03T09:00:00Z'),
        lastOpenedAt: new Date('2026-11-05T09:00:00Z'),
      },
      NOW,
    );
    expect(out.shareLink).toMatchObject({
      opens: 3,
      firstOpenedAt: '2026-11-03T09:00:00.000Z',
      lastOpenedAt: '2026-11-05T09:00:00.000Z',
    });
  });

  it('un estado final trae nextStatuses vacío', () => {
    const base = row(false);
    const accepted = {
      ...base,
      application: new Application({
        id: 'a1',
        company: 'x',
        role: 'y',
        jobUrl: null,
        portal: null,
        notes: null,
        status: 'ACCEPTED',
        appliedAt: '2026-11-01',
        statusChangedAt: T0,
        nextActionAt: null,
        curatedProfileId: null,
        shareLinkId: null,
        sentSnapshotAt: null,
        sentSnapshotPurgedAt: null,
        createdAt: T0,
        updatedAt: T0,
      }),
    };
    expect(toApplicationOutput(accepted, undefined, NOW).nextStatuses).toEqual([]);
  });

  it('la vacante viaja como { id, title } y sin vacante es null', () => {
    const withPosting = { ...row(false), jobPosting: { id: 'jp1', title: 'Backend Senior' } };
    expect(toApplicationOutput(withPosting, undefined, NOW).jobPosting).toEqual({
      id: 'jp1',
      title: 'Backend Senior',
    });
    expect(toApplicationOutput(row(false), undefined, NOW).jobPosting).toBeNull();
  });

  it('trae nextActionAt como AAAA-MM-DD y stale con el reloj recibido', () => {
    const out = toApplicationOutput(row(false), undefined, NOW);
    expect(out.nextActionAt).toBe('2026-11-25');
    expect(out.stale).toBe(false);
    // APPLIED desde 2026-11-01T10:00: a los 14 días justos está estancada.
    expect(toApplicationOutput(row(false), undefined, new Date('2026-11-15T10:00:00Z')).stale).toBe(
      true,
    );
  });
});
