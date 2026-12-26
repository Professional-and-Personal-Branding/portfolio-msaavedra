import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './button';
import { Input } from './input';
import { Select, SelectTrigger, SelectValue } from './select';
import { Tabs, TabsList, TabsTrigger } from './tabs';

/**
 * Contrato de tamaños de los controles (D7 de `relook-typography-and-controls`). jsdom no calcula
 * layout: acá se fija qué clase de altura llevan; las medidas reales las toma `a11y:check`.
 */
const MIN_HEIGHT = 'min-h-(--t-control-h)';

describe('altura mínima de los controles por token', () => {
  it.each(['default', 'lg', 'icon'] as const)(
    'Button %s usa la altura mínima del token',
    (size) => {
      render(<Button size={size}>Acción</Button>);
      const button = screen.getByRole('button', { name: 'Acción' });
      expect(button).toHaveClass(MIN_HEIGHT);
      expect(button.className).not.toMatch(/(^|\s)(h|size)-(9|10)(\s|$)/);
    },
  );

  it('Button icon también fija el ancho mínimo', () => {
    render(<Button size="icon" aria-label="Menú" />);
    expect(screen.getByRole('button', { name: 'Menú' })).toHaveClass('min-w-(--t-control-h)');
  });

  it('los tamaños chicos no cambian (los resuelve el change 16)', () => {
    render(
      <>
        <Button size="sm">Chico</Button>
        <Button size="icon-sm" aria-label="Ícono chico" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Chico' })).toHaveClass('h-8');
    expect(screen.getByRole('button', { name: 'Ícono chico' })).toHaveClass('size-8');
  });

  it('Input usa la altura mínima del token y no h-9', () => {
    render(<Input aria-label="Nombre" />);
    const input = screen.getByRole('textbox', { name: 'Nombre' });
    expect(input).toHaveClass(MIN_HEIGHT);
    expect(input.className).not.toMatch(/(^|\s)h-9(\s|$)/);
  });

  it('Select default usa la altura mínima del token y no h-9', () => {
    render(
      <Select>
        <SelectTrigger aria-label="Idioma">
          <SelectValue placeholder="Elegir" />
        </SelectTrigger>
      </Select>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Idioma' });
    expect(trigger.className).toContain(`data-[size=default]:${MIN_HEIGHT}`);
    expect(trigger.className).not.toContain('data-[size=default]:h-9');
  });

  it('TabsList horizontal usa la altura mínima del token y no h-9', () => {
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Secciones">
          <TabsTrigger value="a">Uno</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    const list = screen.getByRole('tablist', { name: 'Secciones' });
    expect(list.className).toContain(`group-data-[orientation=horizontal]/tabs:${MIN_HEIGHT}`);
    expect(list.className).not.toContain('tabs:h-9');
  });
});
