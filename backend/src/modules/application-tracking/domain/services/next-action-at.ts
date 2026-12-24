import { ValidationError } from '../../../../shared/domain/errors';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { isCalendarDay, utcDay } from './applied-at';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Hasta cuántos días adelante se admite una próxima acción (D1): ataja un año tipeado de más. */
export const NEXT_ACTION_MAX_DAYS = 365;

/**
 * Próxima acción explícita (D1): calendario real con la forma `AAAA-MM-DD` y no más de 365 días
 * después del día UTC del reloj. El pasado se admite: una acción vencida es un dato válido.
 */
export function validateNextActionAt(raw: string, now: Date): Result<string, ValidationError> {
  if (!isCalendarDay(raw)) {
    return fail(
      new ValidationError('La próxima acción debe tener el formato AAAA-MM-DD', ['nextActionAt']),
    );
  }
  const limit = utcDay(new Date(now.getTime() + NEXT_ACTION_MAX_DAYS * DAY_MS));
  if (raw > limit) {
    return fail(
      new ValidationError('La próxima acción no puede pasar de un año', ['nextActionAt']),
    );
  }
  return ok(raw);
}
