/**
 * Vencimiento de la sesión del panel (change `add-admin-session-reauth`, D1 y D2): el claim
 * `exp` de un JWT ya verificado son segundos desde la época. Devuelve la fecha si es un entero
 * positivo y `null` en cualquier otro caso (ausente, texto, fraccionario, cero, negativo, NaN o
 * infinito). Un token sin `exp` válido no se acepta como sesión: la app siempre firma con
 * `expiresIn`, así que ninguno emitido deja de valer.
 */
export function parseSessionExpiry(exp: unknown): Date | null {
  if (typeof exp !== 'number' || !Number.isSafeInteger(exp) || exp <= 0) return null;
  const date = new Date(exp * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}
