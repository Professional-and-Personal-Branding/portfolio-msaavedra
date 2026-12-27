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

  it.each([
    ['sm', 'min-h-(--t-control-h-sm)'],
    ['xs', 'min-h-(--t-control-h-xs)'],
  ] as const)('Button %s usa la altura mínima compacta y no una fija', (size, minHeight) => {
    render(<Button size={size}>Chico</Button>);
    const button = screen.getByRole('button', { name: 'Chico' });
    expect(button).toHaveClass(minHeight);
    expect(button.className).not.toMatch(/(^|\s)(h|size)-\d+(\.\d+)?(\s|$)/);
  });

  it.each([
    ['icon-sm', 'min-h-(--t-control-h-sm)', 'min-w-(--t-control-h-sm)'],
    ['icon-xs', 'min-h-(--t-control-h-xs)', 'min-w-(--t-control-h-xs)'],
  ] as const)('Button %s fija alto y ancho mínimos por token', (size, minHeight, minWidth) => {
    render(<Button size={size} aria-label="Ícono" />);
    const button = screen.getByRole('button', { name: 'Ícono' });
    expect(button).toHaveClass(minHeight, minWidth);
    expect(button.className).not.toMatch(/(^|\s)(h|size)-\d+(\.\d+)?(\s|$)/);
  });

  it('Select sm usa la altura mínima compacta y no h-8', () => {
    render(
      <Select>
        <SelectTrigger size="sm" aria-label="Filtro">
          <SelectValue placeholder="Elegir" />
        </SelectTrigger>
      </Select>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Filtro' });
    expect(trigger.className).toContain('data-[size=sm]:min-h-(--t-control-h-sm)');
    expect(trigger.className).not.toContain('data-[size=sm]:h-8');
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
