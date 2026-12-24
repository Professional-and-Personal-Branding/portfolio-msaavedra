import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SaveShortcutProvider } from './save-shortcut';
import { useSaveShortcut } from './use-save-shortcut';

function Shortcut({
  onSave,
  enabled = true,
  active,
}: {
  onSave: () => void;
  enabled?: boolean;
  active?: boolean;
}) {
  useSaveShortcut({ enabled, onSave, active });
  return null;
}

/** Devuelve si el evento quedó cancelado (`fireEvent` devuelve `false` si alguien llamó `preventDefault`). */
function press(init: KeyboardEventInit, target: Element | Window = window): boolean {
  return !fireEvent.keyDown(target, { key: 's', cancelable: true, ...init });
}

describe('SaveShortcutProvider', () => {
  it('Ctrl+S y Cmd+S guardan una vez y cancelan el «Guardar como»', () => {
    const onSave = vi.fn();
    render(
      <SaveShortcutProvider>
        <Shortcut onSave={onSave} />
      </SaveShortcutProvider>,
    );
    expect(press({ ctrlKey: true })).toBe(true);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(press({ metaKey: true, key: 'S' })).toBe(true);
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('sin registros no intercepta la tecla', () => {
    render(<SaveShortcutProvider>{null}</SaveShortcutProvider>);
    expect(press({ ctrlKey: true })).toBe(false);
  });

  it('ignora la tecla repetida, con Shift, con Alt y sin Ctrl/Cmd', () => {
    const onSave = vi.fn();
    render(
      <SaveShortcutProvider>
        <Shortcut onSave={onSave} />
      </SaveShortcutProvider>,
    );
    press({ ctrlKey: true, repeat: true });
    press({ ctrlKey: true, shiftKey: true });
    press({ ctrlKey: true, altKey: true });
    press({});
    expect(onSave).not.toHaveBeenCalled();
  });

  it('una tecla repetida igual cancela el «Guardar como»', () => {
    render(
      <SaveShortcutProvider>
        <Shortcut onSave={vi.fn()} />
      </SaveShortcutProvider>,
    );
    expect(press({ ctrlKey: true, repeat: true })).toBe(true);
  });

  it('no guarda con una composición de texto en curso', () => {
    const onSave = vi.fn();
    render(
      <SaveShortcutProvider>
        <Shortcut onSave={onSave} />
      </SaveShortcutProvider>,
    );
    press({ ctrlKey: true, isComposing: true });
    expect(onSave).not.toHaveBeenCalled();
  });

  it('con enabled en falso cancela el evento pero no guarda', () => {
    const onSave = vi.fn();
    render(
      <SaveShortcutProvider>
        <Shortcut onSave={onSave} enabled={false} />
      </SaveShortcutProvider>,
    );
    expect(press({ ctrlKey: true })).toBe(true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('lo atiende solo el último registro montado y, al desmontarlo, vuelve el anterior', () => {
    const page = vi.fn();
    const dialog = vi.fn();
    const tree = (withDialog: boolean) => (
      <SaveShortcutProvider>
        <Shortcut onSave={page} />
        {withDialog && <Shortcut onSave={dialog} />}
      </SaveShortcutProvider>
    );
    const { rerender } = render(tree(true));
    press({ ctrlKey: true });
    expect(dialog).toHaveBeenCalledTimes(1);
    expect(page).not.toHaveBeenCalled();
    rerender(tree(false));
    press({ ctrlKey: true });
    expect(page).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveBeenCalledTimes(1);
  });

  it('un registro inactivo no está en la pila: abrirlo lo pone arriba y cerrarlo devuelve la pantalla', () => {
    const page = vi.fn();
    const dialog = vi.fn();
    const tree = (open: boolean) => (
      <SaveShortcutProvider>
        <Shortcut onSave={dialog} active={open} />
        <Shortcut onSave={page} />
      </SaveShortcutProvider>
    );
    const { rerender } = render(tree(false));
    press({ ctrlKey: true });
    expect(page).toHaveBeenCalledTimes(1);
    rerender(tree(true));
    press({ ctrlKey: true });
    expect(dialog).toHaveBeenCalledTimes(1);
    rerender(tree(false));
    press({ ctrlKey: true });
    expect(page).toHaveBeenCalledTimes(2);
    expect(dialog).toHaveBeenCalledTimes(1);
  });

  it('con el foco en una confirmación abierta no guarda, pero cancela el evento', () => {
    const onSave = vi.fn();
    const { getByRole } = render(
      <SaveShortcutProvider>
        <Shortcut onSave={onSave} />
        <div role="alertdialog" aria-label="Aviso">
          <button type="button">Seguir editando</button>
        </div>
      </SaveShortcutProvider>,
    );
    expect(press({ ctrlKey: true }, getByRole('button', { name: 'Seguir editando' }))).toBe(true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('lee el último onSave sin volver a registrarse', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <SaveShortcutProvider>
        <Shortcut onSave={first} />
      </SaveShortcutProvider>,
    );
    rerender(
      <SaveShortcutProvider>
        <Shortcut onSave={second} />
      </SaveShortcutProvider>,
    );
    press({ ctrlKey: true });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
