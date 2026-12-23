import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './states';

describe('EmptyState', () => {
  it('con headingLevel={1} el título es un h1', () => {
    render(<EmptyState title="Esta pantalla no existe" headingLevel={1} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Esta pantalla no existe' }),
    ).toBeVisible();
  });

  it('sin la prop el título sigue siendo un párrafo', () => {
    render(<EmptyState title="Nada por acá" />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('Nada por acá').tagName).toBe('P');
  });
});
