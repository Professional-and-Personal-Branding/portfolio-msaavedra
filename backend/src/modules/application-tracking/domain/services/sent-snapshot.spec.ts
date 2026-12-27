import { hasLiveSentSnapshot, resolveSentLocale, shouldTakeSentSnapshot } from './sent-snapshot';

const T = new Date('2026-12-01T10:00:00Z');
const NONE = { sentSnapshotAt: null, sentSnapshotPurgedAt: null };
const LIVE = { sentSnapshotAt: T, sentSnapshotPurgedAt: null };
const PURGED = { sentSnapshotAt: T, sentSnapshotPurgedAt: T };

describe('shouldTakeSentSnapshot (D1 a D3)', () => {
  it('alta en APPLIED con perfil: sí', () => {
    expect(shouldTakeSentSnapshot(null, { status: 'APPLIED', curatedProfileId: 'cp1' })).toBe(true);
  });

  it('alta en APPLIED sin perfil: no', () => {
    expect(shouldTakeSentSnapshot(null, { status: 'APPLIED', curatedProfileId: null })).toBe(false);
  });

  it('alta en INTERVIEWING o en un estado cerrado: no', () => {
    for (const status of ['INTERVIEWING', 'OFFER', 'REJECTED', 'DRAFT'] as const) {
      expect(shouldTakeSentSnapshot(null, { status, curatedProfileId: 'cp1' })).toBe(false);
    }
  });

  it('DRAFT → APPLIED con perfil: sí; sin perfil: no', () => {
    const before = { status: 'DRAFT' as const, ...NONE };
    expect(shouldTakeSentSnapshot(before, { status: 'APPLIED', curatedProfileId: 'cp1' })).toBe(
      true,
    );
    expect(shouldTakeSentSnapshot(before, { status: 'APPLIED', curatedProfileId: null })).toBe(
      false,
    );
  });

  it('APPLIED → APPLIED (otros campos): no', () => {
    const before = { status: 'APPLIED' as const, ...NONE };
    expect(shouldTakeSentSnapshot(before, { status: 'APPLIED', curatedProfileId: 'cp1' })).toBe(
      false,
    );
  });

  it('REJECTED → APPLIED con versión vigente: no (conserva la primera)', () => {
    const before = { status: 'REJECTED' as const, ...LIVE };
    expect(shouldTakeSentSnapshot(before, { status: 'APPLIED', curatedProfileId: 'cp1' })).toBe(
      false,
    );
  });

  it('REJECTED → APPLIED con versión purgada: sí', () => {
    const before = { status: 'REJECTED' as const, ...PURGED };
    expect(shouldTakeSentSnapshot(before, { status: 'APPLIED', curatedProfileId: 'cp1' })).toBe(
      true,
    );
  });

  it('WITHDRAWN → APPLIED sin versión: sí', () => {
    const before = { status: 'WITHDRAWN' as const, ...NONE };
    expect(shouldTakeSentSnapshot(before, { status: 'APPLIED', curatedProfileId: 'cp1' })).toBe(
      true,
    );
  });
});

describe('hasLiveSentSnapshot', () => {
  it('vigente solo si está capturada y no purgada', () => {
    expect(hasLiveSentSnapshot(NONE)).toBe(false);
    expect(hasLiveSentSnapshot(LIVE)).toBe(true);
    expect(hasLiveSentSnapshot(PURGED)).toBe(false);
  });
});

describe('resolveSentLocale (D4)', () => {
  it('el idioma elegido gana', () => {
    expect(resolveSentLocale('es', 'en')).toBe('es');
    expect(resolveSentLocale('en', null)).toBe('en');
  });

  it('sin elegido, el de la vacante si es es o en', () => {
    expect(resolveSentLocale(undefined, 'en')).toBe('en');
    expect(resolveSentLocale(undefined, 'es')).toBe('es');
  });

  it('sin elegido y con vacante sin idioma o en otro idioma: es', () => {
    expect(resolveSentLocale(undefined, null)).toBe('es');
    expect(resolveSentLocale(undefined, 'fr')).toBe('es');
  });
});
