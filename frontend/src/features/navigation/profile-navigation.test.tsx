import { configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers';
import { createQueryClient } from '@/app/query-client';
import { AppRouter } from '@/app/router';
import { makeCuratedProfile } from '@/test/fixtures/curated-profile';
import { delay } from 'msw';
import { API, http, HttpResponse, server } from '@/test/msw';
import { curatedProfileQueryKey } from '../curated-view/hooks/use-curated-profile';

// Estos tests esperan respuestas con demora real (MSW con `delay`) y recorren menús de Radix: con la
// suite entera corriendo en paralelo, el segundo de espera por defecto no alcanza.
const DEFAULT_ASYNC_TIMEOUT = 1000;
beforeAll(() => {
  configure({ asyncUtilTimeout: 4000 });
  server.listen({ onUnhandledRequest: 'error' });
});
afterEach(() => server.resetHandlers());
afterAll(() => {
  configure({ asyncUtilTimeout: DEFAULT_ASYNC_TIMEOUT });
  server.close();
});

const routers: ReturnType<typeof createBrowserRouter>[] = [];

/**
 * Render con la caché de producción (`createQueryClient`: `staleTime` de 5 minutos): el perfil que
 * trae la navegación tiene que seguir en la caché cuando monta la vista de destino.
 */
function renderApp(route: string) {
  // Con router de navegador: solo ese expone `router.window`, sin el cual React Router no llama a
  // `document.startViewTransition`.
  window.history.replaceState(null, '', route);
  const router = createBrowserRouter([{ path: '*', element: <AppRouter /> }]);
  routers.push(router);
  return render(
    <AppProviders queryClient={createQueryClient()}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

/** `document.startViewTransition` simulado: aplica la actualización y resuelve como el navegador. */
function stubViewTransition() {
  const start = vi.fn((update?: () => void | Promise<void>) => {
    const done = Promise.resolve(update?.()).then(() => undefined);
    return { finished: done, ready: done, updateCallbackDone: done, skipTransition: vi.fn() };
  });
  Object.defineProperty(document, 'startViewTransition', { configurable: true, value: start });
  return start;
}

/** `prefers-reduced-motion: reduce` activo. */
function stubReducedMotion() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

/** Perfil con un nombre propio por slug, para saber cuál se ve. */
const profileOf = (slug: string) =>
  makeCuratedProfile({
    slug,
    profile: { ...makeCuratedProfile().profile!, fullName: `Nombre de ${slug}` },
  });

/** Registra los GET de cada perfil y responde tras `delayMs`. */
function serveProfiles(requests: string[], delayMs = 0, status = 200) {
  server.use(
    http.get(`${API}/curated-profiles/:slug`, async ({ params }) => {
      const slug = String(params.slug);
      requests.push(slug);
      // La home carga rápido: la espera es solo de los perfiles a los que se navega.
      if (delayMs && slug !== 'all') await delay(delayMs);
      if (status !== 200 || slug === 'no-existe') {
        return HttpResponse.json({ statusCode: 404, message: 'Not Found' }, { status: 404 });
      }
      return HttpResponse.json(profileOf(slug));
    }),
  );
}

async function openMenuAndPick(user: ReturnType<typeof userEvent.setup>, name: RegExp | string) {
  await screen.findByRole('heading', { level: 1, name: 'Nombre de all' });
  await user.click(await screen.findByRole('button', { name: 'Perfiles' }));
  await user.click(await screen.findByRole('menuitem', { name }));
}

beforeEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition');
});
afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition');
  vi.unstubAllGlobals();
  for (const router of routers.splice(0)) router.dispose();
});

describe('cambio de perfil con view transition (D1 y D2 de relook-view-transitions)', () => {
  it('Perfil ya pintado: no navega antes de la respuesta y la transición muestra el hero', async () => {
    const start = stubViewTransition();
    const requests: string[] = [];
    serveProfiles(requests, 100);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);

    // Mientras llega la respuesta la vista sigue siendo la home y todavía no hubo transición.
    expect(start).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Nombre de all' })).toBeInTheDocument();

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' }),
    ).toBeInTheDocument();
    // El primer render del destino ya tenía los datos: nunca se mostró el esqueleto.
    expect(screen.queryByRole('status', { name: 'Cargando…' })).toBeNull();
  });

  it('Una sola petición y una sola visita por cambio', async () => {
    stubViewTransition();
    const requests: string[] = [];
    serveProfiles(requests);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);
    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });

    expect(requests.filter((slug) => slug === 'perfil-3')).toHaveLength(1);
  });

  it('Respuesta lenta: pasado 1 s navega sin transición, con esqueleto y una sola petición', async () => {
    const start = stubViewTransition();
    const requests: string[] = [];
    serveProfiles(requests, 1500);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);

    expect(
      await screen.findByRole('status', { name: 'Cargando…' }, { timeout: 2000 }),
    ).toBeVisible();
    expect(start).not.toHaveBeenCalled();
    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' }, { timeout: 3000 });
    expect(requests.filter((slug) => slug === 'perfil-3')).toHaveLength(1);
  });

  it('Sin soporte de startViewTransition navega sin esperar la respuesta', async () => {
    const requests: string[] = [];
    serveProfiles(requests, 400);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);

    // Sin espera previa: el esqueleto aparece enseguida, mucho antes de los 400 ms de la API.
    expect(await screen.findByRole('status', { name: 'Cargando…' })).toBeVisible();
    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
  });

  it('Con Ctrl+clic el enlace no espera ni llama a startViewTransition', async () => {
    const start = stubViewTransition();
    const requests: string[] = [];
    serveProfiles(requests, 400);
    const user = userEvent.setup();
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'Nombre de all' });
    await user.click(await screen.findByRole('button', { name: 'Perfiles' }));
    const item = await screen.findByRole('menuitem', { name: /Perfil 3/ });

    await user.keyboard('{Control>}');
    await user.click(item);
    await user.keyboard('{/Control}');

    expect(start).not.toHaveBeenCalled();
    expect(item).not.toHaveAttribute('aria-busy');
  });

  it('Espera visible: el enlace elegido lleva aria-busy hasta que llega el perfil (panel móvil)', async () => {
    stubViewTransition();
    serveProfiles([], 300);
    const user = userEvent.setup();
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'Nombre de all' });

    await user.click(await screen.findByRole('button', { name: 'Abrir menú' }));
    const panel = await screen.findByRole('dialog');
    await user.click(await within(panel).findByRole('link', { name: /Perfil 3/ }));

    expect(within(panel).getByRole('link', { name: /Perfil 3/ })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
  });

  it('Indicio de carga en escritorio: el menú se cierra y la barra superior sigue mostrando la espera (D2 de polish-motion-range-and-nav-pending)', async () => {
    stubViewTransition();
    serveProfiles([], 900);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);

    // Radix cerró el menú y desmontó el enlace: lo único que queda es la barra.
    expect(screen.queryByRole('menuitem', { name: /Perfil 3/ })).toBeNull();
    const bar = await screen.findByRole('progressbar', { name: 'Cargando perfil' });
    expect(bar.closest('header')).toHaveAttribute('aria-busy', 'true');

    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull());
    expect(screen.getByRole('banner')).not.toHaveAttribute('aria-busy');
  });

  it('Respuesta rápida: el indicio no llega a mostrarse', async () => {
    stubViewTransition();
    serveProfiles([], 20);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);
    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });

    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('Un segundo clic gana: se navega al último destino', async () => {
    const start = stubViewTransition();
    serveProfiles([], 800);
    const user = userEvent.setup();
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'Nombre de all' });

    await user.click(await screen.findByRole('button', { name: 'Abrir menú' }));
    const panel = await screen.findByRole('dialog');
    await user.click(await within(panel).findByRole('link', { name: /Perfil 3/ }));
    await user.click(within(panel).getByRole('link', { name: /Perfil 4/ }));

    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-4' });
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('el nombre de la barra vuelve a la home con la misma transición', async () => {
    const start = stubViewTransition();
    serveProfiles([], 50);
    renderApp('/perfil-3');
    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });

    await userEvent.setup().click(screen.getByRole('link', { name: 'Nombre de perfil-3' }));

    await screen.findByRole('heading', { level: 1, name: 'Nombre de all' });
    expect(start).toHaveBeenCalledTimes(1);
  });
});

describe('clave de consulta compartida (D1)', () => {
  it('la clave de la navegación es la misma que arma useCuratedProfile (sin token, via ni src)', () => {
    expect(curatedProfileQueryKey('perfil-3', { locale: 'es', token: null })).toEqual([
      'curated-profile',
      'perfil-3',
      'es',
      null,
      null,
      null,
    ]);
  });
});

describe('foco al título del perfil (D4)', () => {
  it('Foco en el nombre: con el teclado, el h1 recibe el foco y no está en el orden de Tab', async () => {
    stubViewTransition();
    serveProfiles([]);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);

    const heading = await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(heading).toHaveAttribute('tabindex', '-1');
  });

  it('el foco también va al título sin soporte de view transitions', async () => {
    serveProfiles([]);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);

    const heading = await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it('Perfil inexistente: el foco queda en el <main>', async () => {
    stubViewTransition();
    serveProfiles([]);
    server.use(
      http.get(`${API}/curated-profiles`, () =>
        HttpResponse.json([
          { slug: 'all', title: 'Perfil completo', roleType: '', techFocus: null },
          { slug: 'no-existe', title: 'Fantasma', roleType: 'Backend', techFocus: null },
        ]),
      ),
    );
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Fantasma/);

    await waitFor(() => expect(document.getElementById('contenido')).toHaveFocus());
  });

  it('Carga inicial: abrir /perfil-3 no mueve el foco', async () => {
    serveProfiles([]);
    renderApp('/perfil-3');

    const heading = await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });

    expect(heading).not.toHaveFocus();
    expect(document.body).toHaveFocus();
  });

  it('el h1 no entra en el orden de tabulación', async () => {
    serveProfiles([]);
    const user = userEvent.setup();
    renderApp('/perfil-3');
    const heading = await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });

    for (let i = 0; i < 12; i += 1) {
      await user.tab();
      expect(heading).not.toHaveFocus();
    }
  });

  it('Cambio de idioma después: el foco no vuelve a moverse', async () => {
    stubViewTransition();
    serveProfiles([]);
    const user = userEvent.setup();
    renderApp('/');
    await openMenuAndPick(user, /Perfil 3/);
    const heading = await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
    await waitFor(() => expect(heading).toHaveFocus());

    const english = screen.getByRole('button', { name: 'en' });
    await user.click(english);

    await waitFor(() => expect(english).toHaveAttribute('aria-pressed', 'true'));
    await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
    expect(english).toHaveFocus();
  });

  it('Navegación con movimiento reducido: sin startViewTransition ni espera, y el foco igual va al título', async () => {
    stubReducedMotion();
    const start = stubViewTransition();
    serveProfiles([], 300);
    const user = userEvent.setup();
    renderApp('/');

    await openMenuAndPick(user, /Perfil 3/);

    // Sin espera previa: aparece el esqueleto antes de que responda la API.
    expect(await screen.findByRole('status', { name: 'Cargando…' })).toBeVisible();
    const heading = await screen.findByRole('heading', { level: 1, name: 'Nombre de perfil-3' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(start).not.toHaveBeenCalled();
  });
});
