import { render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { makeCuratedProfileList } from '@/test/fixtures/curated-profile';
import { groupProfilesByRoleType } from './group-profiles';
import { API, http, HttpResponse, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';
import { ProfileMenu, ProfileMenuList } from './ProfileMenu';

describe('groupProfilesByRoleType', () => {
  it('agrupa 14 perfiles por roleType conservando el orden; el perfil sin roleType va primero', () => {
    const groups = groupProfilesByRoleType(makeCuratedProfileList());
    expect(groups.map((g) => g.roleType)).toEqual([
      '',
      'Fullstack',
      'DevOps',
      'Arquitecto',
      'Liderazgo',
      'Tech Lead',
      'Generalista',
      'Backend',
    ]);
    expect(groups.reduce((n, g) => n + g.profiles.length, 0)).toBe(14);
    expect(groups[0]?.profiles.map((p) => p.slug)).toEqual(['all']);
  });
});

describe('ProfileMenuList', () => {
  it('desde un link con código de seguimiento conserva lang pero no lleva via ni src', () => {
    render(
      <MemoryRouter initialEntries={['/?via=k7m2q9xw4t&src=indeed&lang=en']}>
        <ProfileMenuList profiles={makeCuratedProfileList()} activeSlug="all" />
      </MemoryRouter>,
    );

    const links = within(screen.getByRole('navigation', { name: 'Profiles' })).getAllByRole('link');
    expect(links).toHaveLength(14);
    for (const link of links) {
      const href = link.getAttribute('href') ?? '';
      expect(href).toContain('lang=en');
      expect(href).not.toContain('via');
      expect(href).not.toContain('src');
    }
  });

  it('muestra los grupos, el techFocus y resalta el activo', () => {
    render(
      <MemoryRouter initialEntries={['/perfil-3?lang=en&theme=elegant&token=x']}>
        <ProfileMenuList profiles={makeCuratedProfileList()} activeSlug="perfil-3" />
      </MemoryRouter>,
    );

    // La URL lleva lang=en → la interfaz se traduce
    const nav = screen.getByRole('navigation', { name: 'Profiles' });
    expect(within(nav).getAllByRole('heading', { level: 3 })).toHaveLength(8);
    expect(within(nav).getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Full profile');
    expect(within(nav).getAllByRole('link')).toHaveLength(14);
    expect(within(nav).getByText('Tech 3')).toBeInTheDocument();

    const active = within(nav).getByRole('link', { current: 'page' });
    expect(active).toHaveTextContent('Perfil 3');
    // conserva lang/theme pero no el token
    expect(active).toHaveAttribute('href', '/perfil-3?lang=en&theme=elegant');
    expect(within(nav).getByRole('link', { name: /Perfil completo/ })).toHaveAttribute(
      'href',
      '/?lang=en&theme=elegant',
    );
  });
});

describe('ProfileMenuList — estado activo sin depender del color (D1 de relook-components)', () => {
  it('el perfil activo lleva aria-current, un check oculto y tinte con borde fuerte; los demás no', () => {
    render(
      <MemoryRouter initialEntries={['/perfil-3']}>
        <ProfileMenuList profiles={makeCuratedProfileList()} activeSlug="perfil-3" />
      </MemoryRouter>,
    );

    const nav = screen.getByRole('navigation', { name: 'Perfiles' });
    const active = within(nav).getByRole('link', { current: 'page' });
    expect(active.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(active).toHaveClass('bg-brand-tint', 'border-border-strong');
    expect(active.className).not.toContain('gradient');
    const others = within(nav)
      .getAllByRole('link')
      .filter((link) => link !== active);
    expect(others).toHaveLength(13);
    for (const link of others) expect(link.querySelector('svg')).toBeNull();
  });

  it('el código del menú no usa bg-brand-gradient', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/features/navigation/ProfileMenu.tsx'),
      'utf8',
    );
    expect(source).not.toContain('bg-brand-gradient');
  });
});

describe('ProfileMenu — panel móvil con cierre localizado (D7 de relook-components)', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it.each([
    ['/?lang=en', 'Close'],
    ['/', 'Cerrar'],
  ])('en %s el botón de cierre del panel se llama «%s»', async (route, name) => {
    server.use(
      http.get(`${API}/curated-profiles`, () => HttpResponse.json(makeCuratedProfileList())),
    );
    renderWithProviders(<ProfileMenu activeSlug="all" init={{ open: 'mobile', focus: false }} />, {
      route,
    });

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name })).toBeInTheDocument();
  });
});
