/** Largo máximo de la etiqueta de un enlace (`SHARE_LINK_LABEL_MAX`), medido en unidades UTF-16. */
export const REGISTRATION_LABEL_MAX = 80;

/**
 * Etiqueta del enlace que emite el registro (D8): `«empresa · puesto»`. Si pasa de 80, se corta
 * para que con «…» entre en 80 sin partir un par sustituto (emoji). Pura.
 */
export function registrationLabel(company: string, role: string): string {
  const label = `${company.trim()} · ${role.trim()}`;
  if (label.length <= REGISTRATION_LABEL_MAX) return label;
  let cut = '';
  for (const symbol of label) {
    if (cut.length + symbol.length > REGISTRATION_LABEL_MAX - 1) break;
    cut += symbol;
  }
  return `${cut.trimEnd()}…`;
}
