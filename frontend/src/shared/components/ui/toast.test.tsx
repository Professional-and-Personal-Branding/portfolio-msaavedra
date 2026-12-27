import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast, Toaster } from './toast';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
});
afterEach(() => {
  act(() => toast.dismiss());
  vi.useRealTimers();
});

describe('toast (D4 de enforce-strict-site-csp)', () => {
  it('Aviso de éxito anunciado: la región status existe vacía antes del aviso', () => {
    render(<Toaster />);
    const status = screen.getByRole('status', { name: 'Avisos' });
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByRole('alert', { name: 'Errores' })).toBeEmptyDOMElement();

    act(() => {
      toast.success('Perfil guardado');
    });
    expect(within(status).getByText('Perfil guardado')).toBeInTheDocument();
  });

  it('Error con descripción: va a la región alert con Cerrar aviso', () => {
    render(<Toaster />);
    act(() => {
      toast.error('No se pudo cambiar la visibilidad de X', {
        description: 'Abrí el formulario para revisar sus datos.',
      });
    });
    const alert = screen.getByRole('alert', { name: 'Errores' });
    expect(within(alert).getByText('No se pudo cambiar la visibilidad de X')).toBeInTheDocument();
    expect(
      within(alert).getByText('Abrí el formulario para revisar sus datos.'),
    ).toBeInTheDocument();
    expect(within(alert).getByRole('button', { name: 'Cerrar aviso' })).toBeInTheDocument();
  });

  it('el éxito se cierra a los 5 s y el error a los 10 s', () => {
    render(<Toaster />);
    act(() => {
      toast.success('Listo');
      toast.error('Falló');
    });
    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(screen.getByText('Listo')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Listo')).toBeNull();
    expect(screen.getByText('Falló')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText('Falló')).toBeNull();
  });

  it('Pausa con el foco: sigue visible mientras el foco está dentro y se cierra 5 s después de salir', () => {
    render(
      <>
        <button type="button">Fuera</button>
        <Toaster />
      </>,
    );
    act(() => {
      toast.success('Guardado');
    });
    const close = screen.getByRole('button', { name: 'Cerrar aviso' });
    act(() => close.focus());
    act(() => {
      vi.advanceTimersByTime(8000);
    });
    expect(screen.getByText('Guardado')).toBeInTheDocument();

    act(() => screen.getByRole('button', { name: 'Fuera' }).focus());
    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(screen.getByText('Guardado')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Guardado')).toBeNull();
  });

  it('el puntero encima también pausa el plazo', () => {
    render(<Toaster />);
    act(() => {
      toast.success('Guardado');
    });
    const item = screen.getByText('Guardado').closest('[data-toast]') as HTMLElement;
    fireEvent.pointerEnter(item);
    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(screen.getByText('Guardado')).toBeInTheDocument();
    fireEvent.pointerLeave(item);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText('Guardado')).toBeNull();
  });

  it('Cerrar aviso lo saca de inmediato', async () => {
    vi.useRealTimers();
    render(<Toaster />);
    act(() => {
      toast.success('Guardado');
    });
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByText('Guardado')).toBeNull();
  });

  it('Cerrar todos: no queda ninguno y las dos regiones siguen', () => {
    render(<Toaster />);
    act(() => {
      toast.success('Uno');
      toast.error('Dos');
    });
    act(() => toast.dismiss());
    expect(screen.queryByText('Uno')).toBeNull();
    expect(screen.queryByText('Dos')).toBeNull();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('Tope de avisos: con cuatro seguidos se ven los tres últimos', () => {
    render(<Toaster />);
    act(() => {
      ['A', 'B', 'C', 'D'].forEach((name) => toast.success(name));
    });
    expect(screen.queryByText('A')).toBeNull();
    for (const name of ['B', 'C', 'D']) expect(screen.getByText(name)).toBeInTheDocument();
  });

  it('Sin elementos de estilo: no agrega ningún <style> al documento', () => {
    const before = document.querySelectorAll('style').length;
    render(<Toaster aboveActionBar />);
    act(() => {
      toast.success('Guardado');
      toast.error('Falló');
    });
    expect(document.querySelectorAll('style')).toHaveLength(before);
    expect(document.querySelector('[data-toaster]')).toHaveAttribute('data-above-bar', 'true');
    expect(document.querySelector('[data-toaster] [style]')).toBeNull();
  });
});
