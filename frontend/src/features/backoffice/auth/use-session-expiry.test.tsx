import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_QUERY_KEY } from '@/app/query-client';
import { ADMIN } from '@/test/fixtures/admin';
import { useReauthStore } from './reauth-store';
import { SessionExpiryNotice } from './SessionExpiryNotice';

const NOW = new Date('2026-12-23T12:00:00.000Z');
const MIN = 60_000;

let queryClient: QueryClient;
let invalidate: ReturnType<typeof vi.spyOn>;

/** La sesión de `/me` con ese vencimiento; `undefined` simula una API vieja sin `expiresAt`. */
function seed(expiresAt: number | string | undefined) {
  const value =
    typeof expiresAt === 'number' ? new Date(NOW.getTime() + expiresAt).toISOString() : expiresAt;
  const rest: Partial<typeof ADMIN> = { ...ADMIN };
  delete rest.expiresAt;
  queryClient.setQueryData(
    SESSION_QUERY_KEY,
    value === undefined ? rest : { ...rest, expiresAt: value },
  );
}

function mount() {
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionExpiryNotice />
    </QueryClientProvider>,
  );
}

const hourOf = (ms: number) =>
  new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    new Date(NOW.getTime() + ms),
  );

const strip = () => screen.queryByText(/Tu sesión vence a las/);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000, gcTime: Infinity } },
  });
  invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
  useReauthStore.getState().reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('aviso de sesión por vencer', () => {
  it('cinco minutos antes: la franja aparece de inmediato con la hora en HH:MM', () => {
    seed(4 * MIN);
    mount();
    const text = strip();
    expect(text).toHaveTextContent(`Tu sesión vence a las ${hourOf(4 * MIN)}.`);
    expect(text).toHaveTextContent('Guardá tus cambios o renovala.');
    expect(text?.textContent).toMatch(/\d{2}:\d{2}/);
    expect(screen.getByRole('button', { name: 'Renovar sesión' })).toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('con tiempo de sobra: aparece recién cuando faltan 5 minutos, sin peticiones extra', () => {
    seed(6 * MIN);
    mount();
    expect(strip()).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(MIN + 1000);
    });
    expect(strip()).toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('llega el vencimiento: pide /me una sola vez y la franja se va', () => {
    seed(4 * MIN);
    mount();
    expect(strip()).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4 * MIN + 1000);
    });
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SESSION_QUERY_KEY });
    expect(strip()).not.toBeInTheDocument();

    // Un reloj adelantado (el servidor sigue diciendo el mismo vencimiento) no arma un bucle.
    act(() => {
      vi.advanceTimersByTime(10 * MIN);
    });
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('pestaña en segundo plano: al volver después del vencimiento pide /me', () => {
    seed(10 * MIN);
    mount();
    expect(invalidate).not.toHaveBeenCalled();

    // El navegador frenó los temporizadores: el reloj pasó el vencimiento sin que dispararan.
    vi.setSystemTime(new Date(NOW.getTime() + 11 * MIN));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('al volver dentro de los últimos 5 minutos muestra la franja', () => {
    seed(10 * MIN);
    mount();
    vi.setSystemTime(new Date(NOW.getTime() + 7 * MIN));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(strip()).toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('cambio de contraseña: un expiresAt nuevo reprograma y oculta la franja', () => {
    seed(4 * MIN);
    mount();
    expect(strip()).toBeInTheDocument();

    act(() => {
      seed(24 * 60 * MIN);
      // TanStack Query avisa a los observadores con un `setTimeout(0)`: con reloj falso hay que avanzarlo.
      vi.advanceTimersByTime(1);
    });
    expect(strip()).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(5 * MIN);
    });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it.each([
    ['sin expiresAt', undefined],
    ['con un valor que no es una fecha', 'mañana'],
  ])('API %s: no aparece la franja ni se programa nada', (_name, value) => {
    seed(value);
    mount();
    act(() => {
      vi.advanceTimersByTime(60 * MIN);
    });
    expect(strip()).not.toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('trocea una demora mayor que 2³¹−1 ms: no dispara de inmediato y avisa a tiempo', () => {
    const thirtyDays = 30 * 24 * 60 * MIN;
    seed(thirtyDays);
    mount();
    expect(strip()).not.toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(thirtyDays - 5 * MIN - 1000);
    });
    expect(strip()).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(strip()).toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('no hay cuenta regresiva: el texto no cambia entre dos ticks de 1 s', () => {
    seed(4 * MIN);
    mount();
    const before = strip()?.textContent;
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(strip()?.textContent).toBe(before);
  });

  it('Renovar sesión abre la reautenticación en modo renew', () => {
    seed(4 * MIN);
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Renovar sesión' }));
    expect(useReauthStore.getState()).toMatchObject({ status: 'renewing', reason: 'renew' });
  });

  it('la franja de acciones sin completar es un status con su botón para cerrarla', () => {
    seed(24 * 60 * MIN);
    mount();
    act(() => {
      useReauthStore.setState({ incomplete: 2 });
    });
    expect(screen.getByText('2 acciones no se completaron: volvé a hacerlas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByText(/no se completaron/)).not.toBeInTheDocument();
  });
});
