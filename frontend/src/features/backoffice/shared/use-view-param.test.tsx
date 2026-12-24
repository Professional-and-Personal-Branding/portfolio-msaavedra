import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useViewParam } from './use-view-param';

const ALLOWED = ['a', 'b', 'c'] as const;

function setup(initial: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>
  );
  return renderHook(
    () => {
      const view = useViewParam<(typeof ALLOWED)[number]>('tab', ALLOWED, 'a');
      return { view, location: useLocation(), navType: useNavigationType() };
    },
    { wrapper },
  );
}

describe('useViewParam', () => {
  it('lee un valor válido', () => {
    const { result } = setup('/x?tab=b');
    expect(result.current.view[0]).toBe('b');
  });

  it('un valor inválido cae al fallback y no reescribe la URL', () => {
    const { result } = setup('/x?tab=zzz');
    expect(result.current.view[0]).toBe('a');
    expect(result.current.location.search).toBe('?tab=zzz');
  });

  it('sin parámetro devuelve el fallback', () => {
    const { result } = setup('/x');
    expect(result.current.view[0]).toBe('a');
    expect(result.current.location.search).toBe('');
  });

  it('escribe conservando los demás parámetros y con replace', () => {
    const { result } = setup('/x?editar=sk-1');
    act(() => result.current.view[1]('c'));
    expect(result.current.view[0]).toBe('c');
    expect(new URLSearchParams(result.current.location.search).get('editar')).toBe('sk-1');
    expect(new URLSearchParams(result.current.location.search).get('tab')).toBe('c');
    expect(result.current.navType).toBe('REPLACE');
  });

  it('con valores numéricos compara por su texto', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={['/x?dias=90']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(() => useViewParam('dias', [7, 30, 90] as const, 30), {
      wrapper,
    });
    expect(result.current[0]).toBe(90);
  });

  it('Valor por defecto fuera de la URL', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={['/x']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => ({
        view: useViewParam<(typeof ALLOWED)[number]>('tab', ALLOWED, 'a', { omitFallback: true }),
        location: useLocation(),
      }),
      { wrapper },
    );
    act(() => result.current.view[1]('b'));
    expect(result.current.location.search).toBe('?tab=b');
    act(() => result.current.view[1]('a'));
    expect(result.current.view[0]).toBe('a');
    expect(result.current.location.search).toBe('');
  });

  it('Conserva otros parámetros al borrar', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={['/x?tab=b&q=hola&editar=x1']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => ({
        view: useViewParam<(typeof ALLOWED)[number]>('tab', ALLOWED, 'a', { omitFallback: true }),
        location: useLocation(),
      }),
      { wrapper },
    );
    act(() => result.current.view[1]('a'));
    const params = new URLSearchParams(result.current.location.search);
    expect(params.has('tab')).toBe(false);
    expect(params.get('q')).toBe('hola');
    expect(params.get('editar')).toBe('x1');
  });

  it('sin la opción escribe el valor por defecto como siempre', () => {
    const { result } = setup('/x?tab=b');
    act(() => result.current.view[1]('a'));
    expect(result.current.location.search).toBe('?tab=a');
  });
});
