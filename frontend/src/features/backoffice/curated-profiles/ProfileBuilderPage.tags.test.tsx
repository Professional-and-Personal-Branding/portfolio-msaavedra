import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminCuratedProfile, makeAdminExperience } from '@/test/fixtures/admin';
import { makeCuratedProfile } from '@/test/fixtures/curated-profile';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import type { AdminSkillCategory } from '../shared/admin-types';
import { renderWithProviders } from '@/test/render';
import { typeUntilOption } from '@/test/tag-combobox';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// El preview lleva debounce y puede tardar más que el segundo por defecto de `findBy*`.
const WAIT = { timeout: 5000 };

const openSelection = async (user: ReturnType<typeof userEvent.setup>) => {
  renderWithProviders(<AppRouter />, { route: '/admin/perfiles/cp-1' });
  await screen.findByTestId('preview-counts', undefined, WAIT);
  await user.click(screen.getByRole('tab', { name: 'Selección' }));
  return screen.getByRole('combobox', { name: 'Tags de filtrado' });
};

describe('ProfileBuilderPage — Tags de filtrado con evidencia', () => {
  it('Filtro sin ítems: la última opción lo dice', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const field = await openSelection(user);

    await typeUntilOption(user, field, 'jav', /^java/);
    await user.type(field, 'kafka');
    expect(screen.getAllByRole('option').at(-1)).toHaveAccessibleName(
      'Agregar "kafka" — tag nuevo: ningún ítem lo usa',
    );
  });

  it('Solo en ítems ocultos: la opción y el chip lo muestran como texto', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const field = await openSelection(user);

    await typeUntilOption(user, field, 'legacy', 'legacy — solo en ítems ocultos');
    await user.type(field, 'legacy{Enter}');
    expect(document.body).toHaveTextContent('legacy — solo en ítems ocultos');
  });

  it('Tag de otro perfil sin ítems: la sugerencia se marca', async () => {
    server.use(
      http.get(`${API}/admin/curated-profiles`, () =>
        HttpResponse.json([
          makeAdminCuratedProfile(),
          makeAdminCuratedProfile({ id: 'cp-2', slug: 'otro', filterTags: ['huerfano'] }),
        ]),
      ),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const field = await openSelection(user);

    await typeUntilOption(user, field, 'huer', 'huerfano — ningún ítem lo usa');
  });

  it('Skills siempre cuentan: un tag en una experiencia oculta y una skill no se marca', async () => {
    const categories: AdminSkillCategory[] = [
      {
        id: 'cat-1',
        name: { es: 'Lenguajes', en: 'Languages' },
        order: 0,
        skills: [{ id: 'sk-1', categoryId: 'cat-1', name: 'Go', tags: ['fullstack'], order: 0 }],
      },
    ];
    server.use(
      http.get(`${API}/admin/experiences`, () =>
        HttpResponse.json([makeAdminExperience({ tags: ['fullstack'], visible: false })]),
      ),
      http.get(`${API}/admin/skill-categories`, () => HttpResponse.json(categories)),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const field = await openSelection(user);

    await typeUntilOption(user, field, 'fulls', 'fullstack');
  });

  it('Chip sin ítems antes de guardar y sin cambios en el preview', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    let saves = 0;
    server.use(
      http.patch(`${API}/admin/curated-profiles/:id`, () => {
        saves += 1;
        return HttpResponse.json(makeAdminCuratedProfile());
      }),
      http.post(`${API}/admin/curated-profiles/preview`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(makeCuratedProfile());
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const field = await openSelection(user);
    await waitFor(() => expect(bodies).toHaveLength(1), WAIT);

    await user.type(field, 'kafka{Enter}');

    expect(document.body).toHaveTextContent('kafka — ningún ítem lo usa');
    await waitFor(() => expect(bodies).toHaveLength(2), WAIT);
    expect(bodies[1]?.filterTags).toEqual(['nodejs', 'kafka']);
    expect(saves).toBe(0);
    // La fila de chips sigue y marca el tag nuevo como activo.
    expect(screen.getByText('Tags disponibles en los datos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'kafka', pressed: true })).toBeInTheDocument();
  });

  it('Tag activo sin degradado: aria-pressed, ícono de check, tinte y borde fuerte', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openSelection(user);

    const inactive = screen.getByRole('button', { name: 'java', pressed: false });
    expect(inactive.querySelector('svg')).toBeNull();

    await user.click(inactive);
    const active = screen.getByRole('button', { name: 'java', pressed: true });
    expect(active).toHaveAttribute('aria-pressed', 'true');
    expect(active.querySelector('svg')).not.toBeNull();
    expect(active).toHaveClass('bg-brand-tint', 'border-border-strong');
    expect(active.className).not.toContain('gradient');
  });
});
