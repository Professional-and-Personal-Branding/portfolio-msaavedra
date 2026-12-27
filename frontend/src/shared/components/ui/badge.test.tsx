import { render, screen } from '@testing-library/react';
import { Check } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Badge } from './badge';

describe('Badge — variante tint (D3 de relook-components)', () => {
  it('se identifica por data-variant y pinta mono sobre el tinte del acento', () => {
    render(
      <Badge variant="tint">
        <Check aria-hidden data-testid="icono" />
        En curso
      </Badge>,
    );

    const badge = screen.getByText('En curso');
    expect(badge).toHaveAttribute('data-variant', 'tint');
    expect(badge).toHaveClass('font-mono', 'tabular-nums', 'bg-brand-tint', 'text-brand-ink');
    // El ícono es decorativo: oculto a los lectores de pantalla, el texto lleva el significado.
    expect(screen.getByTestId('icono')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
  });
});
