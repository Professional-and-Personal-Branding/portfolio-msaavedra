import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';

function open(tone: 'destructive' | 'neutral', onConfirm = vi.fn()) {
  render(
    tone === 'destructive' ? (
      <ConfirmDialog
        tone="destructive"
        trigger={<button type="button">Abrir</button>}
        title="Borrar experiencia"
        description="Se borrará."
        onConfirm={onConfirm}
      />
    ) : (
      <ConfirmDialog
        tone="neutral"
        trigger={<button type="button">Abrir</button>}
        title="Duplicar perfil curado"
        description="Se crea una copia."
        confirmLabel="Duplicar"
        onConfirm={onConfirm}
      />
    ),
  );
  return onConfirm;
}

describe('ConfirmDialog', () => {
  it('destructivo: ícono de advertencia en el título y botón con la variante destructiva', async () => {
    const user = userEvent.setup();
    open('destructive');
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar experiencia' });
    expect(dialog.querySelector('h2 svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Borrar' })).toHaveAttribute(
      'data-variant',
      'destructive',
    );
  });

  it('neutral: sin ícono y botón con la variante por defecto', async () => {
    const user = userEvent.setup();
    open('neutral');
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Duplicar perfil curado' });
    expect(dialog.querySelector('h2 svg')).toBeNull();
    expect(screen.getByRole('button', { name: 'Duplicar' })).toHaveAttribute(
      'data-variant',
      'default',
    );
  });

  it.each(['destructive', 'neutral'] as const)(
    '%s: el foco inicial queda en Cancelar, Enter no confirma y Escape cancela',
    async (tone) => {
      const user = userEvent.setup();
      const onConfirm = open(tone);
      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      await screen.findByRole('alertdialog');
      expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();

      await user.keyboard('{Enter}');
      expect(onConfirm).not.toHaveBeenCalled();
      expect(screen.queryByRole('alertdialog')).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      await screen.findByRole('alertdialog');
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(onConfirm).not.toHaveBeenCalled();
    },
  );

  it('confirmar llama a onConfirm', async () => {
    const user = userEvent.setup();
    const onConfirm = open('destructive');
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.click(await screen.findByRole('button', { name: 'Borrar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('un neutral sin confirmLabel no compila', () => {
    // @ts-expect-error `tone="neutral"` exige `confirmLabel`: no hereda un «Borrar».
    const element = <ConfirmDialog tone="neutral" title="t" description="d" onConfirm={vi.fn()} />;
    expect(element).toBeTruthy();
  });

  // add-safe-delete-with-impact (D4): detalle, acción secundaria y confirmar deshabilitado.
  describe('opciones de detalle', () => {
    function withExtras(extras: {
      onSecondary?: () => void;
      confirmDisabled?: boolean;
      onConfirm?: () => void;
    }) {
      render(
        <ConfirmDialog
          tone="destructive"
          trigger={<button type="button">Abrir</button>}
          title="Borrar proyecto"
          description="Se borrará."
          details={<p>Un perfil lo incluye a mano.</p>}
          secondaryAction={
            extras.onSecondary
              ? { label: 'Ocultar en su lugar', onSelect: extras.onSecondary }
              : undefined
          }
          confirmDisabled={extras.confirmDisabled}
          onConfirm={extras.onConfirm ?? vi.fn()}
        />,
      );
    }

    it('Detalle leído al abrir: queda dentro de aria-describedby y el foco está en Cancelar', async () => {
      const user = userEvent.setup();
      withExtras({});
      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      const dialog = await screen.findByRole('alertdialog');
      const described = dialog.getAttribute('aria-describedby');
      expect(described).toBeTruthy();
      const description = document.getElementById(described!);
      expect(description).toHaveTextContent('Se borrará.');
      expect(description).toHaveTextContent('Un perfil lo incluye a mano.');
      expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    });

    it('Acción secundaria: cierra el diálogo, corre su acción y no confirma', async () => {
      const user = userEvent.setup();
      const onSecondary = vi.fn();
      const onConfirm = vi.fn();
      withExtras({ onSecondary, onConfirm });
      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      await user.click(await screen.findByRole('button', { name: 'Ocultar en su lugar' }));
      expect(onSecondary).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('El pie queda Cancelar, la acción secundaria y confirmar', async () => {
      const user = userEvent.setup();
      withExtras({ onSecondary: vi.fn() });
      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      const dialog = await screen.findByRole('alertdialog');
      const labels = [...dialog.querySelectorAll('[data-slot="alert-dialog-footer"] button')].map(
        (button) => button.textContent,
      );
      expect(labels).toEqual(['Cancelar', 'Ocultar en su lugar', 'Borrar']);
    });

    it('Confirmar deshabilitado: ni el clic ni Enter confirman y Cancelar sigue disponible', async () => {
      const user = userEvent.setup();
      const onConfirm = vi.fn();
      withExtras({ confirmDisabled: true, onConfirm });
      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      const confirm = await screen.findByRole('button', { name: 'Borrar' });
      expect(confirm).toBeDisabled();
      await user.click(confirm);
      confirm.focus();
      await user.keyboard('{Enter}');
      expect(onConfirm).not.toHaveBeenCalled();
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled();
    });

    it('Sin opciones nuevas: la descripción sigue siendo un párrafo sin envoltorio', async () => {
      const user = userEvent.setup();
      open('destructive');
      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      const dialog = await screen.findByRole('alertdialog');
      const description = document.getElementById(dialog.getAttribute('aria-describedby')!);
      expect(description?.tagName).toBe('P');
      expect(description).toHaveTextContent('Se borrará.');
      expect(dialog.querySelectorAll('[data-slot="alert-dialog-footer"] button')).toHaveLength(2);
    });
  });
});
