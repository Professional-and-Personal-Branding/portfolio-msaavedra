import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/** Abre «Más acciones de <fila>» y elige un ítem del menú (add-safe-delete-with-impact, D8). */
export async function chooseFromRowMenu(
  user: UserEvent,
  rowName: string,
  item: string,
): Promise<void> {
  await user.click(screen.getByRole('button', { name: `Más acciones de ${rowName}` }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
}

/** El diálogo de borrado abierto, una vez que el impacto dejó de buscar y **Borrar** responde. */
export async function readyDeleteDialog(name?: string | RegExp): Promise<HTMLElement> {
  const dialog = await screen.findByRole('alertdialog', name ? { name } : undefined);
  await waitFor(() => expect(dialog).not.toHaveTextContent('Buscando qué perfiles curados'));
  return dialog;
}

/** Confirma el borrado del diálogo abierto (espera a que **Borrar** esté habilitado). */
export async function confirmDelete(user: UserEvent, dialog?: HTMLElement): Promise<void> {
  const scope = dialog ?? (await readyDeleteDialog());
  const button = within(scope).getByRole('button', { name: /^Borrar/ });
  await waitFor(() => expect(button).toBeEnabled());
  await user.click(button);
}
