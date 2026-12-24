import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StickyActionBar } from './StickyActionBar';

describe('StickyActionBar', () => {
  it('Sin cambios: Guardar deshabilitado y la región de estado vacía', () => {
    render(<StickyActionBar dirty={false} saving={false} saveLabel="Guardar portada" />);
    expect(screen.getByRole('button', { name: 'Guardar portada' })).toBeDisabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('Con cambios: anuncia «Cambios sin guardar» y habilita Guardar', () => {
    render(<StickyActionBar dirty saving={false} saveLabel="Guardar portada" />);
    expect(screen.getByRole('status')).toHaveTextContent('Cambios sin guardar');
    expect(screen.getByRole('button', { name: 'Guardar portada' })).toBeEnabled();
  });

  it('Guardando: el botón dice «Guardando…» y está deshabilitado', () => {
    render(<StickyActionBar dirty saving saveLabel="Guardar portada" />);
    expect(screen.getByRole('button', { name: 'Guardando…' })).toBeDisabled();
  });

  it('con onSave el botón llama a la función y no envía el formulario', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <StickyActionBar dirty saving={false} saveLabel="Guardar" onSave={onSave} />
      </form>,
    );
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sin onSave el botón envía el formulario que la contiene', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <StickyActionBar dirty saving={false} saveLabel="Guardar" />
      </form>,
    );
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('renderiza la acción secundaria y un texto de estado propio', () => {
    render(
      <StickyActionBar
        dirty
        saving={false}
        saveLabel="Guardar"
        statusText="Falta guardar"
        secondary={<button type="button">Volver</button>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Volver' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Falta guardar');
  });
});
