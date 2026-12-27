import { beforeEach, describe, expect, it, vi } from 'vitest';
import { draftKey, useDraftRecoveryStore } from './draft-recovery-store';
import { EMPTY_DRAFT } from './profile-draft';

const store = () => useDraftRecoveryStore.getState();
const snapshot = (savedAt = 1) => ({ draft: EMPTY_DRAFT, baseUpdatedAt: null, savedAt });

beforeEach(() => store().clear());

describe('draft-recovery-store', () => {
  it('la clave distingue un perfil guardado del alta', () => {
    expect(draftKey('cp-1')).toBe('perfil:cp-1');
    expect(draftKey(undefined)).toBe('perfil:nuevo');
  });

  it('guarda, quita y vacía las copias por clave', () => {
    store().save('perfil:cp-1', snapshot(1));
    store().save('perfil:nuevo', snapshot(2));
    expect(Object.keys(store().entries).sort()).toEqual(['perfil:cp-1', 'perfil:nuevo']);

    store().remove('perfil:cp-1');
    expect(Object.keys(store().entries)).toEqual(['perfil:nuevo']);
    store().remove('perfil:inexistente');
    expect(Object.keys(store().entries)).toEqual(['perfil:nuevo']);

    store().clear();
    expect(store().entries).toEqual({});
  });

  it('nunca escribe en el almacenamiento del navegador', () => {
    const local = vi.spyOn(Storage.prototype, 'setItem');
    store().save('perfil:cp-1', snapshot());
    store().remove('perfil:cp-1');
    expect(local).not.toHaveBeenCalled();
    local.mockRestore();
  });
});
