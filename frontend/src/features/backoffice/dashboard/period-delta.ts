/**
 * Texto de la comparación con el período anterior (D7 de `add-dashboard-profile-filter`). Sin
 * porcentajes: con volúmenes chicos exageran y con el anterior en 0 no están definidos. La
 * dirección se lee en el signo y en las palabras, no en un color. El signo menos es el
 * tipográfico (U+2212).
 */
export function formatPeriodDelta(total: number, previousTotal: number, days: number): string {
  // El rango de «Último año» se nombra por el año; los demás, por su largo en días.
  const longRange = days >= 365;
  const previousName = longRange ? 'el año anterior' : `los ${days} días anteriores`;
  if (previousTotal === 0) return `Sin visitas de personas en ${previousName}`;
  const diff = total - previousTotal;
  if (diff === 0) return `Igual que ${previousName} (${previousTotal})`;
  const sign = diff > 0 ? '+' : '\u2212';
  const against = longRange ? 'frente al año anterior' : `frente a ${previousName}`;
  return `${sign}${Math.abs(diff)} ${against} (${previousTotal})`;
}
