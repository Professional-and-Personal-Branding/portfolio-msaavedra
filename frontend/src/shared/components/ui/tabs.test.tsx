import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

describe('Tabs — pestaña activa con subrayado por borde (D2 de relook-components)', () => {
  it.each(['default', 'line'] as const)(
    'variante %s: la activa lleva el borde inferior de 2 px',
    (variant) => {
      render(
        <Tabs defaultValue="a">
          <TabsList variant={variant}>
            <TabsTrigger value="a">Primera</TabsTrigger>
            <TabsTrigger value="b">Segunda</TabsTrigger>
          </TabsList>
          <TabsContent value="a">uno</TabsContent>
          <TabsContent value="b">dos</TabsContent>
        </Tabs>,
      );

      const activa = screen.getByRole('tab', { name: 'Primera' });
      const otra = screen.getByRole('tab', { name: 'Segunda' });
      expect(activa).toHaveAttribute('aria-selected', 'true');
      expect(otra).toHaveAttribute('aria-selected', 'false');
      // Borde (no fondo): `forced-colors` conserva los bordes. El color solo aplica con data-state=active.
      expect(activa.className).toContain('border-b-2');
      expect(activa.className).toContain('data-[state=active]:border-b-brand-ink');
      expect(activa).toHaveAttribute('data-state', 'active');
      expect(otra).toHaveAttribute('data-state', 'inactive');
      // Ya no hay un pseudo-elemento con fondo que dibuje el subrayado.
      expect(activa.className).not.toContain('after:');
    },
  );
});
