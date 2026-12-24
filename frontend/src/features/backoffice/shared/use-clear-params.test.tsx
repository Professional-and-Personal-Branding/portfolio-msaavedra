import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useClearParams } from './use-clear-params';

describe('useClearParams', () => {
  it('borra q y estado en una sola escritura y deja agrupar y editar', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={['/x?q=a&estado=b&agrupar=rol&editar=x']}>
        {children}
      </MemoryRouter>
    );
    const { result } = renderHook(
      () => ({ clear: useClearParams(['q', 'estado']), location: useLocation() }),
      { wrapper },
    );
    act(() => result.current.clear());
    const params = new URLSearchParams(result.current.location.search);
    expect([...params.keys()].sort()).toEqual(['agrupar', 'editar']);
    expect(params.get('agrupar')).toBe('rol');
  });
});
