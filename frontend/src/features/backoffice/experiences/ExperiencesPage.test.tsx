import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ADMIN_EXPERIENCES, makeAdminExperience } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { expirableSession } from '@/test/reauth-helpers';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const openPage = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/experiencias' });
  await screen.findByRole('heading', { name: 'Experiencias' });
  return screen.findAllByRole('listitem');
};

describe('ExperiencesPage', () => {
  it('lista todas las experiencias e identifica las ocultas', async () => {
    server.use(...adminHandlers);

    const items = await openPage();

    expect(items).toHaveLength(ADMIN_EXPERIENCES.length);
    expect(screen.getByText('Acme Corp', { exact: false })).toBeInTheDocument();
    const hidden = items.find((item) => item.textContent?.includes('Initech'));
    expect(hidden).toHaveAttribute('data-visible', 'false');
    expect(within(hidden!).getByText('Oculta')).toBeInTheDocument();
    // fix-admin-contrast, D1: sin opacidad; borde punteado y fondo suave.
    expect(hidden!.className).not.toMatch(/(^|\s)opacity-/);
    expect(hidden).toHaveClass('surface-hidden');
    const visible = items.find((item) => item.textContent?.includes('Acme Corp'));
    expect(visible).toHaveClass('surface');
    expect(visible).not.toHaveClass('surface-hidden');
  });

  it('crea una experiencia enviando los textos bilingües', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/admin/experiences`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeAdminExperience({ id: 'exp-nueva' }), { status: 201 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();
    await user.click(screen.getByRole('button', { name: /Nueva experiencia/ }));

    // Pegar en vez de tipear: el test verifica el payload, no el tecleo, y cada tecla es un
    // render del formulario (con ~55 teclas superaba el testTimeout con la CPU saturada).
    const fill = async (label: string, text: string) => {
      await user.click(screen.getByLabelText(label));
      await user.paste(text);
    };
    await fill('Empresa *', 'Umbrella');
    await fill('Ubicación *', 'Remoto');
    await fill('Rol (es)', 'Arquitecto');
    await user.type(screen.getByLabelText('Inicio *'), '2024-01');
    await fill('Resumen (es)', 'Diseño de plataformas');
    await fill('Tags', 'java');
    await user.click(screen.getByRole('button', { name: 'Agregar Tags' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({
      company: 'Umbrella',
      location: 'Remoto',
      role: { es: 'Arquitecto' },
      startDate: '2024-01',
      summary: { es: 'Diseño de plataformas' },
      tags: ['java'],
    });
    expect(await screen.findByText('Experiencia creada')).toBeInTheDocument();
  });

  it('no llama a la API si faltan campos obligatorios', async () => {
    let called = false;
    server.use(
      http.post(`${API}/admin/experiences`, () => {
        called = true;
        return HttpResponse.json({}, { status: 201 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();
    await user.click(screen.getByRole('button', { name: /Nueva experiencia/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((a) => a.textContent)).toEqual(
      expect.arrayContaining([
        'La empresa es obligatoria',
        'El rol en español es obligatorio',
        'La ubicación es obligatoria',
      ]),
    );
    expect(called).toBe(false);
  });

  it('marcar "Actual" deshabilita la fecha de fin y la envía como null', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.patch(`${API}/admin/experiences/:id`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeAdminExperience());
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();
    await user.click(screen.getByRole('button', { name: 'Editar Globex' }));

    const endDate = screen.getByLabelText('Fin');
    expect(endDate).toBeEnabled();
    expect(endDate).toHaveValue('2022-02');

    await user.click(screen.getByLabelText('Actual'));
    expect(endDate).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ current: true, endDate: null });
  });

  describe('logros bilingües', () => {
    const capturePatch = () => {
      const state: { body?: Record<string, unknown> } = {};
      server.use(
        http.patch(`${API}/admin/experiences/:id`, async ({ request }) => {
          state.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(makeAdminExperience());
        }),
        ...adminHandlers,
      );
      return state;
    };

    it('escribe los logros en los dos idiomas y los envía en el cuerpo', async () => {
      const state = capturePatch();
      const user = userEvent.setup();

      await openPage();
      await user.click(screen.getByRole('button', { name: 'Editar Globex' }));

      await user.click(screen.getByLabelText('Logros (es)'));
      await user.paste('Migró el monolito');
      await user.click(screen.getByRole('button', { name: 'Agregar Logros (es)' }));
      await user.click(screen.getByLabelText('Logros (en)'));
      await user.paste('Migrated the monolith');
      await user.click(screen.getByRole('button', { name: 'Agregar Logros (en)' }));
      await user.click(screen.getByRole('button', { name: 'Guardar' }));

      await waitFor(() => expect(state.body).toBeDefined());
      expect(state.body?.highlights).toEqual({
        es: ['Redujo latencia', 'Migró el monolito'],
        en: ['Reduced latency', 'Migrated the monolith'],
      });
    });

    it('editar solo el español conserva highlights.en en el PATCH', async () => {
      const state = capturePatch();
      const user = userEvent.setup();

      await openPage();
      await user.click(screen.getByRole('button', { name: 'Editar Globex' }));
      expect(screen.getByLabelText('Logros (en) 1')).toHaveValue('Reduced latency');

      const first = screen.getByLabelText('Logros (es) 1');
      // `change` y no clear+paste: al vaciar la fila cambia su key y se pierde el foco.
      fireEvent.change(first, { target: { value: 'Redujo la latencia a la mitad' } });
      await user.click(screen.getByRole('button', { name: 'Guardar' }));

      await waitFor(() => expect(state.body).toBeDefined());
      expect(state.body?.highlights).toEqual({
        es: ['Redujo la latencia a la mitad'],
        en: ['Reduced latency'],
      });
    });

    it('una experiencia sin logros en inglés abre el campo vacío y editable', async () => {
      const state = capturePatch();
      server.use(
        http.get(`${API}/admin/experiences`, () =>
          HttpResponse.json([
            makeAdminExperience({ highlights: { es: ['Solo español'], en: [] } }),
          ]),
        ),
      );
      const user = userEvent.setup();

      await openPage();
      await user.click(screen.getByRole('button', { name: 'Editar Acme Corp' }));

      expect(screen.queryByLabelText('Logros (en) 1')).not.toBeInTheDocument();
      const field = screen.getByLabelText('Logros (en)');
      expect(field).toHaveValue('');
      expect(field).toBeEnabled();

      await user.click(field);
      await user.paste('English only now');
      await user.click(screen.getByRole('button', { name: 'Agregar Logros (en)' }));
      await user.click(screen.getByRole('button', { name: 'Guardar' }));
      await waitFor(() => expect(state.body).toBeDefined());
      expect(state.body?.highlights).toEqual({ es: ['Solo español'], en: ['English only now'] });
    });
  });

  it('borra solo tras confirmar', async () => {
    const deleted: string[] = [];
    server.use(
      http.delete(`${API}/admin/experiences/:id`, ({ params }) => {
        deleted.push(String(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();

    await user.click(screen.getByRole('button', { name: 'Borrar Acme Corp' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(deleted).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Borrar Acme Corp' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Backend Senior');
    await user.click(within(dialog).getByRole('button', { name: 'Borrar' }));

    await waitFor(() => expect(deleted).toEqual(['exp-1']));
  });

  it('un error del servidor se muestra y el formulario no se cierra', async () => {
    server.use(
      http.post(`${API}/admin/experiences`, () =>
        HttpResponse.json(
          { statusCode: 400, message: ['startDate must be YYYY-MM'], error: 'Bad Request' },
          { status: 400 },
        ),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();
    await user.click(screen.getByRole('button', { name: /Nueva experiencia/ }));
    await user.type(screen.getByLabelText('Empresa *'), 'Umbrella');
    await user.type(screen.getByLabelText('Ubicación *'), 'Remoto');
    await user.type(screen.getByLabelText('Rol (es)'), 'Arquitecto');
    await user.type(screen.getByLabelText('Inicio *'), '2024-01');
    await user.type(screen.getByLabelText('Resumen (es)'), 'Resumen');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('startDate must be YYYY-MM')).toBeInTheDocument();
    expect(screen.getByLabelText('Empresa *')).toHaveValue('Umbrella');
  });
});

describe('ExperiencesPage — aviso al descartar', () => {
  const PROMPT = 'Tenés cambios sin guardar';

  it('Escape con cambios abre el aviso y conserva lo editado; Seguir editando lo cierra', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('button', { name: 'Editar Globex' }));

    await user.type(screen.getByLabelText('Empresa *'), ' SA');
    await user.keyboard('{Escape}');

    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
    expect(screen.getByLabelText('Empresa *')).toHaveValue('Globex SA');
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Empresa *')).toHaveValue('Globex SA');
  });

  it('Descartar cierra sin guardar y al reabrir muestra lo guardado', async () => {
    let patched = false;
    server.use(
      http.patch(`${API}/admin/experiences/:id`, () => {
        patched = true;
        return HttpResponse.json(makeAdminExperience());
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('button', { name: 'Editar Globex' }));
    await user.type(screen.getByLabelText('Empresa *'), ' SA');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patched).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Editar Globex' }));
    expect(screen.getByLabelText('Empresa *')).toHaveValue('Globex');
  });

  it('un alta con cambios también avisa; sin tocar nada cierra directo', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: /Nueva experiencia/ }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Nueva experiencia/ }));
    await user.type(screen.getByLabelText('Empresa *'), 'Umbrella');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
  });

  it('un espacio al borde no ensucia', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('button', { name: 'Editar Globex' }));

    await user.type(screen.getByLabelText('Empresa *'), ' ');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
  });
});

// add-admin-ui-kit (D4): la confirmación de borrado se distingue de una neutral.
describe('ExperiencesPage — confirmación destructiva', () => {
  it('Borrar una experiencia: ícono de advertencia, botón destructivo y foco en Cancelar', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Borrar Acme Corp' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar experiencia' });
    expect(dialog.querySelector('h2 svg')).toHaveAttribute('aria-hidden', 'true');
    expect(within(dialog).getByRole('button', { name: 'Borrar' })).toHaveAttribute(
      'data-variant',
      'destructive',
    );
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });
});

function Probe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

const SEIS = [
  makeAdminExperience({ id: 'e1', company: 'Cobalto Ejemplo', technologies: ['Kotlin'], tags: [] }),
  makeAdminExperience({ id: 'e2', company: 'Brújula Demo', technologies: ['Spring'], tags: [] }),
  makeAdminExperience({ id: 'e3', company: 'Atlas Demo', technologies: ['Spring'], tags: [] }),
  makeAdminExperience({ id: 'e4', company: 'Nimbus Ejemplo', technologies: ['Go'], tags: [] }),
  makeAdminExperience({ id: 'e5', company: 'Delta Ejemplo', technologies: ['Rust'], tags: [] }),
  makeAdminExperience({
    id: 'e6',
    company: 'Terracota Demo',
    technologies: ['C'],
    tags: [],
    visible: false,
  }),
];

async function openFiltered(route: string, data = SEIS) {
  server.use(
    http.get(`${API}/admin/experiences`, () => HttpResponse.json(data)),
    ...adminHandlers,
  );
  renderWithProviders(
    <>
      <AppRouter />
      <Probe />
    </>,
    { route },
  );
  await screen.findByRole('heading', { name: 'Experiencias' });
}

// Las filas de la lista; los toasts de Sonner de otros tests también son `li`.
const rows = () => [...document.querySelectorAll('li[data-visible]:not([data-sonner-toast])')];
const companies = () =>
  rows().map((item) => item.querySelector('p:nth-of-type(2)')?.textContent?.split(' · ')[0]);
const status = () => within(screen.getByRole('search')).getByRole('status');

describe('ExperiencesPage — búsqueda y filtro', () => {
  it('Sin tildes ni mayúsculas y conteo: «cobalto» deja 1 de 6', async () => {
    const user = userEvent.setup();
    await openFiltered('/admin/experiencias');
    await screen.findByRole('search', { name: 'Buscar experiencias' });
    await user.type(screen.getByRole('searchbox', { name: 'Buscar experiencias' }), 'COBALTO');
    expect(companies()).toEqual(['Cobalto Ejemplo']);
    expect(status()).toHaveTextContent('Mostrando 1 de 6 experiencias');
    await user.clear(screen.getByRole('searchbox', { name: 'Buscar experiencias' }));
    await user.type(screen.getByRole('searchbox', { name: 'Buscar experiencias' }), 'brujula');
    expect(companies()).toEqual(['Brújula Demo']);
  });

  it('Buscar por tecnología: dos experiencias en el mismo orden relativo', async () => {
    await openFiltered('/admin/experiencias?q=spring');
    await screen.findByRole('search', { name: 'Buscar experiencias' });
    expect(companies()).toEqual(['Brújula Demo', 'Atlas Demo']);
  });

  it('Solo las ocultas: ?estado=ocultas lista solo la oculta, marcada', async () => {
    const user = userEvent.setup();
    await openFiltered('/admin/experiencias');
    await screen.findByRole('search', { name: 'Buscar experiencias' });
    await user.click(screen.getByRole('combobox', { name: 'Mostrar' }));
    await user.click(await screen.findByRole('option', { name: 'Ocultas' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/experiencias?estado=ocultas');
    expect(companies()).toEqual(['Terracota Demo']);
    expect(screen.getByText('Oculta')).toBeInTheDocument();
  });

  it('Editar fuera del filtro: abre el diálogo y deja estado en la URL', async () => {
    await openFiltered('/admin/experiencias?estado=ocultas&editar=e1');
    expect(await screen.findByRole('dialog', { name: 'Editar Cobalto Ejemplo' })).toBeVisible();
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        /^\/admin\/experiencias\?estado=ocultas$/,
      ),
    );
  });

  it('Valor desconocido: ?estado=borradas lista todas y no reescribe la URL', async () => {
    await openFiltered('/admin/experiencias?estado=borradas');
    await screen.findByRole('search', { name: 'Buscar experiencias' });
    expect(rows()).toHaveLength(6);
    expect(screen.getByRole('combobox', { name: 'Mostrar' })).toHaveTextContent('Todas');
    expect(screen.getByTestId('location')).toHaveTextContent('?estado=borradas');
  });

  it('Ningún resultado y Limpiar filtros conserva otros parámetros', async () => {
    const user = userEvent.setup();
    await openFiltered('/admin/experiencias?q=zzzz&estado=ocultas&otro=1');
    expect(await screen.findByText('Ningún resultado')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/experiencias\?otro=1$/);
    expect(rows()).toHaveLength(6);
  });

  it('Lista vacía de datos: sin barra de búsqueda', async () => {
    await openFiltered('/admin/experiencias', []);
    expect(await screen.findByText('Todavía no hay experiencias')).toBeInTheDocument();
    expect(screen.queryByRole('search')).toBeNull();
  });
});

// add-builder-action-bar-and-preview-modes (D4): Ctrl/Cmd+S en el diálogo, con la misma validación que Guardar.
describe('ExperiencesPage — Ctrl/Cmd+S', () => {
  it('Nueva experiencia: un solo POST y el diálogo se cierra como con Guardar', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(`${API}/admin/experiences`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(makeAdminExperience({ id: 'exp-nueva' }), { status: 201 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('button', { name: /Nueva experiencia/ }));
    const fill = async (label: string, text: string) => {
      await user.click(screen.getByLabelText(label));
      await user.paste(text);
    };
    await fill('Empresa *', 'Umbrella');
    await fill('Ubicación *', 'Remoto');
    await fill('Rol (es)', 'Arquitecto');
    await user.type(screen.getByLabelText('Inicio *'), '2024-01');
    await fill('Resumen (es)', 'Diseño de plataformas');
    await user.keyboard('{Control>}s{/Control}');

    await waitFor(() => expect(bodies).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodies).toHaveLength(1);
  });

  it('Editar sin tocar nada: ninguna petición y el diálogo sigue abierto', async () => {
    let patched = false;
    server.use(
      http.patch(`${API}/admin/experiences/:id`, () => {
        patched = true;
        return HttpResponse.json(makeAdminExperience());
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('button', { name: 'Editar Globex' }));
    await user.click(screen.getByLabelText('Empresa *'));
    await user.keyboard('{Control>}s{/Control}');

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(patched).toBe(false);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

// add-admin-session-reauth (D6): un DELETE con la sesión vencida no se reintenta.
describe('ExperiencesPage — sesión vencida', () => {
  it('un DELETE no se reintenta: un solo DELETE, la experiencia sigue y se informa', async () => {
    const session = expirableSession();
    const deleted: string[] = [];
    server.use(
      http.delete(`${API}/admin/experiences/:id`, ({ params }) => {
        deleted.push(String(params.id));
        return session.guard(() => new HttpResponse(null, { status: 204 }))();
      }),
      ...session.handlers,
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    session.state.expired = true;
    await user.click(screen.getByRole('button', { name: 'Borrar Acme Corp' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Borrar' }));

    const box = await screen.findByRole('alertdialog', { name: 'Tu sesión venció' });
    await user.type(within(box).getByLabelText('Contraseña'), 'clave-de-prueba');
    await user.click(within(box).getByRole('button', { name: 'Volver a entrar' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(await screen.findByText('1 acción no se completó: volvé a hacerla')).toBeInTheDocument();
    expect(deleted).toEqual(['exp-1']);
    expect(screen.getByRole('button', { name: 'Borrar Acme Corp' })).toBeInTheDocument();
  });
});
