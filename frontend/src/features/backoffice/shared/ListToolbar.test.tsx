import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { ListToolbar } from './ListToolbar';

const NOUN = { one: 'perfil', other: 'perfiles' };

function Location() {
  return <output data-testid="search">{useLocation().search}</output>;
}

function Controlled({
  initial = '',
  onChange = () => {},
  count,
}: {
  initial?: string;
  onChange?: (next: string) => void;
  count?: { shown: number; total: number };
}) {
  const [query, setQuery] = useState(initial);
  return (
    <TooltipProvider>
      <ListToolbar
        searchLabel="Buscar perfiles"
        query={query}
        onQueryChange={(next) => {
          setQuery(next);
          onChange(next);
        }}
        count={count ? { ...count, noun: NOUN } : undefined}
      />
    </TooltipProvider>
  );
}

describe('ListToolbar', () => {
  it('Escribir: informa cada valor y no toca la URL; expone el landmark de búsqueda', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <MemoryRouter initialEntries={['/admin/perfiles']}>
        <Controlled onChange={onChange} />
        <Location />
      </MemoryRouter>,
    );
    expect(screen.getByRole('search', { name: 'Buscar perfiles' })).toBeVisible();
    await user.type(screen.getByRole('searchbox', { name: 'Buscar perfiles' }), 'back');
    expect(onChange.mock.calls.map(([value]) => value)).toEqual(['b', 'ba', 'bac', 'back']);
    expect(screen.getByTestId('search')).toHaveTextContent('');
  });

  it('Limpiar: el botón aparece solo con texto, vacía y devuelve el foco al campo', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled initial="back" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(screen.queryByRole('button', { name: 'Limpiar búsqueda' })).toBeNull();
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('Escape con texto vacía el campo, conserva el foco y no cierra un Dialog que la contiene', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Elegir perfil</DialogTitle>
          <DialogDescription>Buscá un perfil.</DialogDescription>
          <Controlled initial="back" />
        </DialogContent>
      </Dialog>,
    );
    const input = screen.getByRole('searchbox');
    input.focus();
    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('Escape con el campo vacío no llama a onQueryChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    screen.getByRole('searchbox').focus();
    await user.keyboard('{Escape}');
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    [{ shown: 3, total: 14 }, 'Mostrando 3 de 14 perfiles'],
    [{ shown: 14, total: 14 }, '14 perfiles'],
    [{ shown: 1, total: 1 }, '1 perfil'],
  ])('Conteo %j → «%s»', (count, text) => {
    render(<Controlled count={count} />);
    expect(screen.getByRole('status')).toHaveTextContent(text);
  });
});
