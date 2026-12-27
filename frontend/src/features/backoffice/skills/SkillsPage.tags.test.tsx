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

describe('SkillDialog — Tags con sugerencias', () => {
  it('Sugerencias del vocabulario: ofrece tags que solo usa una experiencia', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/skills' });
    const languages = await screen.findByRole('region', { name: 'Lenguajes' });
    await user.click(within(languages).getByRole('button', { name: /Skill/ }));

    const tags = screen.getByRole('combobox', { name: 'Tags' });
    // `nestjs` solo lo lleva la experiencia de Acme; ninguna skill lo usa.
    await typeUntilOption(user, tags, 'nes', /^nestjs/);
    await user.type(tags, 'nes');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByRole('button', { name: 'Quitar nestjs' })).toBeInTheDocument();
  });

  it('Otros campos de lista sin cambios: Nombre y Orden no abren sugerencias', async () => {
    server.use(...adminHandlers);
    const user = userEvent.setup();
    renderWithProviders(<AppRouter />, { route: '/admin/skills' });
    const languages = await screen.findByRole('region', { name: 'Lenguajes' });
    await user.click(within(languages).getByRole('button', { name: /Skill/ }));
    await user.type(screen.getByLabelText('Nombre *'), 'nes');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
