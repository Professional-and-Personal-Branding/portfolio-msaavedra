import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Copy } from 'lucide-react';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/components/ui/tooltip';
import { RowDelete } from './RowDelete';
import { useRowFocusAfterRemoval } from './use-row-focus-after-removal';

const NAMES = ['Acme', 'Globex', 'Initech'];
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

/** Lista mínima: cada fila borra de verdad al confirmar, como las pantallas del panel. */
function Harness({
  initial = NAMES,
  deleting,
  onDelete,
  onDuplicate,
}: {
  initial?: string[];
  deleting?: string;
  onDelete?: (name: string) => void;
  onDuplicate?: () => void;
}) {
  const [names, setNames] = useState(initial);
  const emptyAction = useRef<HTMLButtonElement>(null);
  const focus = useRowFocusAfterRemoval(names, () => emptyAction.current);
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={0}>
        {names.length === 0 && <button ref={emptyAction}>Nueva experiencia</button>}
        <ul>
          {names.map((name) => (
            <li key={name}>
              <RowDelete
                rowId={name}
                name={name}
                focus={focus}
                title="Borrar experiencia"
                description={`Se borrará ${name}.`}
                deleting={deleting === name}
                items={
                  onDuplicate
                    ? [{ label: 'Duplicar', icon: Copy, onSelect: onDuplicate }]
                    : undefined
                }
                onConfirm={() => {
                  onDelete?.(name);
                  setNames((current) => current.filter((candidate) => candidate !== name));
                }}
              />
            </li>
          ))}
        </ul>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

const more = (name: string) => screen.getByRole('button', { name: `Más acciones de ${name}` });

describe('RowActionsMenu', () => {
  it('Abrir el menú con el teclado: foco en el primer ítem, flechas y Escape vuelve a «Más»', async () => {
    const user = userEvent.setup();
    render(<Harness onDuplicate={vi.fn()} />);

    more('Acme').focus();
    await user.keyboard('{Enter}');
    const menu = await screen.findByRole('menu');
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Duplicar', 'Borrar']);
    expect(items[0]).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(items[1]).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(more('Acme')).toHaveFocus();
  });

  it('Borrar va último y con el color de peligro de contraste AA', async () => {
    const user = userEvent.setup();
    render(<Harness onDuplicate={vi.fn()} />);
    await user.click(more('Acme'));
    const items = await screen.findAllByRole('menuitem');
    expect(items[items.length - 1]).toHaveTextContent('Borrar');
    expect(items[items.length - 1]).toHaveClass('text-danger-ink');
    expect(screen.getByRole('separator')).toBeInTheDocument();
  });

  it('Borrar desde el menú: abre la confirmación con el foco en Cancelar y el menú cerrado', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(more('Globex'));
    await user.click(await screen.findByRole('menuitem', { name: 'Borrar' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar experiencia' });
    expect(screen.queryByRole('menu')).toBeNull();
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus(),
    );
  });

  it('Cancelar vuelve a «Más» sin borrar', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<Harness onDelete={onDelete} />);
    await user.click(more('Globex'));
    await user.click(await screen.findByRole('menuitem', { name: 'Borrar' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(more('Globex')).toHaveFocus());
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('Borrado en curso: el ítem Borrar está deshabilitado', async () => {
    const user = userEvent.setup();
    render(<Harness deleting="Acme" />);
    await user.click(more('Acme'));
    const item = await screen.findByRole('menuitem', { name: 'Borrar' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
  });

  it('Una acción extra (Duplicar) corre después de cerrar el menú', async () => {
    const user = userEvent.setup();
    const onDuplicate = vi.fn();
    render(<Harness onDuplicate={onDuplicate} />);
    await user.click(more('Acme'));
    await user.click(await screen.findByRole('menuitem', { name: 'Duplicar' }));
    await waitFor(() => expect(onDuplicate).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('useRowFocusAfterRemoval', () => {
  const confirmFrom = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.click(more(name));
    await user.click(await screen.findByRole('menuitem', { name: 'Borrar' }));
    await user.click(await screen.findByRole('button', { name: 'Borrar' }));
  };

  it('Borrar una fila del medio: el foco pasa al «Más» de la siguiente', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await confirmFrom(user, 'Globex');
    await waitFor(() => expect(more('Initech')).toHaveFocus());
    expect(screen.queryByRole('button', { name: 'Más acciones de Globex' })).toBeNull();
  });

  it('Borrar la última fila: el foco pasa al «Más» de la anterior', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await confirmFrom(user, 'Initech');
    await waitFor(() => expect(more('Globex')).toHaveFocus());
  });

  it('Borrar la única fila: el foco pasa a la acción del estado vacío', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['Acme']} />);
    await confirmFrom(user, 'Acme');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Nueva experiencia' })).toHaveFocus(),
    );
  });
});
