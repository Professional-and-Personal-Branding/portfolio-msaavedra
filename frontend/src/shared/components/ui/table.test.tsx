import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table';

const fila = (
  <TableBody>
    <TableRow>
      <TableCell>dato</TableCell>
    </TableRow>
  </TableBody>
);

describe('Table', () => {
  it('sin regionLabel el contenedor queda como antes: sin role, aria-label ni tabindex', () => {
    const { container } = render(<Table>{fila}</Table>);

    const contenedor = container.querySelector('[data-slot="table-container"]');
    expect(contenedor).not.toBeNull();
    expect(contenedor).not.toHaveAttribute('role');
    expect(contenedor).not.toHaveAttribute('aria-label');
    expect(contenedor).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('con regionLabel el contenedor es una región con nombre y foco', () => {
    render(<Table regionLabel="Visitas por enlace">{fila}</Table>);

    const region = screen.getByRole('region', { name: 'Visitas por enlace' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveAttribute('data-slot', 'table-container');
  });

  it('sin props nuevas el marcado no suma caption, roles ni data-label', () => {
    const { container } = render(<Table>{fila}</Table>);

    expect(container.querySelector('caption')).toBeNull();
    expect(container.querySelector('table')).not.toHaveAttribute('role');
    expect(container.querySelector('td')).not.toHaveAttribute('role');
    expect(container.querySelector('[data-slot="table-container"]')).not.toHaveAttribute('style');
  });

  it('el nombre de la tabla es su caption (también oculto)', () => {
    render(
      <Table caption="Visitas por enlace" captionHidden>
        {fila}
      </Table>,
    );

    expect(screen.getByRole('table', { name: 'Visitas por enlace' })).toBeInTheDocument();
    expect(screen.getByText('Visitas por enlace')).toHaveClass('sr-only');
  });

  it('stickyHeader fija el encabezado y limita el alto del contenedor', () => {
    const { container, rerender } = render(<Table stickyHeader>{fila}</Table>);
    const contenedor = container.querySelector('[data-slot="table-container"]');
    expect(contenedor).toHaveStyle({ maxBlockSize: '24rem' });
    expect(container.querySelector('table')?.className).toContain('[&_thead]:sticky');

    rerender(<Table stickyHeader="12rem">{fila}</Table>);
    expect(container.querySelector('[data-slot="table-container"]')).toHaveStyle({
      maxBlockSize: '12rem',
    });
  });

  it('con stackBelow el encabezado fijo solo rige en la versión ancha', () => {
    const { container } = render(
      <Table stickyHeader stackBelow>
        {fila}
      </Table>,
    );

    const clases = container.querySelector('table')?.className ?? '';
    expect(clases).toContain('@min-[36rem]:[&_thead]:sticky');
    expect(clases).not.toMatch(/(^|\s)\[&_thead\]:sticky/);
  });

  it('stackBelow declara los roles de tabla y el rótulo de cada celda', () => {
    render(
      <Table caption="Visitas" captionHidden stackBelow>
        <TableHeader>
          <TableRow>
            <TableHead>Enlace</TableHead>
            <TableHead>Visitas</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell data-label="Enlace">Acme</TableCell>
            <TableCell data-label="Visitas">4</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    const tabla = screen.getByRole('table', { name: 'Visitas' });
    expect(tabla).toHaveAttribute('role', 'table');
    expect(screen.getAllByRole('rowgroup')).toHaveLength(2);
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Enlace',
      'Visitas',
    ]);
    const celdas = screen.getAllByRole('cell');
    expect(celdas.map((td) => td.getAttribute('data-label'))).toEqual(['Enlace', 'Visitas']);
    // El contenedor es el `@container` que decide cuándo apilar.
    expect(tabla.parentElement).toHaveClass('@container');
  });
});
