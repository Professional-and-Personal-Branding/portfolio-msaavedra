import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { API, http, HttpResponse, server } from '@/test/msw';
import { DeleteDialog } from './DeleteImpact';
import { adminKeys } from './use-admin-api';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const INCLUYE = makeAdminCuratedProfile({
  id: 'cp-1',
  title: { es: 'Backend con ajustes manuales', en: 'Backend' },
  includeIds: ['proj-1'],
});

function Harness({ client, onConfirm }: { client: QueryClient; onConfirm?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <QueryClientProvider client={client}>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <DeleteDialog
        open={open}
        onOpenChange={setOpen}
        title="Borrar proyecto"
        description="Se borrará."
        impact={{ kind: 'project', ids: ['proj-1'] }}
        onConfirm={onConfirm ?? vi.fn()}
      />
    </QueryClientProvider>
  );
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const confirmButton = () =>
  within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar' });

describe('DeleteDialog con impacto', () => {
  it('Lista fresca al abrir: muestra la caché al instante y pide los perfiles una vez', async () => {
    let gets = 0;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => {
        gets += 1;
        return HttpResponse.json([INCLUYE]);
      }),
    );
    const client = newClient();
    client.setQueryData(adminKeys.curatedProfiles, [INCLUYE]);
    const user = userEvent.setup();
    render(<Harness client={client} />);
    expect(gets).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(
      '1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.',
    );
    expect(dialog).toHaveTextContent('Esas referencias quedan huérfanas');
    expect(confirmButton()).toBeEnabled();
    await waitFor(() => expect(gets).toBe(1));
  });

  it('Sin caché: «Buscando…» y Borrar deshabilitado hasta la respuesta', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(`${API}/admin/curated-profiles`, async () => {
        await gate;
        return HttpResponse.json([INCLUYE]);
      }),
    );
    const user = userEvent.setup();
    render(<Harness client={newClient()} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Buscando qué perfiles curados lo usan…');
    expect(confirmButton()).toBeDisabled();

    release();
    await waitFor(() => expect(dialog).toHaveTextContent('1 perfil curado incluye este proyecto'));
    expect(confirmButton()).toBeEnabled();
  });

  it('La lista falla: avisa, ofrece Reintentar y deja Borrar habilitado', async () => {
    let fail = true;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () =>
        fail
          ? HttpResponse.json({ message: 'boom' }, { status: 500 })
          : HttpResponse.json([INCLUYE]),
      ),
    );
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<Harness client={newClient()} onConfirm={onConfirm} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() =>
      expect(dialog).toHaveTextContent('No se pudo comprobar qué perfiles curados lo usan.'),
    );
    expect(confirmButton()).toBeEnabled();

    fail = false;
    await user.click(within(dialog).getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(dialog).toHaveTextContent('1 perfil curado incluye este proyecto'));

    await user.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('el bloque es una región aria-live="polite" dentro de la descripción', async () => {
    server.use(http.get(`${API}/admin/curated-profiles`, () => HttpResponse.json([])));
    const user = userEvent.setup();
    render(<Harness client={newClient()} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const dialog = await screen.findByRole('alertdialog');
    const description = document.getElementById(dialog.getAttribute('aria-describedby')!);
    expect(description?.querySelector('[aria-live="polite"]')).not.toBeNull();
    await waitFor(() =>
      expect(dialog).toHaveTextContent('Ningún perfil curado elige este proyecto a mano.'),
    );
  });

  it('cerrar el diálogo no deja consultas montadas ni pide otra vez la lista', async () => {
    let gets = 0;
    server.use(
      http.get(`${API}/admin/curated-profiles`, () => {
        gets += 1;
        return HttpResponse.json([INCLUYE]);
      }),
    );
    const client = newClient();
    const user = userEvent.setup();
    render(<Harness client={client} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await screen.findByRole('alertdialog');
    await waitFor(() => expect(gets).toBe(1));

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    const query = client.getQueryCache().find({ queryKey: adminKeys.curatedProfiles });
    // El observador sigue montado (la consulta está desactivada) pero no pide nada.
    expect(query?.observers.every((observer) => !observer.options.enabled)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(gets).toBe(1);
  });
});
