/**
 * Change `add-application-from-job-posting`: diálogo de alta precargado desde la URL
 * (`?nueva=1&vacante=&perfil=`), registro en un paso y paso «Listo» con el enlace para copiar.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { makeApplication } from '@/test/fixtures/applications';
import { makeJobPosting } from '@/test/fixtures/job-postings';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import type { AdminCuratedProfile, JobPosting } from '../shared/admin-types';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function Probe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

const LINK = {
  id: 'sl-1',
  label: 'Globex · Backend Senior',
  code: 'abcdefghjk',
  revoked: false,
  opens: 0,
  firstOpenedAt: null,
  lastOpenedAt: null,
};

interface Setup {
  route: string;
  posting?: JobPosting | 'missing';
  profiles?: AdminCuratedProfile[];
  /** Respuesta del registro en cada llamada, en orden. */
  registerResponses?: (() => Response)[];
}

async function openPage(setup: Setup) {
  const writes = { registers: [] as Record<string, unknown>[], posts: 0, patches: 0 };
  const responses = [...(setup.registerResponses ?? [])];
  server.use(
    http.get(`${API}/admin/applications`, () => HttpResponse.json([])),
    http.get(`${API}/admin/curated-profiles`, () =>
      HttpResponse.json(
        setup.profiles ?? [makeAdminCuratedProfile({ id: 'cp-1', slug: 'ejemplo-backend' })],
      ),
    ),
    http.get(`${API}/admin/curated-profiles/:id/share-links`, () => HttpResponse.json([])),
    http.get(`${API}/admin/job-postings/:id`, () =>
      setup.posting === 'missing'
        ? HttpResponse.json({ statusCode: 404, message: 'No existe' }, { status: 404 })
        : HttpResponse.json(setup.posting ?? makeJobPosting()),
    ),
    http.post(`${API}/admin/applications/register`, async ({ request }) => {
      writes.registers.push((await request.json()) as Record<string, unknown>);
      const next = responses.shift();
      return next ? next() : HttpResponse.json({ created: true, application: makeApplication() });
    }),
    http.post(`${API}/admin/applications`, () => {
      writes.posts += 1;
      return HttpResponse.json(makeApplication(), { status: 201 });
    }),
    http.patch(`${API}/admin/applications/:id`, () => {
      writes.patches += 1;
      return HttpResponse.json(makeApplication());
    }),
    ...adminHandlers,
  );
  renderWithProviders(
    <>
      <AppRouter />
      <Probe />
    </>,
    { route: setup.route },
  );
  await screen.findByRole('heading', { name: 'Postulaciones' });
  return writes;
}

const registered =
  (created: boolean, over = {}) =>
  () =>
    HttpResponse.json(
      {
        created,
        application: makeApplication({
          id: 'reg-1',
          status: 'DRAFT',
          curatedProfileId: 'cp-1',
          profileSlug: 'ejemplo-backend',
          shareLink: LINK,
          ...over,
        }),
      },
      { status: created ? 201 : 200 },
    );

describe('Alta precargada desde la URL', () => {
  it('desde una vacante de Lever precarga los campos y fija el estado en Por postular', async () => {
    await openPage({
      route: '/admin/postulaciones?nueva=1&vacante=jp-1',
      posting: makeJobPosting({
        company: 'Globex',
        title: 'Backend Senior',
        applyUrl: 'https://jobs.lever.co/globex/1/apply',
      }),
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    expect(within(dialog).getByLabelText('Empresa *')).toHaveValue('Globex');
    expect(within(dialog).getByLabelText('Puesto *')).toHaveValue('Backend Senior');
    expect(within(dialog).getByLabelText('URL de la vacante')).toHaveValue(
      'https://jobs.lever.co/globex/1/apply',
    );
    expect(within(dialog).getByLabelText('Portal')).toHaveValue('lever');
    expect(within(dialog).getByLabelText('Estado')).toHaveValue('Por postular');
    expect(
      within(dialog).getByText(
        'Empieza como Por postular: copiá el enlace, postulate y cambiá el estado.',
      ),
    ).toBeInTheDocument();
  });

  it('con una vacante inexistente abre vacío con el aviso y no manda jobPostingId', async () => {
    const user = userEvent.setup();
    const writes = await openPage({
      route: '/admin/postulaciones?nueva=1&vacante=nope',
      posting: 'missing',
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    expect(
      within(dialog).getByText('No encontramos esa vacante: completá los datos a mano.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Empresa *')).toHaveValue('');
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Dev');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(writes.posts).toBe(1));
    expect(writes.registers).toEqual([]);
  });

  it('con un perfil existente lo elige, marca la casilla y oculta el selector Enlace', async () => {
    const user = userEvent.setup();
    await openPage({ route: '/admin/postulaciones?nueva=1&perfil=cp-1' });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    expect(within(dialog).getByLabelText('Perfil')).toHaveValue('cp-1');
    const checkbox = within(dialog).getByRole('checkbox', {
      name: 'Crear enlace de seguimiento',
    });
    expect(checkbox).toBeChecked();
    expect(within(dialog).queryByLabelText('Enlace')).toBeNull();

    // Al vaciar el perfil, la casilla se deshabilita.
    await user.selectOptions(within(dialog).getByLabelText('Perfil'), '');
    expect(checkbox).toBeDisabled();
    expect(checkbox).not.toBeChecked();
    expect(within(dialog).getByLabelText('Enlace')).toBeInTheDocument();
  });

  it('un perfil inexistente se ignora sin aviso', async () => {
    await openPage({ route: '/admin/postulaciones?nueva=1&perfil=nope' });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    expect(within(dialog).getByLabelText('Perfil')).toHaveValue('');
    expect(
      within(dialog).getByRole('checkbox', { name: 'Crear enlace de seguimiento' }),
    ).not.toBeChecked();
  });

  it('Nueva postulación sin parámetros guarda con POST /applications como antes', async () => {
    const user = userEvent.setup();
    const writes = await openPage({ route: '/admin/postulaciones' });
    await user.click(
      screen.getAllByRole('button', { name: /Nueva postulación/ }).at(0) as HTMLElement,
    );
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    expect(
      within(dialog).getByRole('checkbox', { name: 'Crear enlace de seguimiento' }),
    ).not.toBeChecked();
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Dev');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(writes.posts).toBe(1));
    expect(writes.registers).toEqual([]);
  });

  it('cancelar limpia nueva, vacante y perfil, conserva q y no escribe', async () => {
    const user = userEvent.setup();
    const writes = await openPage({
      route: '/admin/postulaciones?q=globex&nueva=1&vacante=jp-1',
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/postulaciones?q=globex');
    expect(writes).toMatchObject({ registers: [], posts: 0, patches: 0 });
  });
});

describe('Registrar y enlace listo para copiar', () => {
  it('registra con la casilla: manda la clave UUID y muestra «Listo» con el enlace y la copia', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const writes = await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1&vacante=jp-1',
      registerResponses: [registered(true)],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));

    const done = await screen.findByRole('dialog', { name: 'Postulación registrada' });
    const url = `${window.location.origin}/ejemplo-backend?via=abcdefghjk`;
    expect(within(done).getByLabelText('Enlace de seguimiento')).toHaveValue(url);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(url));
    expect(
      await within(done).findByText('Copiamos el enlace al portapapeles.'),
    ).toBeInTheDocument();
    expect(writes.registers[0]).toMatchObject({
      createShareLink: true,
      curatedProfileId: 'cp-1',
      jobPostingId: 'jp-1',
    });
    expect(writes.registers.at(0)?.registrationKey).toMatch(UUID_V4);
    expect(writes.registers[0]).not.toHaveProperty('status');

    await user.click(within(done).getByRole('button', { name: 'Listo' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/postulaciones$/);
  });

  it('el portapapeles falla: lo anuncia y el campo sigue a la vista', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denegado'));
    await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1',
      registerResponses: [registered(true)],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    const done = await screen.findByRole('dialog', { name: 'Postulación registrada' });
    expect(
      await within(done).findByText('No se pudo copiar: usá Copiar enlace.'),
    ).toBeInTheDocument();
    expect(within(done).getByLabelText('Enlace de seguimiento')).toBeInTheDocument();
  });

  it('un perfil PRIVATE avisa que el enlace responde 404 hasta publicarlo', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1',
      profiles: [
        makeAdminCuratedProfile({ id: 'cp-1', slug: 'ejemplo-backend', visibility: 'PRIVATE' }),
      ],
      registerResponses: [registered(true)],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    const done = await screen.findByRole('dialog', { name: 'Postulación registrada' });
    expect(
      within(done).getByText(
        'El perfil es privado: el enlace responde 404 hasta que lo publiques.',
      ),
    ).toBeInTheDocument();
  });

  it('un perfil PROTECTED pone el token antes de via en la URL', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1',
      profiles: [
        makeAdminCuratedProfile({
          id: 'cp-1',
          slug: 'ejemplo-backend',
          visibility: 'PROTECTED',
          accessToken: 'tok123',
        }),
      ],
      registerResponses: [registered(true)],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    const done = await screen.findByRole('dialog', { name: 'Postulación registrada' });
    expect(within(done).getByLabelText('Enlace de seguimiento')).toHaveValue(
      `${window.location.origin}/ejemplo-backend?token=tok123&via=abcdefghjk`,
    );
  });

  it('con created: false el título dice que ya estaba registrada', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1',
      registerResponses: [registered(false)],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(
      await screen.findByRole('dialog', { name: 'Esta postulación ya estaba registrada' }),
    ).toBeInTheDocument();
  });

  it('un 400 por perfil inexistente se explica en el diálogo, que sigue abierto', async () => {
    const user = userEvent.setup();
    await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1',
      registerResponses: [
        () =>
          HttpResponse.json(
            { statusCode: 400, message: 'El perfil curado no existe' },
            { status: 400 },
          ),
      ],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(
      await within(dialog).findByText('Ese perfil ya no existe. Elegí otro.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Nueva postulación' })).toBeInTheDocument();
  });

  it('un 409 dice que no se pudo crear el enlace', async () => {
    const user = userEvent.setup();
    await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1',
      registerResponses: [
        () =>
          HttpResponse.json(
            { statusCode: 409, message: 'Enlace de seguimiento: sin código libre' },
            { status: 409 },
          ),
      ],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(
      await within(dialog).findByText('No se pudo crear el enlace. Intentá de nuevo.'),
    ).toBeInTheDocument();
  });

  it('el reintento después de un error lleva la misma registrationKey', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const writes = await openPage({
      route: '/admin/postulaciones?nueva=1&perfil=cp-1',
      registerResponses: [
        () => HttpResponse.json({ statusCode: 409, message: 'x' }, { status: 409 }),
        registered(true),
      ],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.type(within(dialog).getByLabelText('Empresa *'), 'Globex');
    await user.type(within(dialog).getByLabelText('Puesto *'), 'Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    await within(dialog).findByText('No se pudo crear el enlace. Intentá de nuevo.');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    await screen.findByRole('dialog', { name: 'Postulación registrada' });
    expect(writes.registers).toHaveLength(2);
    expect(writes.registers.at(0)?.registrationKey).toBe(writes.registers.at(1)?.registrationKey);
  });

  it('con vacante y sin casilla registra sin enlace y cierra con el aviso', async () => {
    const user = userEvent.setup();
    const writes = await openPage({
      route: '/admin/postulaciones?nueva=1&vacante=jp-1',
      posting: makeJobPosting({ company: 'Globex' }),
      registerResponses: [
        () =>
          HttpResponse.json(
            { created: true, application: makeApplication({ id: 'reg-2', status: 'DRAFT' }) },
            { status: 201 },
          ),
      ],
    });
    const dialog = await screen.findByRole('dialog', { name: 'Nueva postulación' });
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    // Sonner conserva los avisos entre tests del mismo archivo: puede haber más de uno.
    expect((await screen.findAllByText('Postulación creada')).length).toBeGreaterThan(0);
    expect(writes.registers[0]).toMatchObject({ createShareLink: false, jobPostingId: 'jp-1' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('La vacante en la edición', () => {
  it('muestra «Registrada desde la vacante» con el enlace a la vacante', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/admin/applications`, () =>
        HttpResponse.json([
          makeApplication({ jobPosting: { id: 'jp-9', title: 'Backend Senior' } }),
        ]),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin/postulaciones' });
    await user.click(await screen.findByRole('button', { name: 'Editar Globex' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar postulación' });
    const link = within(dialog).getByRole('link', { name: 'Backend Senior' });
    expect(link).toHaveAttribute('href', '/admin/perfiles/desde-vacante?vacante=jp-9');
    expect(within(dialog).getByText(/Registrada desde la vacante/)).toBeInTheDocument();
  });

  it('sin vacante no muestra nada', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/admin/applications`, () => HttpResponse.json([makeApplication()])),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin/postulaciones' });
    await user.click(await screen.findByRole('button', { name: 'Editar Globex' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar postulación' });
    expect(within(dialog).queryByText(/Registrada desde la vacante/)).toBeNull();
  });
});
