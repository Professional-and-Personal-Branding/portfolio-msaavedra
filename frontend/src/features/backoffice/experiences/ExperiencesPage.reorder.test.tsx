/**
 * Visibilidad y orden desde la fila en Experiencias (change `add-inline-visibility-and-reorder`):
 * leyenda del orden cronológico, Switch en cada fila y **Mover** solo entre las del mismo mes.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ADMIN_EXPERIENCES, makeAdminExperience } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import type { AdminExperience } from '../shared/admin-types';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const LEGEND =
  'El portafolio ordena las experiencias por fecha de inicio, de la más reciente a la más antigua. Mover solo cambia el orden entre las que empiezan el mismo mes.';

const make = (
  id: string,
  company: string,
  startDate: string,
  extra: Partial<AdminExperience> = {},
) => makeAdminExperience({ id, company, startDate, role: { es: `Rol ${company}` }, ...extra });

/** Zeta (2024-05) y dos pares empatados: Atlas y Boreal (2023-01), Cobalto y Delta (2021-06). */
const TIED: AdminExperience[] = [
  make('exp-z', 'Zeta Demo', '2024-05', { order: 0 }),
  make('exp-a', 'Atlas Demo', '2023-01', { order: 0 }),
  make('exp-b', 'Boreal Demo', '2023-01', { order: 1 }),
  make('exp-c', 'Cobalto Demo', '2021-06', { order: 0 }),
  make('exp-d', 'Delta Demo', '2021-06', { order: 1 }),
  make('exp-t', 'Terracota Demo', '2019-01', { order: 0, visible: false }),
];

/** Experiencias con estado: `PUT` reordena y `PATCH` aplica el cambio en el siguiente `GET`. */
function stateful(initial: AdminExperience[]) {
  let current = [...initial];
  const puts: string[][] = [];
  const patches: Array<{ id: string; body: unknown }> = [];
  const handlers = [
    http.get(`${API}/admin/experiences`, () => HttpResponse.json(current)),
    http.put(`${API}/admin/experiences/order`, async ({ request }) => {
      const { ids } = (await request.json()) as { ids: string[] };
      puts.push(ids);
      current = ids.map((id) => current.find((item) => item.id === id)!);
      return new HttpResponse(null, { status: 204 });
    }),
    http.patch(`${API}/admin/experiences/:id`, async ({ request, params }) => {
      const body = (await request.json()) as Partial<AdminExperience>;
      patches.push({ id: String(params.id), body });
      const updated = { ...current.find((item) => item.id === params.id)!, ...body };
      current = current.map((item) => (item.id === params.id ? updated : item));
      return HttpResponse.json(updated);
    }),
  ];
  return { handlers, puts, patches };
}

const openPage = async (route = '/admin/experiencias') => {
  renderWithProviders(<AppRouter />, { route });
  await screen.findByRole('heading', { name: 'Experiencias' });
  // Solo la página: la barra lateral del panel también tiene una lista.
  return within(await screen.findByRole('main')).findAllByRole('listitem');
};

const statusText = () =>
  screen
    .getAllByRole('status')
    .map((node) => node.textContent)
    .join(' | ');
const companies = () =>
  within(screen.getByRole('main'))
    .getAllByRole('listitem')
    .map((item) => item.textContent?.match(/(\w+) Demo|Acme Corp|Globex|Initech/)?.[0]);

describe('ExperiencesPage — orden desde la fila', () => {
  it('Sin meses repetidos: se lee la leyenda y ninguna fila muestra Mover', async () => {
    server.use(...adminHandlers);
    await openPage();

    expect(screen.getByText(LEGEND)).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Mover / })).not.toBeInTheDocument();
    // El Switch está en todas las filas, ocultas incluidas.
    expect(screen.getAllByRole('switch')).toHaveLength(ADMIN_EXPERIENCES.length);
  });

  it('Dos experiencias del mismo mes: solo los pares muestran Mover y el anuncio nombra el mes', async () => {
    const state = stateful(TIED);
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    const movers = screen
      .getAllByRole('button', { name: /^Mover / })
      .map((b) => b.getAttribute('aria-label'));
    expect(movers).toEqual([
      'Mover Atlas Demo',
      'Mover Boreal Demo',
      'Mover Cobalto Demo',
      'Mover Delta Demo',
    ]);

    await user.click(screen.getByRole('button', { name: 'Mover Atlas Demo' }));
    expect(statusText()).toContain('Atlas Demo: posición 1 de 2 en 2023-01');
    await user.keyboard('{ArrowDown}');
    expect(statusText()).toContain('Atlas Demo: posición 2 de 2 en 2023-01');
  });

  it('Límite del grupo: la primera del grupo no sube aunque haya una más reciente encima', async () => {
    const state = stateful(TIED);
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Mover Atlas Demo' }));
    await user.keyboard('{ArrowUp}');

    expect(statusText()).toContain('Atlas Demo: posición 1 de 2 en 2023-01');
    expect(companies().slice(0, 3)).toEqual(['Zeta Demo', 'Atlas Demo', 'Boreal Demo']);
    expect(screen.getByRole('button', { name: 'Subir una posición' })).toBeDisabled();
    // Inicio y Fin van a los extremos del grupo.
    await user.keyboard('{End}');
    expect(statusText()).toContain('Atlas Demo: posición 2 de 2 en 2023-01');
    expect(companies().slice(0, 3)).toEqual(['Zeta Demo', 'Boreal Demo', 'Atlas Demo']);
  });

  it('Guardar: un PUT con todas las experiencias, ocultas incluidas, en el orden canónico nuevo', async () => {
    const state = stateful(TIED);
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Mover Delta Demo' }));
    await user.keyboard('{ArrowUp}{Enter}');

    await waitFor(() =>
      expect(state.puts).toEqual([['exp-z', 'exp-a', 'exp-b', 'exp-d', 'exp-c', 'exp-t']]),
    );
  });

  it('Switch: PATCH con solo { visible } y «Oculta» sin recargar', async () => {
    const state = stateful(TIED);
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    const toggle = screen.getByRole('switch', { name: 'Visible en el portafolio: Zeta Demo' });
    await user.click(toggle);

    await waitFor(() => expect(state.patches).toEqual([{ id: 'exp-z', body: { visible: false } }]));
    expect(within(toggle.closest('li')!).getByText('Oculta')).toBeInTheDocument();
  });

  it('Filtro en Experiencias: sin Mover, con el aviso, y el Switch de la oculta sigue disponible', async () => {
    const state = stateful(TIED);
    server.use(...state.handlers, ...adminHandlers);
    await openPage('/admin/experiencias?estado=ocultas');

    expect(screen.queryByRole('button', { name: /^Mover / })).not.toBeInTheDocument();
    expect(screen.getByText('Limpiá la búsqueda y los filtros para reordenar')).toBeVisible();
    expect(
      screen.getByRole('switch', { name: 'Visible en el portafolio: Terracota Demo' }),
    ).toBeEnabled();
  });

  it('con una búsqueda tampoco hay Mover; al limpiarla vuelven', async () => {
    const state = stateful(TIED);
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage('/admin/experiencias?q=demo');

    expect(screen.queryByRole('button', { name: /^Mover / })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));

    expect(screen.getByRole('button', { name: 'Mover Atlas Demo' })).toBeInTheDocument();
    expect(
      screen.queryByText('Limpiá la búsqueda y los filtros para reordenar'),
    ).not.toBeInTheDocument();
  });

  it('Sale del filtro: la fila sale, el foco pasa al Switch de la siguiente y se anuncia', async () => {
    const state = stateful(TIED);
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage('/admin/experiencias?estado=visibles');

    await user.click(screen.getByRole('switch', { name: 'Visible en el portafolio: Atlas Demo' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('switch', { name: 'Visible en el portafolio: Atlas Demo' }),
      ).toBeNull(),
    );
    expect(statusText()).toContain('Atlas Demo quedó oculta y salió del filtro');
    await waitFor(() =>
      expect(
        screen.getByRole('switch', { name: 'Visible en el portafolio: Boreal Demo' }),
      ).toHaveFocus(),
    );
  });

  it('Sale del filtro sin filas vecinas: el foco pasa al campo de búsqueda', async () => {
    const only = [make('exp-1', 'Atlas Demo', '2023-01')];
    const state = stateful(only);
    server.use(...state.handlers, ...adminHandlers);
    const user = userEvent.setup();
    await openPage('/admin/experiencias?estado=visibles');

    await user.click(screen.getByRole('switch', { name: 'Visible en el portafolio: Atlas Demo' }));

    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus());
  });
});
