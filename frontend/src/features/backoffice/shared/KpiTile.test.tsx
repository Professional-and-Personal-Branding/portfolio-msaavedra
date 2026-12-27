import { render, screen } from '@testing-library/react';
import { Eye } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { KpiTile } from './KpiTile';

describe('KpiTile', () => {
  it('muestra la cifra sólida y tabular, la etiqueta y la nota', () => {
    render(<KpiTile icon={Eye} label="Visitas en el rango" value={42} note="+5 % vs. anterior" />);
    const value = screen.getByText('42');
    expect(value).toHaveClass('text-text', 'tabular-nums');
    expect(value.className).not.toMatch(/gradient|transparent|clip/);
    expect(screen.getByText('Visitas en el rango')).toBeInTheDocument();
    expect(screen.getByText('+5 % vs. anterior')).toBeInTheDocument();
  });

  it('sin nota no renderiza el párrafo', () => {
    const { container } = render(<KpiTile icon={Eye} label="Perfiles vistos" value={3} />);
    expect(container.querySelectorAll('p')).toHaveLength(2);
  });
});
