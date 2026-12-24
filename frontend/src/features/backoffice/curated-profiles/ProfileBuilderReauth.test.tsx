/**
 * Constructor + reautenticación en el lugar (change `add-admin-session-reauth`, tareas 5.3 y 6.1):
 * el `PATCH` retenido por una sesión vencida, el atajo con el diálogo abierto y el borrador
 * recuperable de «Ir al login».
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { ADMIN, makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { makeCuratedProfile } from '@/test/fixtures/curated-profile';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { expirableSession } from '@/test/reauth-helpers';
import { renderWithProviders } from '@/test/render';
import { useReauthStore } from '../auth/reauth-store';
import { draftKey, useDraftRecoveryStore } from './draft-recovery-store';
import { toDraft } from './profile-draft';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

let session: ReturnType<typeof expirableSession>;
let patches: Record<string, unknown>[];

beforeEach(() => {
  session = expirableSession();
  patches = [];
  useDraftRecoveryStore.getState().clear();
  server.use(
    http.patch(`${API}/admin/curated-profiles/:id`, async ({ request }) => {
      patches.push((await request.json()) as Record<string, unknown>);
      return session.guard(() => HttpResponse.json(makeAdminCuratedProfile()))();
    }),
    http.post(`${API}/admin/curated-profiles/preview`, () =>
      HttpResponse.json(makeCuratedProfile()),
    ),
    ...session.handlers,
    ...adminHandlers,
  );
});

const title = () => screen.getByLabelText('Título (es)', { selector: 'input' });
const save = () => screen.getByRole('button', { name: /Guardar|Guardando/, hidden: true });

async function openBuilder(route = '/admin/perfiles/cp-1') {
  renderWithProviders(<AppRouter />, { route });
  await screen.findByTestId('preview-counts');
  await waitFor(() => expect(useReauthStore.getState().hadSession).toBe(true));
}

/** Pulsa Ctrl+S sobre el elemento y dice si la página canceló el «Guardar como» del navegador. */
function pressCtrlS(target: Element): boolean {
  const event = new KeyboardEvent('keydown', {
    key: 's',
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

const dialog = () => screen.findByRole('alertdialog', { name: 'Tu sesión venció' });

async function reenter(user: ReturnType<typeof userEvent.setup>) {
  const box = await dialog();
  await user.type(within(box).getByLabelText('Contraseña'), 'clave-de-prueba');
  await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));
}

describe('Constructor con la sesión vencida', () => {
  it('Guardar un perfil con la sesión vencida: dos PATCH, «Perfil guardado» y la barra limpia', async () => {
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' X');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    session.state.expired = true;
    await user.click(save());
    await dialog();
    await waitFor(() => expect(patches).toHaveLength(1));

    // Guardando mientras espera: la barra lo dice y Guardar no se puede volver a pulsar.
    expect(save()).toHaveTextContent('Guardando…');
    expect(save()).toBeDisabled();

    await reenter(user);

    expect((await screen.findAllByText('Perfil guardado')).length).toBeGreaterThan(0);
    expect(patches).toHaveLength(2);
    expect(patches[1]).toEqual(patches[0]);
    await waitFor(() => expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument());
    expect(screen.queryByText('Unauthorized')).not.toBeInTheDocument();
  });

  it('el atajo no guarda con el diálogo abierto', async () => {
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' X');
    session.state.expired = true;
    act(() => useReauthStore.getState().expire());
    const box = await dialog();

    const adminRequests: string[] = [];
    const onStart = ({ request }: { request: Request }) => {
      if (new URL(request.url).pathname.startsWith('/api/admin/')) adminRequests.push(request.url);
    };
    server.events.on('request:start', onStart);

    const prevented = pressCtrlS(within(box).getByLabelText('Contraseña'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    server.events.removeListener('request:start', onStart);

    expect(prevented).toBe(true);
    expect(adminRequests).toEqual([]);
    expect(patches).toHaveLength(0);
  });

  it('Ir al login con un PATCH en espera: no se reenvía, la mutación falla sin «Unauthorized»', async () => {
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' X');
    session.state.expired = true;
    await user.click(save());
    const box = await dialog();
    await waitFor(() => expect(patches).toHaveLength(1));

    await user.click(within(box).getByRole('button', { name: 'Ir al login' }));

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(patches).toHaveLength(1);
    expect(screen.queryByText('Unauthorized')).not.toBeInTheDocument();
  });
});

describe('Borrador recuperable después del vencimiento de la sesión', () => {
  /** «Ir al login» con cambios, y vuelve a entrar desde el login hasta la misma ficha. */
  async function goThroughLogin(user: ReturnType<typeof userEvent.setup>) {
    const box = await dialog();
    await user.click(within(box).getByRole('button', { name: 'Ir al login' }));
    await user.type(await screen.findByLabelText('Email'), ADMIN.email);
    await user.type(screen.getByLabelText('Contraseña'), 'clave-de-prueba');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByTestId('preview-counts');
  }

  it('Recuperar: pone el título editado y la barra dice «Cambios sin guardar»', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' editado');
    session.state.expired = true;
    act(() => useReauthStore.getState().expire());

    await goThroughLogin(user);

    const notice = await screen.findByText(/Hay cambios sin guardar de las \d{2}:\d{2}/);
    expect(notice).toHaveTextContent('que se interrumpieron porque venció la sesión');
    expect(notice).not.toHaveTextContent('El perfil cambió después');
    expect(title()).toHaveValue('Backend en Acme');
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Recuperar' }));

    expect(title()).toHaveValue('Backend en Acme editado');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(screen.queryByText(/Hay cambios sin guardar de las/)).not.toBeInTheDocument();
    expect(useDraftRecoveryStore.getState().entries).toEqual({});
    // La copia vive solo en memoria.
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('Descartar: la ficha muestra lo guardado y la copia se borra', async () => {
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' editado');
    session.state.expired = true;
    act(() => useReauthStore.getState().expire());
    await goThroughLogin(user);

    await user.click(await screen.findByRole('button', { name: 'Descartar' }));

    expect(screen.queryByText(/Hay cambios sin guardar de las/)).not.toBeInTheDocument();
    expect(title()).toHaveValue('Backend en Acme');
    expect(useDraftRecoveryStore.getState().entries).toEqual({});
  });

  it('sin cambios no hay copia', async () => {
    const user = userEvent.setup();
    await openBuilder();
    session.state.expired = true;
    act(() => useReauthStore.getState().expire());

    await goThroughLogin(user);

    expect(screen.queryByText(/Hay cambios sin guardar de las/)).not.toBeInTheDocument();
    expect(useDraftRecoveryStore.getState().entries).toEqual({});
  });

  it('volver a entrar desde el diálogo no necesita copia: el borrador sigue y no hay aviso', async () => {
    const user = userEvent.setup();
    await openBuilder();
    await user.type(title(), ' editado');
    session.state.expired = true;
    act(() => useReauthStore.getState().expire());

    await reenter(user);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    expect(title()).toHaveValue('Backend en Acme editado');
    expect(screen.queryByText(/Hay cambios sin guardar de las/)).not.toBeInTheDocument();
    expect(useDraftRecoveryStore.getState().entries).toEqual({});
  });

  it('el perfil cambió después: el aviso lo dice', async () => {
    useDraftRecoveryStore.getState().save(draftKey('cp-1'), {
      draft: { ...toDraft(makeAdminCuratedProfile()), slug: 'otro-slug' },
      baseUpdatedAt: '2026-12-01T10:00:00.000Z',
      savedAt: Date.now(),
    });
    await openBuilder();

    const notice = await screen.findByText(/Hay cambios sin guardar de las/);
    expect(notice).toHaveTextContent(
      'El perfil cambió después; si recuperás y guardás, esos cambios se reemplazan.',
    );
  });

  it('cerrar sesión borra la copia', async () => {
    const user = userEvent.setup();
    useDraftRecoveryStore.getState().save(draftKey('cp-1'), {
      draft: toDraft(makeAdminCuratedProfile()),
      baseUpdatedAt: null,
      savedAt: Date.now(),
    });
    await openBuilder();
    expect(await screen.findByText(/Hay cambios sin guardar de las/)).toBeInTheDocument();

    session.state.expired = true;
    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }));

    await screen.findByRole('button', { name: 'Entrar' });
    expect(useDraftRecoveryStore.getState().entries).toEqual({});
  });

  it('guardar borra la copia', async () => {
    const user = userEvent.setup();
    useDraftRecoveryStore.getState().save(draftKey('cp-1'), {
      draft: { ...toDraft(makeAdminCuratedProfile()), techFocus: 'Go' },
      baseUpdatedAt: null,
      savedAt: Date.now(),
    });
    await openBuilder();
    await user.click(await screen.findByRole('button', { name: 'Recuperar' }));
    await user.click(save());

    expect((await screen.findAllByText('Perfil guardado')).length).toBeGreaterThan(0);
    expect(patches).toHaveLength(1);
    expect(patches[0]).toMatchObject({ techFocus: 'Go' });
    expect(useDraftRecoveryStore.getState().entries).toEqual({});
  });
});
