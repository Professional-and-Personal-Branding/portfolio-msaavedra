import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppRouter } from '@/app/router';
import { server } from '@/test/msw';
import { adminHandlers } from '@/test/msw-admin';
import { renderWithProviders } from '@/test/render';
import { typeUntilOption } from '@/test/tag-combobox';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const openProjectsPage = async () => {
  renderWithProviders(<AppRouter />, { route: '/admin/proyectos' });
  const projects = await screen.findByRole('region', { name: 'Proyectos destacados' });
  await within(projects).findByText('Portafolio Administrable');
  return projects;
};

describe('ProjectForm y RepositoryForm — Tags con sugerencias', () => {
  it('Sugerencias del vocabulario en un proyecto; Tecnologías no sugiere', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openProjectsPage();
    await user.click(screen.getByRole('button', { name: 'Editar Portafolio Administrable' }));

    const tags = screen.getByRole('combobox', { name: 'Tags' });
    await typeUntilOption(user, tags, 'lead', /^leadership/);

    await user.type(screen.getByLabelText('Tecnologías'), 'lead');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('Sugerencias del vocabulario en un repositorio', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    await openProjectsPage();
    const region = screen.getByRole('region', { name: /Repositorios/ });
    await user.click(within(region).getByRole('button', { name: 'Nuevo repositorio' }));

    const tags = screen.getByRole('combobox', { name: 'Tags' });
    await typeUntilOption(user, tags, 'lead', /^leadership/);
    expect(tags).toHaveValue('');
  });
});
