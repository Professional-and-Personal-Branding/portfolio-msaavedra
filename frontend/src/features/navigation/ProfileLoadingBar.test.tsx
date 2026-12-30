import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers';
import { usePendingProfileStore } from './pending-profile-store';
import { PROFILE_LOADING_DELAY_MS, ProfileLoadingBar } from './ProfileLoadingBar';

function renderBar() {
  // Sin router de datos: con temporizadores falsos el `RouterProvider` no llega a pintar.
  return render(
    <MemoryRouter>
      <AppProviders>
        <ProfileLoadingBar />
      </AppProviders>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  usePendingProfileStore.setState({ pendingSlug: null, attempt: 0 });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ProfileLoadingBar (D2 de polish-motion-range-and-nav-pending)', () => {
  it('sin navegación pendiente no se dibuja nada', () => {
    renderBar();

    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('aparece recién después del retardo, con nombre localizado y sin valor (indeterminada)', () => {
    renderBar();

    act(() => {
      usePendingProfileStore.getState().start('ejemplo-backend');
    });
    act(() => {
      vi.advanceTimersByTime(PROFILE_LOADING_DELAY_MS - 1);
    });
    expect(screen.queryByRole('progressbar')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    const bar = screen.getByRole('progressbar', { name: 'Cargando perfil' });
    expect(bar).toHaveClass('t-progress');
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).not.toHaveAttribute('style');
  });

  it('una respuesta rápida no la muestra nunca (sin parpadeo)', () => {
    renderBar();
    const { start, finish } = usePendingProfileStore.getState();

    let attempt = 0;
    act(() => {
      attempt = start('ejemplo-backend');
    });
    act(() => {
      vi.advanceTimersByTime(PROFILE_LOADING_DELAY_MS - 50);
    });
    act(() => {
      finish(attempt);
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('desaparece al terminar la espera', () => {
    renderBar();
    const { start, finish } = usePendingProfileStore.getState();
    let attempt = 0;
    act(() => {
      attempt = start('ejemplo-backend');
    });
    act(() => {
      vi.advanceTimersByTime(PROFILE_LOADING_DELAY_MS);
    });
    expect(screen.getByRole('progressbar')).toBeInTheDocument();

    act(() => {
      finish(attempt);
    });

    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('un clic nuevo reinicia el retardo: el intento anterior no deja la barra a la vista', () => {
    renderBar();
    const { start, finish } = usePendingProfileStore.getState();
    let first = 0;
    act(() => {
      first = start('uno');
    });
    act(() => {
      vi.advanceTimersByTime(PROFILE_LOADING_DELAY_MS);
    });
    expect(screen.getByRole('progressbar')).toBeInTheDocument();

    act(() => {
      start('dos');
    });
    // El intento nuevo todavía no cumplió su retardo.
    expect(screen.queryByRole('progressbar')).toBeNull();
    act(() => {
      finish(first);
    });
    act(() => {
      vi.advanceTimersByTime(PROFILE_LOADING_DELAY_MS);
    });
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});
