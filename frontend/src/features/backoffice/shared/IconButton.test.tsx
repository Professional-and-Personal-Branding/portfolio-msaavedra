import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pencil, Trash2 } from 'lucide-react';
import { MemoryRouter, Link, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/components/ui/tooltip';
import { ConfirmDialog } from './ConfirmDialog';
import { IconButton } from './IconButton';

function withProvider(ui: React.ReactNode) {
  return <TooltipProvider delayDuration={0}>{ui}</TooltipProvider>;
}

describe('IconButton', () => {
  it('Foco con el teclado: muestra el tooltip con el label y conserva el nombre accesible', async () => {
    const user = userEvent.setup();
    render(
      withProvider(
        <IconButton label="Editar ejemplo-backend">
          <Pencil aria-hidden />
        </IconButton>,
      ),
    );
    await user.tab();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Editar ejemplo-backend');
    expect(screen.getByRole('button', { name: 'Editar ejemplo-backend' })).toBeVisible();
  });

  it('Puntero encima: el hover abre el tooltip y Escape lo cierra', async () => {
    const user = userEvent.setup();
    render(
      withProvider(
        <IconButton label="Borrar Cobalto">
          <Trash2 aria-hidden />
        </IconButton>,
      ),
    );
    await user.hover(screen.getByRole('button', { name: 'Borrar Cobalto' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Borrar Cobalto');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('Enlace con forma de botón: asChild con Link navega y conserva el nombre', async () => {
    const user = userEvent.setup();
    render(
      withProvider(
        <MemoryRouter initialEntries={['/lista']}>
          <Routes>
            <Route
              path="/lista"
              element={
                <IconButton asChild label="Editar ejemplo-backend">
                  <Link to="/destino">
                    <Pencil aria-hidden />
                  </Link>
                </IconButton>
              }
            />
            <Route path="/destino" element={<p>Pantalla de destino</p>} />
          </Routes>
        </MemoryRouter>,
      ),
    );
    await user.click(screen.getByRole('link', { name: 'Editar ejemplo-backend' }));
    expect(screen.getByText('Pantalla de destino')).toBeInTheDocument();
  });

  it('Disparador de una confirmación: Enter y clic abren el diálogo sin tooltip encima', async () => {
    const user = userEvent.setup();
    render(
      withProvider(
        <ConfirmDialog
          tone="destructive"
          trigger={
            <IconButton label="Borrar Cobalto">
              <Trash2 aria-hidden />
            </IconButton>
          }
          title="Borrar experiencia"
          description="Se borrará."
          onConfirm={vi.fn()}
        />,
      ),
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('alertdialog', { name: 'Borrar experiencia' })).toBeVisible();
    expect(screen.queryByRole('tooltip')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Borrar Cobalto' }));
    expect(await screen.findByRole('alertdialog')).toBeVisible();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
