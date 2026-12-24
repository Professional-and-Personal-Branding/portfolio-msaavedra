/**
 * Visibilidad y orden desde la fila en Formación (change `add-inline-visibility-and-reorder`):
 * Switch «Visible en el portafolio», modo mover con teclado y mouse, guardado optimista del orden
 * y reenvío del `PUT` tras una sesión vencida.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import {
  ADMIN_CERTIFICATIONS,
  ADMIN_EDUCATION,
  makeAdminCertification,
} from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { expirableSession } from '@/test/reauth-helpers';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const THREE = [
  ...ADMIN_CERTIFICATIONS,
  makeAdminCertification({
    id: 'cert-3',
    name: { es: 'Liderazgo técnico', en: 'Tech leadership' },
    issuer: 'Org',
    order: 2,
  }),
];
type Certification = (typeof THREE)[number];

/** Certificaciones con estado: el `PUT` reordena lo que devuelve el siguiente `GET`. */
function statefulCertifications(initial: Certification[], respond?: () => Response | undefined) {
  let current = [...initial];
  const puts: string[][] = [];
  const handlers = [
    http.get(`${API}/admin/certifications`, () => HttpResponse.json(current)),
    http.put(`${API}/admin/certifications/order`, async ({ request }) => {
      const { ids } = (await request.json()) as { ids: string[] };
      puts.push(ids);
      const early = respond?.();
      if (early) return early;
      current = ids.map((id) => current.find((item) => item.id === id)!);
      return new HttpResponse(null, { status: 204 });
    }),
  ];
  return { handlers, puts };
}

const openPage = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/formacion' });
  await screen.findByRole('heading', { name: 'Formación', level: 1 });
  const education = screen.getByRole('region', { name: 'Educación' });
  const certifications = screen.getByRole('region', { name: 'Certificaciones' });
  await within(education).findAllByRole('listitem');
  await within(certifications).findAllByRole('listitem');
  return { education, certifications };
};

const statusText = () =>
  screen
    .getAllByRole('status')
    .map((node) => node.textContent)
    .join(' | ');
const titles = (region: HTMLElement, options: { hidden?: boolean } = {}) =>
  within(region)
    .getAllByRole('listitem', options)
    .map((item) => item.querySelector('p')?.textContent?.replace(/Oculto|Oculta/, '') ?? '');

describe('Formación — visibilidad desde la fila', () => {
  it('Ocultar: PATCH con solo { visible }, «Oculto» antes de la respuesta y Switch deshabilitado', async () => {
    const bodies: unknown[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.patch(`${API}/admin/certifications/:id`, async ({ request }) => {
        bodies.push(await request.json());
        await gate;
        return HttpResponse.json({ ...ADMIN_CERTIFICATIONS[0], visible: false });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const { certifications } = await openPage();

    const toggle = within(certifications).getByRole('switch', {
      name: 'Visible en el portafolio: Scrum Master',
    });
    expect(toggle).toBeChecked();
    await user.click(toggle);

    // Antes de la respuesta: la marca ya está y no se puede encadenar otro PATCH.
    const row = toggle.closest('li')!;
    await waitFor(() => expect(within(row).getByText('Oculto')).toBeInTheDocument());
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeDisabled();
    expect(bodies).toEqual([{ visible: false }]);
    release();
    await waitFor(() => expect(toggle).toBeEnabled());
  });

  it('Falla y vuelve atrás: avisa y restaura el Switch y la marca', async () => {
    server.use(
      http.patch(`${API}/admin/certifications/:id`, () => new HttpResponse(null, { status: 500 })),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const { certifications } = await openPage();

    const toggle = within(certifications).getByRole('switch', {
      name: 'Visible en el portafolio: Scrum Master',
    });
    await user.click(toggle);

    expect(
      await screen.findByText('No se pudo cambiar la visibilidad de Scrum Master'),
    ).toBeInTheDocument();
    await waitFor(() => expect(toggle).toBeChecked());
    expect(within(toggle.closest('li')!).queryByText('Oculto')).not.toBeInTheDocument();
  });

  it('un 400 (datos viejos inválidos) sugiere abrir el formulario', async () => {
    server.use(
      http.patch(`${API}/admin/education/:id`, () =>
        HttpResponse.json(
          { statusCode: 400, message: 'degree inválido', error: 'Bad Request' },
          { status: 400 },
        ),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const { education } = await openPage();

    await user.click(
      within(education).getByRole('switch', {
        name: `Visible en el portafolio: ${ADMIN_EDUCATION[0]!.degree.es}`,
      }),
    );

    expect(await screen.findByText('Abrí el formulario para revisar sus datos.')).toBeVisible();
  });
});

describe('Formación — modo mover', () => {
  it('Mover con el teclado: Flecha arriba lleva la certificación a la primera posición', async () => {
    const { handlers, puts } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    const mover = within(certifications).getByRole('button', { name: 'Mover Arquitecto Cloud' });
    await user.click(mover);
    expect(mover).toHaveAttribute('aria-pressed', 'true');
    expect(statusText()).toContain('Arquitecto Cloud: posición 2 de 3');

    await user.keyboard('{ArrowUp}');
    expect(statusText()).toContain('Arquitecto Cloud: posición 1 de 3');
    expect(mover).toHaveFocus();
    expect(titles(certifications)).toEqual([
      'Arquitecto Cloud',
      'Scrum Master',
      'Liderazgo técnico',
    ]);

    await user.keyboard('{Enter}');
    await waitFor(() => expect(puts).toEqual([['cert-2', 'cert-1', 'cert-3']]));
    expect(statusText()).toContain('Orden guardado');
    expect(mover).toHaveAttribute('aria-pressed', 'false');
    expect(titles(certifications)[0]).toBe('Arquitecto Cloud');
  });

  it('tiene una descripción oculta con las teclas', async () => {
    const { handlers } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const { certifications } = await openPage();

    expect(
      within(certifications).getByRole('button', { name: 'Mover Scrum Master' }),
    ).toHaveAccessibleDescription(
      'Con las flechas cambiás la posición; Enter guarda y Escape cancela',
    );
  });

  it('Cancelar con Escape: vuelve al orden de antes, lo anuncia y no envía nada', async () => {
    const { handlers, puts } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    await user.keyboard('{ArrowDown}');
    expect(titles(certifications)[1]).toBe('Scrum Master');
    await user.keyboard('{Escape}');

    expect(titles(certifications)).toEqual([
      'Scrum Master',
      'Arquitecto Cloud',
      'Liderazgo técnico',
    ]);
    expect(statusText()).toContain('Movimiento cancelado');
    expect(puts).toHaveLength(0);
  });

  it('Con el mouse: Mover, Bajar una posición y Listo envían un solo PUT', async () => {
    const { handlers, puts } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    await user.click(within(certifications).getByRole('button', { name: 'Bajar una posición' }));
    await user.click(within(certifications).getByRole('button', { name: 'Listo' }));

    await waitFor(() => expect(puts).toEqual([['cert-2', 'cert-1', 'cert-3']]));
    expect(puts).toHaveLength(1);
  });

  it('Cancelar con el botón no envía ninguna petición', async () => {
    const { handlers, puts } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    await user.click(within(certifications).getByRole('button', { name: 'Bajar una posición' }));
    await user.click(within(certifications).getByRole('button', { name: 'Cancelar' }));

    expect(titles(certifications)[0]).toBe('Scrum Master');
    expect(puts).toHaveLength(0);
  });

  it('Extremos: en la primera Subir una posición está deshabilitado y la flecha no la mueve', async () => {
    const { handlers } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    expect(
      within(certifications).getByRole('button', { name: 'Subir una posición' }),
    ).toBeDisabled();
    await user.keyboard('{ArrowUp}');
    expect(statusText()).toContain('Scrum Master: posición 1 de 3');
    expect(titles(certifications)[0]).toBe('Scrum Master');
  });

  it('Inicio y Fin llevan la fila a los extremos', async () => {
    const { handlers } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(
      within(certifications).getByRole('button', { name: 'Mover Arquitecto Cloud' }),
    );
    await user.keyboard('{End}');
    expect(statusText()).toContain('Arquitecto Cloud: posición 3 de 3');
    await user.keyboard('{Home}');
    expect(statusText()).toContain('Arquitecto Cloud: posición 1 de 3');
  });

  it('Sin cambios: subir y bajar y pulsar Enter no envía nada', async () => {
    const { handlers, puts } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(
      within(certifications).getByRole('button', { name: 'Mover Arquitecto Cloud' }),
    );
    await user.keyboard('{ArrowUp}{ArrowDown}{Enter}');

    expect(statusText()).toContain('Sin cambios');
    expect(puts).toHaveLength(0);
  });

  it('Tab hacia fuera de la fila cancela el movimiento', async () => {
    const { handlers, puts } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    const mover = within(certifications).getByRole('button', { name: 'Mover Scrum Master' });
    await user.click(mover);
    await user.keyboard('{ArrowDown}');
    // Subir (deshabilitado al principio no, ya bajó), Bajar, Listo, Cancelar y, después, Editar.
    for (let index = 0; index < 5; index += 1) await user.tab();

    expect(mover).toHaveAttribute('aria-pressed', 'false');
    expect(titles(certifications)[0]).toBe('Scrum Master');
    expect(puts).toHaveLength(0);
  });

  it('un clic fuera de la fila cancela el movimiento', async () => {
    const { handlers, puts } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    const mover = within(certifications).getByRole('button', { name: 'Mover Scrum Master' });
    await user.click(mover);
    await user.click(screen.getByRole('heading', { name: 'Formación', level: 1 }));

    expect(mover).toHaveAttribute('aria-pressed', 'false');
    expect(puts).toHaveLength(0);
  });

  it('Una sola fila a la vez: activar otra devuelve la primera a su lugar, también entre listas', async () => {
    const { handlers } = statefulCertifications(THREE);
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { education, certifications } = await openPage();

    const first = within(certifications).getByRole('button', { name: 'Mover Scrum Master' });
    await user.click(first);
    await user.keyboard('{ArrowDown}');
    const second = within(certifications).getByRole('button', { name: 'Mover Liderazgo técnico' });
    await user.click(second);

    expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(second).toHaveAttribute('aria-pressed', 'true');
    expect(titles(certifications)).toEqual([
      'Scrum Master',
      'Arquitecto Cloud',
      'Liderazgo técnico',
    ]);

    const other = within(education).getByRole('button', {
      name: `Mover ${ADMIN_EDUCATION[0]!.degree.es}`,
    });
    await user.click(other);
    expect(second).toHaveAttribute('aria-pressed', 'false');
    expect(other).toHaveAttribute('aria-pressed', 'true');
  });

  it('Lista de un ítem: la fila no muestra Mover', async () => {
    server.use(
      http.get(`${API}/admin/certifications`, () => HttpResponse.json([THREE[0]])),
      ...adminHandlers,
    );
    const { certifications } = await openPage();

    expect(
      within(certifications).queryByRole('button', { name: /^Mover / }),
    ).not.toBeInTheDocument();
  });
});

describe('Formación — guardado del orden', () => {
  it('Falla: restaura el orden anterior y avisa «No se pudo guardar el orden»', async () => {
    const { handlers, puts } = statefulCertifications(
      THREE,
      () => new HttpResponse(null, { status: 500 }),
    );
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    await user.keyboard('{ArrowDown}{Enter}');

    expect(await screen.findByText('No se pudo guardar el orden')).toBeInTheDocument();
    await waitFor(() =>
      expect(titles(certifications)).toEqual([
        'Scrum Master',
        'Arquitecto Cloud',
        'Liderazgo técnico',
      ]),
    );
    expect(puts).toHaveLength(1);
  });

  it('La lista cambió (422): vuelve al orden anterior, se vuelve a pedir y el aviso lo dice', async () => {
    const { handlers } = statefulCertifications(THREE, () =>
      HttpResponse.json(
        { statusCode: 422, message: 'orden', error: 'Unprocessable Entity' },
        { status: 422 },
      ),
    );
    server.use(...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    await user.keyboard('{ArrowDown}{Enter}');

    expect(
      await screen.findByText('No se pudo guardar el orden. La lista cambió: se volvió a cargar.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(titles(certifications)[0]).toBe('Scrum Master'));
  });

  it('mientras el PUT está pendiente ningún Mover de la pantalla se puede activar', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { handlers } = statefulCertifications(THREE);
    server.use(
      http.put(`${API}/admin/certifications/order`, async () => {
        await gate;
        return new HttpResponse(null, { status: 204 });
      }),
      ...handlers,
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const { education, certifications } = await openPage();

    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    await user.keyboard('{ArrowDown}{Enter}');

    await waitFor(() =>
      expect(
        within(certifications).getByRole('button', { name: 'Mover Liderazgo técnico' }),
      ).toBeDisabled(),
    );
    expect(
      within(education).getByRole('button', { name: `Mover ${ADMIN_EDUCATION[0]!.degree.es}` }),
    ).toBeDisabled();
    release();
    await waitFor(() =>
      expect(
        within(certifications).getByRole('button', { name: 'Mover Liderazgo técnico' }),
      ).toBeEnabled(),
    );
  });

  it('Sesión vencida: el PUT queda retenido y se reenvía una sola vez al volver a entrar', async () => {
    const session = expirableSession();
    const { handlers, puts } = statefulCertifications(THREE, () =>
      session.state.expired
        ? HttpResponse.json(
            { statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' },
            { status: 401 },
          )
        : undefined,
    );
    server.use(...session.handlers, ...handlers, ...adminHandlers);
    const user = userEvent.setup();
    const { certifications } = await openPage();

    session.state.expired = true;
    await user.click(within(certifications).getByRole('button', { name: 'Mover Scrum Master' }));
    await user.keyboard('{ArrowDown}{Enter}');

    const box = await screen.findByRole('alertdialog', { name: 'Tu sesión venció' });
    // Retenido: la lista ya muestra el orden nuevo y los Mover siguen deshabilitados.
    expect(titles(certifications, { hidden: true })[1]).toBe('Scrum Master');
    expect(
      within(certifications).getByRole('button', { name: 'Mover Liderazgo técnico', hidden: true }),
    ).toBeDisabled();

    await user.type(within(box).getByLabelText('Contraseña'), 'clave-de-prueba');
    await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(
        within(certifications).getByRole('button', { name: 'Mover Liderazgo técnico' }),
      ).toBeEnabled(),
    );
    expect(puts).toEqual([
      ['cert-2', 'cert-1', 'cert-3'],
      ['cert-2', 'cert-1', 'cert-3'],
    ]);
    expect(titles(certifications)[0]).toBe('Arquitecto Cloud');
  });
});
