import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { makeAdminExperience } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { typeUntilOption } from '@/test/tag-combobox';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const PROMPT = 'Tenés cambios sin guardar';

/** Abre «Editar Globex» (tags: java) y espera a que el vocabulario cargue. */
const openGlobex = async (user: ReturnType<typeof userEvent.setup>) => {
  renderWithProviders(<AppRouter />, { route: '/admin/experiencias' });
  await screen.findByRole('heading', { name: 'Experiencias' });
  await user.click(await screen.findByRole('button', { name: 'Editar Globex' }));
  const tags = screen.getByRole('combobox', { name: 'Tags' });
  await typeUntilOption(user, tags, 'nes', /^nestjs/);
  return tags;
};

describe('ExperienceForm — Tags con sugerencias', () => {
  it('Sugerencias del vocabulario: ofrece tags de otras experiencias y no cambia Tecnologías', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const tags = await openGlobex(user);

    await user.type(tags, 'nes');
    expect(screen.getByRole('option', { name: /^nestjs/ })).toBeInTheDocument();

    await user.click(screen.getByLabelText('Tecnologías'));
    await user.keyboard('Type');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('Primer Escape cierra la lista; el segundo abre el aviso de cambios sin guardar', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    const tags = await openGlobex(user);

    await user.type(tags, 'nes');
    await user.click(await screen.findByRole('option', { name: /^nestjs/ }));
    await user.keyboard('ne');
    expect(tags).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(tags).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(await screen.findByText(PROMPT)).toBeInTheDocument();
  });

  it('Guardar con la lista abierta: un solo PATCH sin el texto sin agregar', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    server.use(
      http.patch(`${API}/admin/experiences/:id`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(makeAdminExperience());
      }),
      ...adminHandlers,
    );
    const user = userEvent.setup();
    const tags = await openGlobex(user);

    await user.type(tags, 'nes');
    await user.click(await screen.findByRole('option', { name: /^nestjs/ }));
    await user.keyboard('ne');
    expect(tags).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Control>}s{/Control}');

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.tags).toEqual(['java', 'nestjs']);
  });
});
