import { screen, waitFor } from '@testing-library/react';

/**
 * El `Toaster` del panel deja una región `role="alert"` vacía desde el montaje (D4 de
 * `enforce-strict-site-csp`): estos ayudantes buscan solo los avisos de la página, fuera de esa región.
 */
const pageAlerts = () =>
  screen.queryAllByRole('alert').filter((element) => !element.closest('[data-toaster]'));

/** El único `role="alert"` de la página, esperando a que aparezca. */
export async function findPageAlert(options?: { timeout?: number }): Promise<HTMLElement> {
  let found: HTMLElement[] = [];
  await waitFor(() => {
    found = pageAlerts();
    if (found.length !== 1) throw new Error(`Se esperaba un aviso de página y hay ${found.length}`);
  }, options);
  return found[0] as HTMLElement;
}

/** El `role="alert"` de la página si existe, o `null`. */
export const queryPageAlert = (): HTMLElement | null => pageAlerts()[0] ?? null;
