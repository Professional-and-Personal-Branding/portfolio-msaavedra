import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { chooseFromRowMenu } from '@/test/row-menu';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const PUBLICADO = makeAdminCuratedProfile();
const DUPLICADO = makeAdminCuratedProfile({
  id: 'cp-2',
  slug: 'acme-backend-2',
  visibility: 'PRIVATE',
  listed: false,
  views: 0,
});

// add-curated-profile-lifecycle: duplicar y distinguir el estado de cada perfil.
describe('ProfilesPage', () => {
  it('«Desde una vacante» lleva a la pantalla de crear desde una vacante, junto a «Nuevo perfil»', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([PUBLICADO])),
      http.get(`${API}/admin/job-postings`, () => HttpResponse.json([])),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles' });
    expect(await screen.findByRole('button', { name: 'Nuevo perfil' })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Desde una vacante' }));
    expect(
      await screen.findByRole('heading', { name: 'Crear desde una vacante' }),
    ).toBeInTheDocument();
  });

  it('distingue un perfil publicado de un duplicado y de un archivado', async () => {
    const archivado = makeAdminCuratedProfile({
      id: 'cp-3',
      slug: 'viejo',
      archivedAt: '2026-10-01T00:00:00.000Z',
    });
    server.use(
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([PUBLICADO, DUPLICADO, archivado]),
      ),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles?estado=todos' });

    const fila = async (slug: string) =>
      (await screen.findByRole('link', { name: `Editar ${slug}` })).closest('li') as HTMLElement;

    const publicado = await fila('acme-backend');
    expect(within(publicado).getByText('Público')).toBeInTheDocument();
    expect(within(publicado).queryByText('No enumerado')).toBeNull();
    expect(within(publicado).queryByText('Archivado')).toBeNull();

    const duplicado = await fila('acme-backend-2');
    expect(within(duplicado).getByText('Privado')).toBeInTheDocument();
    expect(within(duplicado).getByText('No enumerado')).toBeInTheDocument();

    expect(within(await fila('viejo')).getByText('Archivado')).toBeInTheDocument();
  });

  it('Duplicar pide confirmación, crea la copia y abre el constructor sobre ella', async () => {
    let lista = [PUBLICADO];
    const duplicados: string[] = [];
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json(lista)),
      http.post(`${API}/admin/curated-profiles/:id/duplicate`, ({ params }) => {
        duplicados.push(String(params.id));
        lista = [PUBLICADO, DUPLICADO];
        return HttpResponse.json(DUPLICADO, { status: 201 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles' });

    await screen.findByRole('link', { name: 'Editar acme-backend' });
    await chooseFromRowMenu(user, 'acme-backend', 'Duplicar');
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/Nace privada y sin enumerar/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Duplicar' }));

    await waitFor(() => expect(duplicados).toEqual(['cp-1']));
    expect(await screen.findByLabelText('Slug *')).toHaveValue('acme-backend-2');
  });

  // add-admin-ui-kit (D4): Duplicar es una confirmación neutral, sin ícono de advertencia.
  it('Duplicar un perfil: diálogo neutral con el botón por defecto', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([PUBLICADO])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles' });

    await screen.findByRole('link', { name: 'Editar acme-backend' });
    await chooseFromRowMenu(user, 'acme-backend', 'Duplicar');
    const dialog = await screen.findByRole('alertdialog', { name: 'Duplicar perfil curado' });
    expect(dialog.querySelector('h2 svg')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Duplicar' })).toHaveAttribute(
      'data-variant',
      'default',
    );
  });

  // polish-views-updated-at-and-builder, P2: las visitas concuerdan en número.
  it('con una sola visita usa el singular en la fila y en el aviso de borrar', async () => {
    const unaVisita = makeAdminCuratedProfile({ views: 1 });
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([unaVisita])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles' });

    const fila = (await screen.findByRole('link', { name: 'Editar acme-backend' })).closest(
      'li',
    ) as HTMLElement;
    expect(within(fila).getByText('1 visita')).toBeInTheDocument();

    await chooseFromRowMenu(user, 'acme-backend', 'Borrar');
    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(dialog).toHaveTextContent('Se pierden 1 visita registrada.'));
  });
});

function Probe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

const perfil = (id: string, slug: string, roleType: string | null, extra = {}) =>
  makeAdminCuratedProfile({
    id,
    slug,
    title: { es: `Perfil ${slug}`, en: `Profile ${slug}` },
    roleType: roleType ? { es: roleType, en: roleType } : null,
    techFocus: null,
    ...extra,
  });

// 9 perfiles, uno archivado (escenarios de `curated-profile-builder` de este change).
const NUEVE = [
  perfil('p1', 'all', null, { roleType: {} }),
  perfil('p2', 'ejemplo-backend', 'Backend'),
  perfil('p3', 'ejemplo-dirigido', 'Backend'),
  perfil('p4', 'ejemplo-fullstack', 'Fullstack'),
  perfil('p5', 'ejemplo-fullstack-2', 'Fullstack'),
  perfil('p6', 'ejemplo-arquitecto', 'Arquitecto'),
  perfil('p7', 'ejemplo-generalista', 'Generalista'),
  perfil('p8', 'ejemplo-liderazgo', 'Liderazgo'),
  perfil('p9', 'ejemplo-archivado', 'Backend', { archivedAt: '2026-10-01T00:00:00.000Z' }),
];

async function openList(route: string, data = NUEVE) {
  server.use(
    http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json(data)),
    ...adminHandlers,
  );
  renderWithProviders(
    <>
      <AppRouter />
      <Probe />
    </>,
    { route },
  );
  await screen.findByRole('heading', { name: 'Perfiles curados' });
  await screen.findByRole('search', { name: 'Buscar perfiles' });
}

const slugs = () =>
  screen
    .getAllByRole('link', { name: /^Editar / })
    .map((link) => link.getAttribute('aria-label')?.replace('Editar ', ''));

describe('ProfilesPage — búsqueda, filtro y agrupación', () => {
  it('Archivados ocultos por defecto: se listan 8 y la barra dice «Mostrando 8 de 9 perfiles»', async () => {
    await openList('/admin/perfiles');
    expect(slugs()).toHaveLength(8);
    expect(slugs()).not.toContain('ejemplo-archivado');
    expect(within(screen.getByRole('search')).getByRole('status')).toHaveTextContent(
      'Mostrando 8 de 9 perfiles',
    );
  });

  it('Ver los archivados: ?estado=archivados lista solo el archivado, con su marca', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles');
    await user.click(screen.getByRole('combobox', { name: 'Mostrar' }));
    await user.click(await screen.findByRole('option', { name: 'Archivados' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/admin/perfiles?estado=archivados');
    expect(slugs()).toEqual(['ejemplo-archivado']);
    expect(screen.getByText('Archivado')).toBeInTheDocument();
  });

  it('Valor por defecto fuera de la URL: Archivados y de vuelta a Activos', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles');
    await user.click(screen.getByRole('combobox', { name: 'Mostrar' }));
    await user.click(await screen.findByRole('option', { name: 'Archivados' }));
    expect(screen.getByTestId('location')).toHaveTextContent('?estado=archivados');
    await user.click(screen.getByRole('combobox', { name: 'Mostrar' }));
    await user.click(await screen.findByRole('option', { name: 'Activos' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/perfiles$/);
  });

  it('Buscar por tipo de rol y por slug', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles');
    const campo = screen.getByRole('searchbox', { name: 'Buscar perfiles' });
    await user.type(campo, 'fullstack');
    expect(slugs()).toEqual(['ejemplo-fullstack', 'ejemplo-fullstack-2']);
    await user.clear(campo);
    await user.type(campo, 'dirigido');
    expect(slugs()).toEqual(['ejemplo-dirigido']);
  });

  it('Solo espacios lista lo mismo que sin búsqueda', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles');
    await user.type(screen.getByRole('searchbox', { name: 'Buscar perfiles' }), '   ');
    expect(slugs()).toHaveLength(8);
  });

  it('Recargar con la búsqueda: ?q=back deja el campo y la lista filtrada', async () => {
    await openList('/admin/perfiles?q=back');
    expect(screen.getByRole('searchbox', { name: 'Buscar perfiles' })).toHaveValue('back');
    expect(slugs()).toEqual(['ejemplo-backend', 'ejemplo-dirigido']);
  });

  it('Agrupar: ?agrupar=rol, «Sin tipo de rol · 1» primero y «Backend · 2»', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles');
    await user.click(screen.getByRole('switch', { name: 'Agrupar por tipo de rol' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/admin/perfiles?agrupar=rol');
    const encabezados = within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(encabezados[0]).toBe('Sin tipo de rol · 1');
    expect(encabezados).toContain('Backend · 2');
    const grupo = screen.getByRole('region', { name: 'Backend · 2' });
    expect(within(grupo).getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
  });

  it('Agrupar con búsqueda: solo el grupo «Backend», sin encabezados vacíos', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles?agrupar=rol');
    await user.type(screen.getByRole('searchbox', { name: 'Buscar perfiles' }), 'backend');
    const encabezados = within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(encabezados).toEqual(['Backend · 2']);
  });

  it('Desactivar la agrupación: la URL queda sin agrupar y sin encabezados de grupo', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles?agrupar=rol');
    await user.click(screen.getByRole('switch', { name: 'Agrupar por tipo de rol' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/perfiles$/);
    expect(within(screen.getByRole('main')).queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });

  it('Sin agrupar el orden es el de la API', async () => {
    await openList('/admin/perfiles');
    expect(slugs()[0]).toBe('all');
    expect(slugs()[1]).toBe('ejemplo-backend');
  });

  it('Limpiar filtros: quita q y estado, conserva agrupar y se listan los activos agrupados', async () => {
    const user = userEvent.setup();
    await openList('/admin/perfiles?q=zzzz&estado=archivados&agrupar=rol');
    expect(screen.getByText('Ningún resultado')).toBeInTheDocument();
    expect(within(screen.getByRole('search')).getByRole('status')).toHaveTextContent(
      'Mostrando 0 de 9 perfiles',
    );
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/perfiles\?agrupar=rol$/);
    expect(screen.getByRole('searchbox', { name: 'Buscar perfiles' })).toHaveValue('');
    expect(within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(1);
    expect(slugs()).toHaveLength(8);
  });

  it('Ningún resultado con todos archivados avisa cuántos hay', async () => {
    await openList('/admin/perfiles', [
      perfil('a1', 'viejo-1', 'Backend', { archivedAt: '2026-10-01T00:00:00.000Z' }),
      perfil('a2', 'viejo-2', 'Backend', { archivedAt: '2026-10-01T00:00:00.000Z' }),
    ]);
    expect(screen.getByText('Ningún resultado')).toBeInTheDocument();
    expect(screen.getByText(/Hay 2 archivados: elegí Archivados en Mostrar\./)).toBeInTheDocument();
  });

  it('Lista vacía de datos: sin barra', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([])),
      ...adminHandlers,
    );
    renderWithProviders(<AppRouter />, { route: '/admin/perfiles' });
    expect(await screen.findByText('Todavía no hay perfiles curados')).toBeInTheDocument();
    expect(screen.queryByRole('search')).toBeNull();
  });

  it('Valor desconocido: ?estado=borrados cae a Activos sin reescribir la URL', async () => {
    await openList('/admin/perfiles?estado=borrados');
    expect(slugs()).toHaveLength(8);
    expect(screen.getByRole('combobox', { name: 'Mostrar' })).toHaveTextContent('Activos');
    expect(screen.getByTestId('location')).toHaveTextContent('?estado=borrados');
  });
});
