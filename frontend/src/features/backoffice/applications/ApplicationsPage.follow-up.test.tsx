import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeApplication } from '@/test/fixtures/applications';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { localToday } from './application-status';
import { addDays } from './follow-up';

// change `add-application-follow-up`: columna Seguimiento, bloque, filtro, menú de la fila y diálogo.

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const WAIT = { timeout: 5000 };
const TODAY = () => localToday();
const day = (offset: number) => addDays(TODAY(), offset);
/** Mediodía local de hace `daysAgo` días, como instante ISO. */
const localNoon = (daysAgo: number) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12).toISOString();
};

function Probe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

interface Patch {
  id: string;
  body: Record<string, unknown>;
}

/** Abre la pantalla; registra las peticiones de lista (`status`) y los `PATCH` de la fila. */
async function openPage(
  data = [makeApplication()],
  route = '/admin/postulaciones',
  patchResponse: (patch: Patch) => Response = () =>
    HttpResponse.json(makeApplication({ status: 'OFFER' })),
) {
  const statuses: (string | null)[] = [];
  const patches: Patch[] = [];
  server.use(
    http.get(`${API}/admin/applications`, ({ request }) => {
      statuses.push(new URL(request.url).searchParams.get('status'));
      return HttpResponse.json(data);
    }),
    http.patch(`${API}/admin/applications/:id`, async ({ request, params }) => {
      const patch = { id: String(params.id), body: (await request.json()) as Patch['body'] };
      patches.push(patch);
      return patchResponse(patch);
    }),
    ...adminHandlers,
  );
  renderWithProviders(
    <>
      <AppRouter />
      <Probe />
    </>,
    { route },
  );
  await screen.findByRole('heading', { name: 'Postulaciones' });
  return { statuses, patches };
}

const rowOf = (company: string): HTMLElement => {
  const row = screen.getByText(company).closest('tr');
  if (!row) throw new Error(`No hay fila para ${company}`);
  return row;
};

describe('Columna Seguimiento', () => {
  it('Vencida: «Vencida el 20/12/2026»; hoy: «Hoy»; futura: la fecha', async () => {
    await openPage([
      makeApplication({ id: 'v', company: 'Vencida SA', nextActionAt: day(-3) }),
      makeApplication({ id: 'h', company: 'Hoy SA', nextActionAt: day(0) }),
      makeApplication({ id: 'f', company: 'Futura SA', nextActionAt: day(4) }),
      makeApplication({ id: 'n', company: 'Nada SA' }),
    ]);
    await screen.findByText('Vencida SA');
    const [y, m, d] = day(-3).split('-');
    expect(within(rowOf('Vencida SA')).getByText(`Vencida el ${d}/${m}/${y}`)).toBeInTheDocument();
    expect(within(rowOf('Hoy SA')).getByText('Hoy')).toBeInTheDocument();
    const [fy, fm, fd] = day(4).split('-');
    expect(within(rowOf('Futura SA')).getByText(`${fd}/${fm}/${fy}`)).toBeInTheDocument();
    expect(within(rowOf('Nada SA')).getAllByText('—').length).toBeGreaterThan(0);
  });

  it('Estancada lleva la insignia; Agendada pospone la estancada', async () => {
    await openPage([
      makeApplication({ id: 'e', company: 'Quieta SA', stale: true }),
      makeApplication({ id: 'p', company: 'Agendada SA', stale: true, nextActionAt: day(2) }),
    ]);
    await screen.findByText('Quieta SA');
    expect(within(rowOf('Quieta SA')).getByText('Estancada')).toBeInTheDocument();
    expect(within(rowOf('Agendada SA')).queryByText('Estancada')).toBeNull();
  });

  it('La abrieron después de postular (y Abierto el… sigue); antes de postular no dice nada', async () => {
    const link = (lastOpenedAt: string) => ({
      id: 'sl',
      label: 'Enlace',
      code: 'abcdefghjk',
      revoked: false,
      opens: 2,
      firstOpenedAt: localNoon(12),
      lastOpenedAt,
    });
    await openPage([
      makeApplication({
        id: 'a',
        company: 'Abierta SA',
        appliedAt: day(-10),
        shareLink: link(localNoon(2)),
      }),
      makeApplication({
        id: 'b',
        company: 'Antes SA',
        appliedAt: day(-1),
        shareLink: link(localNoon(5)),
      }),
    ]);
    await screen.findByText('Abierta SA');
    expect(within(rowOf('Abierta SA')).getByText('La abrieron hace 2 días')).toBeInTheDocument();
    expect(within(rowOf('Abierta SA')).getByText(/Abierto el/)).toBeInTheDocument();
    expect(within(rowOf('Antes SA')).queryByText(/La abrieron/)).toBeNull();
  });
});

describe('Bloque «Para hacer hoy»', () => {
  const PENDING = [
    makeApplication({ id: 'a', company: 'A SA', nextActionAt: day(0) }),
    makeApplication({ id: 'b', company: 'B SA', nextActionAt: day(-2) }),
    makeApplication({ id: 'c', company: 'C SA', stale: true }),
  ];

  it('Conteos: «2 para hoy · 1 estancada»', async () => {
    await openPage(PENDING);
    const region = await screen.findByRole('region', { name: 'Para hacer hoy' });
    expect(region).toHaveTextContent('2 para hoy · 1 estancada');
  });

  it('Ver para hoy escribe seguimiento y quita estado en una escritura', async () => {
    const user = userEvent.setup();
    await openPage(PENDING, '/admin/postulaciones?estado=todas&q=sa');
    await user.click(await screen.findByRole('button', { name: 'Ver para hoy' }));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/admin/postulaciones?q=sa&seguimiento=hoy',
      ),
    );
  });

  it('Independiente del filtro: con ?estado=rejected sigue diciendo «1 para hoy»', async () => {
    await openPage(
      [makeApplication({ id: 'a', company: 'A SA', nextActionAt: day(-1) })],
      '/admin/postulaciones?estado=rejected',
    );
    const region = await screen.findByRole('region', { name: 'Para hacer hoy' });
    expect(region).toHaveTextContent('1 para hoy');
    expect(within(region).queryByRole('button', { name: 'Ver estancadas' })).toBeNull();
  });

  it('Nada pendiente: la región no aparece', async () => {
    await openPage([makeApplication({ nextActionAt: day(3) })]);
    await screen.findByText('Globex');
    expect(screen.queryByRole('region', { name: 'Para hacer hoy' })).toBeNull();
  });

  it('una cerrada con fecha vieja no cuenta', async () => {
    await openPage(
      [makeApplication({ status: 'REJECTED', nextActionAt: day(-5) })],
      '/admin/postulaciones?estado=todas',
    );
    await screen.findByText('Globex');
    expect(screen.queryByRole('region', { name: 'Para hacer hoy' })).toBeNull();
  });
});

describe('Filtro «Seguimiento»', () => {
  const LIST = [
    makeApplication({ id: 'a', company: 'Tarde SA', nextActionAt: day(-1) }),
    makeApplication({ id: 'b', company: 'Antigua SA', nextActionAt: day(-9) }),
    makeApplication({ id: 'c', company: 'Libre SA' }),
  ];

  it('Para hoy en la URL: solo las que vencen, la más vencida primero', async () => {
    await openPage(LIST, '/admin/postulaciones?seguimiento=hoy');
    await screen.findByText('Antigua SA');
    expect(screen.queryByText('Libre SA')).toBeNull();
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('Antigua SA');
    expect(rows[1]).toHaveTextContent('Tarde SA');
    expect(screen.getByRole('combobox', { name: 'Seguimiento' })).toHaveTextContent('Para hoy');
  });

  it('Valor desconocido: muestra Todas y la URL no se reescribe', async () => {
    await openPage(LIST, '/admin/postulaciones?seguimiento=mañana');
    await screen.findByText('Libre SA');
    expect(screen.getByRole('combobox', { name: 'Seguimiento' })).toHaveTextContent('Todas');
    expect(screen.getByTestId('location')).toHaveTextContent('?seguimiento=ma');
  });

  it('elegir Para hoy lo escribe en la URL y elegir Todas lo quita', async () => {
    const user = userEvent.setup();
    await openPage(LIST);
    await user.click(await screen.findByRole('combobox', { name: 'Seguimiento' }));
    await user.click(await screen.findByRole('option', { name: 'Para hoy' }));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('?seguimiento=hoy'),
    );
    await user.click(screen.getByRole('combobox', { name: 'Seguimiento' }));
    await user.click(await screen.findByRole('option', { name: 'Todas' }));
    await waitFor(() =>
      expect(screen.getByTestId('location')).not.toHaveTextContent('seguimiento'),
    );
  });

  it('Limpiar filtros quita q, estado y seguimiento', async () => {
    const user = userEvent.setup();
    await openPage(LIST, '/admin/postulaciones?q=zzz&estado=todas&seguimiento=hoy');
    await user.click(await screen.findByRole('button', { name: 'Limpiar filtros' }));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/postulaciones$/),
    );
  });

  it('CSV por estado: con ?seguimiento=estancadas el export no lleva seguimiento', async () => {
    let url: string | undefined;
    const user = userEvent.setup();
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:fake'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    server.use(
      http.get(`${API}/admin/applications/export`, ({ request }) => {
        url = request.url;
        return new HttpResponse('csv', {
          headers: { 'Content-Disposition': 'attachment; filename="postulaciones.csv"' },
        });
      }),
    );
    await openPage(
      [makeApplication({ stale: true })],
      '/admin/postulaciones?seguimiento=estancadas',
    );
    await screen.findByText('Globex');
    await user.click(screen.getByRole('button', { name: /Exportar CSV/ }));
    await waitFor(() => expect(url).toBeDefined());
    expect(url).not.toMatch(/seguimiento/);
  });
});

describe('Seguimiento desde la fila', () => {
  async function openMenu(user: ReturnType<typeof userEvent.setup>, company: string) {
    await user.click(await screen.findByRole('button', { name: `Seguimiento de ${company}` }));
  }

  it('Pasar de estado: PATCH con solo { status } y aviso «Cobalto Ejemplo: Oferta»', async () => {
    const user = userEvent.setup();
    const { patches } = await openPage([
      makeApplication({ id: 'c1', company: 'Cobalto Ejemplo', status: 'INTERVIEWING' }),
    ]);
    await openMenu(user, 'Cobalto Ejemplo');
    await user.click(await screen.findByRole('menuitem', { name: 'Oferta' }));

    expect(await screen.findByText('Cobalto Ejemplo: Oferta')).toBeInTheDocument();
    expect(patches).toEqual([{ id: 'c1', body: { status: 'OFFER' } }]);
  });

  it('Posponer: PATCH con solo { nextActionAt } y aviso «Próxima acción: …»', async () => {
    const user = userEvent.setup();
    const { patches } = await openPage([makeApplication({ id: 'a1' })]);
    await openMenu(user, 'Globex');
    await user.click(await screen.findByRole('menuitem', { name: 'En 1 semana' }));

    const [y, m, d] = day(7).split('-');
    expect(await screen.findByText(`Próxima acción: ${d}/${m}/${y}`)).toBeInTheDocument();
    expect(patches).toEqual([{ id: 'a1', body: { nextActionAt: day(7) } }]);
  });

  it('En 3 días y Quitar próxima acción (solo si hay una)', async () => {
    const user = userEvent.setup();
    const { patches } = await openPage([makeApplication({ id: 'a1', nextActionAt: day(2) })]);
    await openMenu(user, 'Globex');
    await user.click(await screen.findByRole('menuitem', { name: 'Quitar próxima acción' }));
    expect(await screen.findByText('Próxima acción quitada')).toBeInTheDocument();
    expect(patches[0]).toEqual({ id: 'a1', body: { nextActionAt: null } });
  });

  it('sin próxima acción no ofrece Quitar', async () => {
    const user = userEvent.setup();
    await openPage([makeApplication()]);
    await openMenu(user, 'Globex');
    await screen.findByRole('menuitem', { name: 'En 3 días' });
    expect(screen.queryByRole('menuitem', { name: 'Quitar próxima acción' })).toBeNull();
  });

  it('Confirmar Aceptada: Cancelar no envía ningún PATCH; confirmar sí', async () => {
    const user = userEvent.setup();
    const { patches } = await openPage([makeApplication({ id: 'o1', status: 'OFFER' })]);
    await openMenu(user, 'Globex');
    await user.click(await screen.findByRole('menuitem', { name: 'Aceptada' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText('Es un estado final: después no se puede cambiar.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(patches).toHaveLength(0);

    await openMenu(user, 'Globex');
    await user.click(await screen.findByRole('menuitem', { name: 'Aceptada' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Marcar como Aceptada',
      }),
    );
    await waitFor(() => expect(patches).toEqual([{ id: 'o1', body: { status: 'ACCEPTED' } }]));
  });

  it('Cerradas y final: Rechazada ofrece solo Postulada, sin Próxima acción; Aceptada no tiene botón', async () => {
    const user = userEvent.setup();
    await openPage(
      [
        makeApplication({ id: 'r', company: 'Rechazo SA', status: 'REJECTED' }),
        makeApplication({ id: 'k', company: 'Final SA', status: 'ACCEPTED' }),
      ],
      '/admin/postulaciones?estado=todas',
    );
    await openMenu(user, 'Rechazo SA');
    const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
    expect(items).toEqual(['Postulada']);
    expect(screen.queryByText('Próxima acción')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Seguimiento de Final SA' })).toBeNull();
  });

  it('Otra pestaña cambió el estado: el 422 avisa y la lista se vuelve a pedir', async () => {
    const user = userEvent.setup();
    const { statuses } = await openPage(
      [makeApplication({ id: 'a1', status: 'INTERVIEWING' })],
      '/admin/postulaciones',
      () => HttpResponse.json({ message: 'no' }, { status: 422 }),
    );
    await openMenu(user, 'Globex');
    const before = statuses.length;
    await user.click(await screen.findByRole('menuitem', { name: 'Oferta' }));

    expect(
      await screen.findByText('Ese cambio de estado no está permitido. Elegí uno de la lista.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(statuses.length).toBeGreaterThan(before), WAIT);
  });

  it('La fila sale del filtro: el foco pasa a «Buscar postulaciones»', async () => {
    const user = userEvent.setup();
    const due = makeApplication({ id: 'a1', nextActionAt: day(-1) });
    let current = [due];
    server.use(
      http.get(`${API}/admin/applications`, () => HttpResponse.json(current)),
    );
    await openPage([due], '/admin/postulaciones?seguimiento=hoy');
    await screen.findByText('Globex');
    current = [makeApplication({ id: 'a1', nextActionAt: day(3) })];
    server.use(http.get(`${API}/admin/applications`, () => HttpResponse.json(current)));
    await openMenu(user, 'Globex');
    await user.click(await screen.findByRole('menuitem', { name: 'En 3 días' }));

    await waitFor(
      () => expect(screen.getByRole('searchbox', { name: 'Buscar postulaciones' })).toHaveFocus(),
      WAIT,
    );
    expect(within(screen.getByRole('search')).getByRole('status')).toHaveTextContent(
      'Mostrando 0 de 1 postulación',
    );
  });
});

describe('Próxima acción en el diálogo', () => {
  async function openEdit(
    user: ReturnType<typeof userEvent.setup>,
    application = makeApplication({ id: 'a1', status: 'APPLIED' }),
  ) {
    const { patches } = await openPage([application]);
    await user.click(await screen.findByRole('button', { name: 'Editar Globex' }));
    return { patches, dialog: await screen.findByRole('dialog', { name: 'Editar postulación' }) };
  }

  it('Atajo: «En 3 días» completa el campo y el cuerpo lleva la fecha', async () => {
    const user = userEvent.setup();
    const { patches, dialog } = await openEdit(user);
    await user.click(within(dialog).getByRole('button', { name: 'En 3 días' }));
    expect(within(dialog).getByLabelText('Próxima acción')).toHaveValue(day(3));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(patches).toHaveLength(1), WAIT);
    expect(patches[0]?.body).toMatchObject({ nextActionAt: day(3) });
  });

  it('Quitar vacía el campo y viaja null', async () => {
    const user = userEvent.setup();
    const { patches, dialog } = await openEdit(
      user,
      makeApplication({ id: 'a1', status: 'APPLIED', nextActionAt: day(2) }),
    );
    expect(within(dialog).getByLabelText('Próxima acción')).toHaveValue(day(2));
    await user.click(within(dialog).getByRole('button', { name: 'Quitar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(patches).toHaveLength(1), WAIT);
    expect(patches[0]?.body).toMatchObject({ nextActionAt: null });
  });

  it('Estado cerrado: el campo desaparece y el cuerpo lleva nextActionAt: null', async () => {
    const user = userEvent.setup();
    const { patches, dialog } = await openEdit(
      user,
      makeApplication({ id: 'a1', status: 'APPLIED', nextActionAt: day(2) }),
    );
    await user.selectOptions(within(dialog).getByLabelText('Estado'), 'WITHDRAWN');
    expect(within(dialog).queryByLabelText('Próxima acción')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(patches).toHaveLength(1), WAIT);
    expect(patches[0]?.body).toMatchObject({ status: 'WITHDRAWN', nextActionAt: null });
  });

  it('Demasiado lejos: mensaje literal y ninguna llamada a la API', async () => {
    const user = userEvent.setup();
    const { patches, dialog } = await openEdit(user);
    const field = within(dialog).getByLabelText('Próxima acción');
    await user.type(field, day(400));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(
      await within(dialog).findByText('Elegí una fecha dentro del próximo año'),
    ).toBeInTheDocument();
    expect(patches).toHaveLength(0);
  });
});
