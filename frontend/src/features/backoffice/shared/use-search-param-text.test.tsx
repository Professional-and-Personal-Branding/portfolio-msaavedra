import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, RouterProvider, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useSearchParamText } from './use-search-param-text';

function Page() {
  const [value, setValue] = useSearchParamText('q');
  const location = useLocation();
  return (
    <div>
      <label>
        Buscar
        <input value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <output data-testid="search">{location.search}</output>
      <Link to="/otra">Ir a otra</Link>
      <Link to="/lista?q=back">Ir a back</Link>
    </div>
  );
}

function setup(initial: string[], index?: number) {
  const router = createMemoryRouter(
    [
      { path: '/lista', element: <Page /> },
      { path: '/otra', element: <Page /> },
      { path: '/inicio', element: <p>Inicio</p> },
    ],
    { initialEntries: initial, initialIndex: index },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('useSearchParamText', () => {
  it('Escribir rápido: el campo y ?q= quedan completos, con el espacio', async () => {
    const user = userEvent.setup();
    setup(['/lista']);
    const input = screen.getByLabelText('Buscar');
    await user.type(input, 'spring boot');
    expect(input).toHaveValue('spring boot');
    expect(screen.getByTestId('search')).toHaveTextContent('?q=spring+boot');
  });

  it('arranca con el valor de la URL', () => {
    setup(['/lista?q=back']);
    expect(screen.getByLabelText('Buscar')).toHaveValue('back');
  });

  it('Sin entradas nuevas en el historial', async () => {
    const user = userEvent.setup();
    const router = setup(['/inicio', '/lista'], 1);
    await user.type(screen.getByLabelText('Buscar'), 'cobalto');
    expect(router.state.historyAction).toBe('REPLACE');
    await router.navigate(-1);
    expect(router.state.location.pathname).toBe('/inicio');
  });

  it('Atrás cambia la búsqueda: navegar y volver sincroniza la copia', async () => {
    const user = userEvent.setup();
    const router = setup(['/lista?q=back']);
    await user.click(screen.getByRole('link', { name: 'Ir a otra' }));
    expect(router.state.location.pathname).toBe('/otra');
    await router.navigate(-1);
    await waitFor(() => expect(screen.getByLabelText('Buscar')).toHaveValue('back'));
  });

  it('un cambio de URL por fuera pisa la copia', async () => {
    const user = userEvent.setup();
    setup(['/lista']);
    await user.type(screen.getByLabelText('Buscar'), 'abc');
    await user.click(screen.getByRole('link', { name: 'Ir a back' }));
    expect(screen.getByLabelText('Buscar')).toHaveValue('back');
  });

  it('vacío borra q y deja los demás parámetros', async () => {
    const user = userEvent.setup();
    setup(['/lista?q=ab&editar=x1']);
    await user.clear(screen.getByLabelText('Buscar'));
    const params = new URLSearchParams(screen.getByTestId('search').textContent ?? '');
    expect(params.has('q')).toBe(false);
    expect(params.get('editar')).toBe('x1');
  });

  it('escribir conserva ?editar=', async () => {
    const user = userEvent.setup();
    setup(['/lista?editar=x1']);
    await user.type(screen.getByLabelText('Buscar'), 'z');
    const params = new URLSearchParams(screen.getByTestId('search').textContent ?? '');
    expect(params.get('q')).toBe('z');
    expect(params.get('editar')).toBe('x1');
  });
});
