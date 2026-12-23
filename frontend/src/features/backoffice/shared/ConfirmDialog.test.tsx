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
});
