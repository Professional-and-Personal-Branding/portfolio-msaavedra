import { render, screen } from '@testing-library/react';
import { Circle } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { StatusBadge, type StatusTone } from './StatusBadge';

const CLASS_BY_TONE: Record<StatusTone, string> = {
  muted: 'text-text-muted',
  brand: 'text-brand-ink',
  'brand-2': 'text-brand-2-ink',
  success: 'text-success-ink',
  danger: 'text-danger-ink',
};

describe('StatusBadge', () => {
  it('muestra el texto y un ícono oculto para los lectores de pantalla', () => {
    render(<StatusBadge icon={Circle} tone="muted" label="Por postular" />);
    const badge = screen.getByText('Por postular');
    expect(badge).toBeVisible();
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it.each(Object.entries(CLASS_BY_TONE))('el tono %s usa %s', (tone, className) => {
    render(<StatusBadge icon={Circle} tone={tone as StatusTone} label="Estado" />);
    expect(screen.getByText('Estado')).toHaveClass(className);
  });
});
