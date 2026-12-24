import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/**
 * Escribe en un combobox de tags hasta que aparece la opción esperada. El vocabulario llega de
 * cinco consultas: escribir antes de que terminen deja la lista sin opciones, así que se reintenta.
 * Deja el campo vacío.
 */
export async function typeUntilOption(
  user: UserEvent,
  field: HTMLElement,
  text: string,
  option: string | RegExp,
): Promise<void> {
  await waitFor(
    async () => {
      await user.clear(field);
      await user.type(field, text);
      expect(screen.getByRole('option', { name: option })).toBeInTheDocument();
    },
    { timeout: 5000 },
  );
  await user.clear(field);
}
