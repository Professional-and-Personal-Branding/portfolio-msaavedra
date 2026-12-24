import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { EMPTY_ANALYTICS } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithRouter } from '@/test/render-with-router';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const empty = (path: string) => http.get(`${API}/admin/${path}`, () => HttpResponse.json([]));

// fix-admin-quick-frictions (D10): cada lista vacía ofrece la misma acción que el encabezado.
describe('Estados vacíos con su acción', () => {
  const cases: Array<{
    name: string;
    route: string;
    paths: string[];
    button: string;
    dialog: string;
  }> = [
    {
      name: 'Experiencias',
      route: '/admin/experiencias',
      paths: ['experiences'],
      button: 'Nueva experiencia',
      dialog: 'Nueva experiencia',
    },
    {
      name: 'Formación (formación)',
      route: '/admin/formacion',
      paths: ['education', 'certifications'],
      button: 'Nueva formación',
      dialog: 'Nueva formación',
    },
    {
      name: 'Formación (certificaciones)',
      route: '/admin/formacion',
      paths: ['education', 'certifications'],
      button: 'Nueva certificación',
      dialog: 'Nueva certificación',
    },
    {
      name: 'Proyectos (proyectos)',
      route: '/admin/proyectos',
      paths: ['projects', 'featured-repositories', 'social-links'],
      button: 'Nuevo proyecto',
      dialog: 'Nuevo proyecto',
    },
    {
      name: 'Proyectos (repositorios)',
      route: '/admin/proyectos',
      paths: ['projects', 'featured-repositories', 'social-links'],
      button: 'Nuevo repositorio',
      dialog: 'Nuevo repositorio',
    },
    {
      name: 'Proyectos (enlaces)',
      route: '/admin/proyectos',
      paths: ['projects', 'featured-repositories', 'social-links'],
      button: 'Nuevo enlace',
      dialog: 'Nuevo enlace',
    },
    {
      name: 'Perfiles',
      route: '/admin/perfiles',
      paths: ['curated-profiles'],
      button: 'Nuevo perfil',
      dialog: '',
    },
    {
      name: 'Postulaciones',
      route: '/admin/postulaciones?estado=todas',
      paths: ['applications'],
      button: 'Nueva postulación',
      dialog: 'Nueva postulación',
    },
  ];

  it.each(cases)(
    '$name: el botón del estado vacío hace lo mismo que el del encabezado',
    async (c) => {
      server.use(...c.paths.map(empty), ...adminHandlers);
      const user = userEvent.setup();
      const router = renderWithRouter(<AppRouter />, c.route);

      // El encabezado aparece primero; el estado vacío, cuando llega la lista.
      await waitFor(() =>
        expect(screen.getAllByRole('button', { name: c.button })).toHaveLength(2),
      );

      await user.click(screen.getAllByRole('button', { name: c.button })[1]!);
      if (c.dialog) {
        expect(await screen.findByRole('dialog', { name: c.dialog })).toBeInTheDocument();
      } else {
        await waitFor(() => expect(router.state.location.pathname).toBe('/admin/perfiles/nuevo'));
      }
    },
  );

  it('Postulaciones con un filtro sin resultados ofrece Ver todas', async () => {
    server.use(empty('applications'), ...adminHandlers);
    const user = userEvent.setup();
    const router = renderWithRouter(<AppRouter />, '/admin/postulaciones?estado=hired');

    await screen.findByText('No hay postulaciones con este estado');
    await user.click(screen.getByRole('button', { name: 'Ver todas' }));
    await waitFor(() => expect(router.state.location.search).toBe('?estado=todas'));
    expect(await screen.findByText('Todavía no registraste postulaciones')).toBeInTheDocument();
  });

  it('el Dashboard sin visitas no lleva botón de alta', async () => {
    server.use(
      http.get(`${API}/admin/analytics/views`, () => HttpResponse.json(EMPTY_ANALYTICS)),
      ...adminHandlers,
    );
    renderWithRouter(<AppRouter />, '/admin');
    const title = await screen.findByText('Todavía no hay visitas');
    expect(within(title.parentElement!).queryByRole('button')).toBeNull();
  });
});
