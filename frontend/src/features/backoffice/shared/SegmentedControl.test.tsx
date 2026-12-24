import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS = [
  { value: 'uno', label: 'Uno' },
  { value: 'dos', label: 'Dos' },
  { value: 'tres', label: 'Tres' },
] as const;

function Harness({ onChange }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState<'uno' | 'dos' | 'tres'>('uno');
  return (
    <SegmentedControl
      legend="Modo"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe('SegmentedControl', () => {
  it('es un grupo con nombre y un radio por opción, con la elegida marcada', () => {
    render(<Harness />);
    const group = screen.getByRole('group', { name: 'Modo' });
    expect(group).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Uno' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dos' })).not.toBeChecked();
  });

  it('las flechas cambian la selección y avisan el valor', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    screen.getByRole('radio', { name: 'Uno' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('dos');
    expect(screen.getByRole('radio', { name: 'Dos' })).toBeChecked();
  });

  it('hacer clic en la etiqueta elige la opción', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByText('Tres'));
    expect(onChange).toHaveBeenLastCalledWith('tres');
  });

  it('el foco se ve con el anillo del tema', () => {
    render(<Harness />);
    const label = screen.getByText('Uno');
    expect(label.className).toContain('peer-focus-visible:ring-2');
    expect(label.className).toContain('peer-focus-visible:ring-ring');
  });
});
