import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { ADMIN_CATEGORIES } from '@/test/fixtures/admin';
import type { AdminSkillCategory } from '../shared/admin-types';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const openPage = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/skills' });
  await screen.findByRole('region', { name: 'Lenguajes' });
};

describe('SkillsPage', () => {
  it('lista las categorías con sus skills', async () => {
    server.use(...adminHandlers);
    await openPage();

    const languages = screen.getByRole('region', { name: 'Lenguajes' });
    expect(within(languages).getByText('TypeScript')).toBeInTheDocument();
    expect(within(languages).getByText('Java')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Metodologías' })).toBeInTheDocument();
    for (const category of ADMIN_CATEGORIES) {
      expect(screen.getByRole('region', { name: category.name.es })).toBeInTheDocument();
    }
  });

  it('crea una skill dentro de su categoría', async () => {
    let body: Record<string, unknown> | undefined;
    let categoryId: string | undefined;
    server.use(
      http.post(`${API}/admin/skill-categories/:categoryId/skills`, async ({ request, params }) => {
        categoryId = String(params.categoryId);
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { id: 'sk-nueva', categoryId: 'cat-1', name: 'Go', tags: ['go'], order: 2 },
          { status: 201 },
        );
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();
    const languages = screen.getByRole('region', { name: 'Lenguajes' });
    await user.click(within(languages).getByRole('button', { name: /Skill/ }));

    await user.type(screen.getByLabelText('Nombre *'), 'Go');
    await user.type(screen.getByLabelText('Tags'), 'go');
    await user.click(screen.getByRole('button', { name: 'Agregar Tags' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(body).toBeDefined());
    expect(categoryId).toBe('cat-1');
    expect(body).toMatchObject({ name: 'Go', tags: ['go'] });
    expect(await screen.findByText('Skill creada')).toBeInTheDocument();
  });

  it('editar una skill envía solo el PATCH de esa skill', async () => {
    let body: Record<string, unknown> | undefined;
    let id: string | undefined;
    server.use(
      http.patch(`${API}/admin/skills/:id`, async ({ request, params }) => {
        id = String(params.id);
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          id: 'sk-2',
          categoryId: 'cat-1',
          name: 'Java',
          tags: ['java', 'jvm'],
          order: 1,
        });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();
    await user.click(screen.getByRole('button', { name: 'Editar Java' }));

    await user.type(screen.getByLabelText('Tags'), 'jvm');
    await user.click(screen.getByRole('button', { name: 'Agregar Tags' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(body).toBeDefined());
    expect(id).toBe('sk-2');
    expect(body?.tags).toEqual(['java', 'jvm']);
  });

  it('borrar una categoría advierte que arrastra sus skills', async () => {
    const deleted: string[] = [];
    server.use(
      http.delete(`${API}/admin/skill-categories/:id`, ({ params }) => {
        deleted.push(String(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();

    await openPage();
    await user.click(screen.getByRole('button', { name: 'Borrar categoría Lenguajes' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('también sus 2 skills');

    await user.click(within(dialog).getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(deleted).toEqual(['cat-1']));
  });
});

// polish-views-updated-at-and-builder, P2: la cantidad de skills concuerda en número.
describe('SkillsPage — contador de skills', () => {
  it('una categoría con una sola skill usa el singular, también al borrar', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();

    await openPage();
    const metodologias = screen.getByRole('region', { name: 'Metodologías' });
    expect(within(metodologias).getByText('1 skill')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Lenguajes' })).getByText('2 skills'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Borrar categoría Metodologías' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('también su 1 skill.');
  });
});

describe('SkillsPage — aviso al descartar', () => {
  const PROMPT = 'Tenés cambios sin guardar';

  it('skill: la X con cambios avisa; Descartar cierra sin petición', async () => {
    let patched = false;
    server.use(
      http.patch(`${API}/admin/skills/:id`, () => {
        patched = true;
        return HttpResponse.json({});
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('button', { name: 'Editar Java' }));

    await user.type(screen.getByLabelText('Nombre *'), '21');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /close|cerrar/i }),
    );
    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Java21');

    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patched).toBe(false);
  });

  it('categoría: un alta sin tocar nada cierra directo y con texto avisa', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: /Nueva categoría/ }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Nueva categoría/ }));
    await user.type(screen.getByLabelText('Nombre (es)'), 'Cloud');
    await user.keyboard('{Escape}');
    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
  });
});

// fix-admin-quick-frictions (D4, D5): mover de categoría y validación en línea.
describe('SkillsPage — categoría y validación', () => {
  const PROMPT = 'Tenés cambios sin guardar';
  const NAME_REQUIRED = 'El nombre es obligatorio';

  /** Lista con estado: el PATCH con `categoryId` mueve la skill y la siguiente lectura la refleja. */
  function movableHandlers(patches: Record<string, unknown>[]) {
    let categories: AdminSkillCategory[] = structuredClone(ADMIN_CATEGORIES);
    return [
      http.get(`${API}/admin/skill-categories`, () => HttpResponse.json(categories)),
      http.patch(`${API}/admin/skills/:id`, async ({ request, params }) => {
        const body = (await request.json()) as Record<string, unknown>;
        patches.push(body);
        const target = body.categoryId as string | undefined;
        if (target) {
          const moved = categories.flatMap((c) => c.skills).find((s) => s.id === params.id);
          categories = categories.map((c) => ({
            ...c,
            skills: [
              ...c.skills.filter((s) => s.id !== params.id),
              ...(c.id === target && moved ? [{ ...moved, categoryId: target }] : []),
            ],
          }));
        }
        return HttpResponse.json({ id: String(params.id), categoryId: target ?? 'cat-1' });
      }),
      ...adminHandlers,
    ];
  }

  const chooseCategory = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.click(screen.getByRole('combobox', { name: 'Categoría' }));
    await user.click(await screen.findByRole('option', { name }));
  };

  it('mover una skill de categoría envía categoryId y la deja bajo la otra tarjeta', async () => {
    const patches: Record<string, unknown>[] = [];
    server.use(...movableHandlers(patches));
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    expect(screen.getByRole('combobox', { name: 'Categoría' })).toHaveTextContent('Lenguajes');
    await chooseCategory(user, 'Metodologías');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toMatchObject({ name: 'Java', categoryId: 'cat-2' });
    await waitFor(() =>
      expect(
        within(screen.getByRole('region', { name: 'Metodologías' })).getByText('Java'),
      ).toBeInTheDocument(),
    );
    expect(
      within(screen.getByRole('region', { name: 'Lenguajes' })).queryByText('Java'),
    ).not.toBeInTheDocument();
  });

  it('editar sin cambiar la categoría no envía categoryId', async () => {
    const patches: Record<string, unknown>[] = [];
    server.use(...movableHandlers(patches));
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    await user.type(screen.getByLabelText('Nombre *'), '21');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).not.toHaveProperty('categoryId');
    expect(patches[0]).toMatchObject({ name: 'Java21' });
  });

  it('el alta en otra categoría usa su ruta y no manda categoryId en el cuerpo', async () => {
    let categoryId = '';
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/admin/skill-categories/:categoryId/skills`, async ({ request, params }) => {
        categoryId = String(params.categoryId);
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 'sk-nueva' }, { status: 201 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await user.click(
      within(screen.getByRole('region', { name: 'Lenguajes' })).getByRole('button', {
        name: /Skill/,
      }),
    );
    await chooseCategory(user, 'Metodologías');
    await user.type(screen.getByLabelText('Nombre *'), 'Kanban');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(body).toBeDefined());
    expect(categoryId).toBe('cat-2');
    expect(body).not.toHaveProperty('categoryId');
  });

  it('cambiar la categoría cuenta como cambio al descartar', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    await chooseCategory(user, 'Metodologías');
    await user.keyboard('{Escape}');
    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
  });

  it('una categoría sin nombre no envía nada, muestra el mensaje y lleva el foco', async () => {
    let posted = false;
    server.use(
      http.post(`${API}/admin/skill-categories`, () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: /Nueva categoría/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('El nombre en español es obligatorio')).toBeVisible();
    const input = screen.getByRole('textbox', { name: 'Nombre (es)' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    await waitFor(() => expect(input).toHaveFocus());
    expect(posted).toBe(false);
  });

  it('una skill sin nombre marca el campo y lo liga a su mensaje', async () => {
    let patched = false;
    server.use(
      http.patch(`${API}/admin/skills/:id`, () => {
        patched = true;
        return HttpResponse.json({});
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    await user.clear(screen.getByLabelText('Nombre *'));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    const message = await screen.findByText(NAME_REQUIRED);
    expect(message).toHaveAttribute('role', 'alert');
    const input = screen.getByLabelText('Nombre *');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', message.id);
    await waitFor(() => expect(input).toHaveFocus());
    expect(patched).toBe(false);
  });

  it('un orden negativo muestra su mensaje y no guarda', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    const order = screen.getByLabelText('Orden');
    await user.clear(order);
    await user.type(order, '-1');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('El orden no puede ser negativo')).toBeVisible();
    expect(order).toHaveAttribute('aria-invalid', 'true');
  });

  it('corregir el error lo hace desaparecer y deja guardar', async () => {
    const patches: Record<string, unknown>[] = [];
    server.use(...movableHandlers(patches));
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    await user.clear(screen.getByLabelText('Nombre *'));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText(NAME_REQUIRED);

    await user.type(screen.getByLabelText('Nombre *'), 'Java 21');
    await waitFor(() => expect(screen.queryByText(NAME_REQUIRED)).not.toBeInTheDocument());
    expect(screen.getByLabelText('Nombre *')).not.toHaveAttribute('aria-invalid');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(patches).toHaveLength(1));
  });

  it('un espacio al borde del nombre no cuenta como cambio', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    await user.type(screen.getByLabelText('Nombre *'), ' ');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
  });

  it('un 404 del PATCH deja el diálogo abierto con lo escrito', async () => {
    server.use(
      http.patch(`${API}/admin/skills/:id`, () =>
        HttpResponse.json(
          { statusCode: 404, message: 'La categoría no existe', error: 'Not Found' },
          { status: 404 },
        ),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    await openPage();

    await user.click(screen.getByRole('button', { name: 'Editar Java' }));
    await chooseCategory(user, 'Metodologías');
    await user.type(screen.getByLabelText('Nombre *'), '21');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Java21');
    expect(screen.getByRole('combobox', { name: 'Categoría' })).toHaveTextContent('Metodologías');
  });

  it('sin categorías, el estado vacío ofrece Nueva categoría con el mismo diálogo', async () => {
    server.use(
      http.get(`${API}/admin/skill-categories`, () => HttpResponse.json([])),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/skills' });
    await screen.findByText('Todavía no hay categorías');

    const buttons = screen.getAllByRole('button', { name: /Nueva categoría/ });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]!);
    expect(await screen.findByRole('dialog', { name: 'Nueva categoría' })).toBeInTheDocument();
  });
});
