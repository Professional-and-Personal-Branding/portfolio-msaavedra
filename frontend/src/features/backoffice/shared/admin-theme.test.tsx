import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  readAdminThemePreference,
  resetAdminThemeMemory,
  useAdminTheme,
  writeAdminThemePreference,
} from './admin-theme';

/** `matchMedia` simulado: el sistema puede pasar de claro a oscuro en vivo. */
function mockSystem(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('dark') ? dark : false;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  return {
    set(next: boolean) {
      dark = next;
      for (const listener of listeners) listener();
    },
  };
}

function clearCookie() {
  document.cookie = 'admin_theme=; Path=/admin; Max-Age=0';
}

describe('preferencia del tema del panel (cookie admin_theme)', () => {
  beforeEach(() => {
    // La cookie es de `Path=/admin`: jsdom solo la devuelve desde una ruta bajo `/admin`.
    window.history.pushState({}, '', '/admin');
    clearCookie();
    resetAdminThemeMemory();
  });
  afterEach(() => {
    clearCookie();
    resetAdminThemeMemory();
    vi.unstubAllGlobals();
    window.history.pushState({}, '', '/');
  });

  it('sin cookie es «Sistema»; un valor desconocido también', () => {
    expect(readAdminThemePreference()).toBe('system');
    document.cookie = 'admin_theme=sepia; Path=/admin';
    expect(readAdminThemePreference()).toBe('system');
  });

  it('«Claro» y «Oscuro» se guardan en la cookie y «Sistema» la borra', () => {
    writeAdminThemePreference('light');
    expect(document.cookie).toContain('admin_theme=light');
    expect(readAdminThemePreference()).toBe('light');
    writeAdminThemePreference('dark');
    expect(readAdminThemePreference()).toBe('dark');
    writeAdminThemePreference('system');
    expect(document.cookie).not.toContain('admin_theme');
    expect(readAdminThemePreference()).toBe('system');
  });

  it('escribe con Path=/admin, SameSite=Strict y un año de vida', () => {
    const setter = vi.spyOn(document, 'cookie', 'set');
    writeAdminThemePreference('dark');
    expect(setter).toHaveBeenCalledWith(
      'admin_theme=dark; Path=/admin; SameSite=Strict; Max-Age=31536000',
    );
    setter.mockRestore();
  });

  it('agrega Secure solo con https', () => {
    const setter = vi.spyOn(document, 'cookie', 'set');
    const location = globalThis.location;
    vi.stubGlobal('location', { ...location, protocol: 'https:' });
    writeAdminThemePreference('light');
    expect(setter.mock.calls[0]![0]).toMatch(/; Secure$/);
    setter.mockRestore();
  });

  it('sigue al sistema en vivo cuando no hay preferencia', () => {
    const system = mockSystem(false);
    const { result } = renderHook(() => useAdminTheme());
    expect(result.current.name).toBe('admin-light');
    act(() => system.set(true));
    expect(result.current.name).toBe('admin-dark');
    expect(result.current.tokens.mode).toBe('dark');
  });

  it('«Claro» persiste aunque el sistema sea oscuro y «Sistema» vuelve a seguirlo', () => {
    mockSystem(true);
    const { result } = renderHook(() => useAdminTheme());
    expect(result.current.name).toBe('admin-dark');
    act(() => result.current.setPreference('light'));
    expect(result.current.name).toBe('admin-light');
    expect(document.cookie).toContain('admin_theme=light');
    act(() => result.current.setPreference('system'));
    expect(result.current.name).toBe('admin-dark');
    expect(document.cookie).not.toContain('admin_theme');
  });

  it('lee la cookie existente al montar (recarga)', () => {
    mockSystem(true);
    document.cookie = 'admin_theme=light; Path=/admin';
    const { result } = renderHook(() => useAdminTheme());
    expect(result.current.preference).toBe('light');
    expect(result.current.name).toBe('admin-light');
  });
});
