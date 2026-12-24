import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOBILE_FRAME_TITLE, PreviewFrame } from './PreviewFrame';

const frame = () => screen.getByTitle(MOBILE_FRAME_TITLE) as HTMLIFrameElement;

describe('PreviewFrame', () => {
  it('es un iframe sin src de 375 px, con título y el contenido dentro de su documento', async () => {
    render(
      <PreviewFrame locale="es">
        <h1>Ada Ejemplo</h1>
      </PreviewFrame>,
    );
    const iframe = frame();
    expect(iframe).not.toHaveAttribute('src');
    expect(iframe.style.width).toBe('375px');
    await waitFor(() =>
      expect(iframe.contentDocument?.body.querySelector('h1')?.textContent).toBe('Ada Ejemplo'),
    );
    // No cuelga del documento del panel.
    expect(document.body.querySelector('h1')).toBeNull();
  });

  it('el documento del marco lleva el idioma del preview y un título no vacío', async () => {
    const { rerender } = render(
      <PreviewFrame locale="en">
        <p>hola</p>
      </PreviewFrame>,
    );
    const doc = frame().contentDocument;
    await waitFor(() => expect(doc?.documentElement.lang).toBe('en'));
    expect(doc?.title).toBe('Vista previa en móvil');
    rerender(
      <PreviewFrame locale="es">
        <p>hola</p>
      </PreviewFrame>,
    );
    await waitFor(() => expect(doc?.documentElement.lang).toBe('es'));
  });

  it('copia las hojas de estilo del panel y las que se agregan después', async () => {
    const style = document.createElement('style');
    style.textContent = '.a { color: red }';
    document.head.appendChild(style);
    render(
      <PreviewFrame locale="es">
        <p>hola</p>
      </PreviewFrame>,
    );
    const head = frame().contentDocument?.head;
    await waitFor(() => expect(head?.textContent).toContain('.a { color: red }'));

    const late = document.createElement('style');
    late.textContent = '.b { color: blue }';
    document.head.appendChild(late);
    await waitFor(() => expect(head?.textContent).toContain('.b { color: blue }'));

    style.remove();
    late.remove();
    await waitFor(() => expect(head?.textContent).not.toContain('.b { color: blue }'));
    expect(head?.textContent).not.toContain('.a { color: red }');
  });

  it('no pide nada a la red', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(
      <PreviewFrame locale="es">
        <p>hola</p>
      </PreviewFrame>,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe('PreviewFrame — panel angosto', () => {
  type Callback = ResizeObserverCallback;
  let callbacks: Callback[] = [];
  const original = globalThis.ResizeObserver;

  beforeEach(() => {
    callbacks = [];
    class FakeResizeObserver {
      constructor(callback: Callback) {
        callbacks.push(callback);
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
  });
  afterEach(() => {
    globalThis.ResizeObserver = original;
  });

  it('con 343 px disponibles escala el marco a 343/375 sin cambiar su ancho de diseño', () => {
    render(
      <PreviewFrame locale="es">
        <p>hola</p>
      </PreviewFrame>,
    );
    // jsdom no calcula layout: se simula lo que mediría el contenedor.
    const wrapper = screen.getByTestId('preview-frame-box').parentElement as HTMLElement;
    Object.defineProperty(wrapper, 'offsetWidth', { value: 343, configurable: true });
    Object.defineProperty(wrapper, 'offsetHeight', { value: 500, configurable: true });
    act(() => callbacks.forEach((callback) => callback([], {} as ResizeObserver)));

    const iframe = frame();
    expect(iframe.style.width).toBe('375px');
    expect(iframe.style.transform).toBe(`scale(${343 / 375})`);
    expect(screen.getByTestId('preview-frame-box').style.width).toBe('343px');
  });
});
