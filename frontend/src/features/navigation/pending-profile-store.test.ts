import { beforeEach, describe, expect, it } from 'vitest';
import { usePendingProfileStore } from './pending-profile-store';

beforeEach(() => {
  usePendingProfileStore.setState({ pendingSlug: null, attempt: 0 });
});

describe('usePendingProfileStore (D1 de polish-motion-range-and-nav-pending)', () => {
  it('empieza sin espera', () => {
    expect(usePendingProfileStore.getState().pendingSlug).toBeNull();
  });

  it('start deja el perfil pendiente y numera el intento', () => {
    const { start } = usePendingProfileStore.getState();

    expect(start('ejemplo-backend')).toBe(1);

    expect(usePendingProfileStore.getState().pendingSlug).toBe('ejemplo-backend');
    expect(start('otro')).toBe(2);
  });

  it('finish del último intento limpia la espera y devuelve true', () => {
    const { start, finish } = usePendingProfileStore.getState();
    const attempt = start('ejemplo-backend');

    expect(finish(attempt)).toBe(true);
    expect(usePendingProfileStore.getState().pendingSlug).toBeNull();
  });

  it('un intento viejo no limpia ni pisa al nuevo (gana el último clic)', () => {
    const { start, finish } = usePendingProfileStore.getState();
    const first = start('uno');
    const second = start('dos');

    expect(finish(first)).toBe(false);
    expect(usePendingProfileStore.getState().pendingSlug).toBe('dos');
    expect(finish(second)).toBe(true);
    expect(usePendingProfileStore.getState().pendingSlug).toBeNull();
  });
});
