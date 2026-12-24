import { DomainError, RuleViolationError } from '../../../shared/domain/errors';
import { ForbiddenDataError } from '../../ai/domain/errors/ai.errors';
import type { ResolvedTranslationItem } from './build-translation-source';

/** Ningún ítem pedido necesita traducción (todos están en `skipped`) (→ 422, sin llamar al proveedor). */
export class NothingToTranslateError extends RuleViolationError {
  readonly code = 'TRANSLATION_NOTHING_TO_PROPOSE';

  constructor() {
    super('No hay nada para proponer: los campos pedidos ya tienen inglés o no existen');
  }
}

/** Un texto contiene un dato que no puede salir hacia el proveedor (→ 422). Nunca lleva el valor (D3). */
export class TranslationFieldBlockedError extends RuleViolationError {
  readonly code = 'TRANSLATION_FIELD_BLOCKED';

  constructor(label: string, motive: string) {
    super(`El texto de ${label} contiene un dato que no puede salir (${motive})`);
  }
}

/** La corrida de IA falló antes de reservar y no hay propuesta que mostrar (→ 422). */
export class TranslationUnavailableError extends RuleViolationError {
  readonly code = 'TRANSLATION_UNAVAILABLE';

  constructor(message: string) {
    super(message);
  }
}

/**
 * `ForbiddenDataError` nombra el campo de la entrada (`structured.campos[i]`): se traduce al
 * rótulo del ítem para que el owner sepa qué texto corregir. Si no se puede ubicar el campo, el
 * error queda como vino (tampoco incluye el valor).
 */
export function explainForbiddenData(
  error: ForbiddenDataError,
  items: readonly ResolvedTranslationItem[],
): DomainError {
  const match = /^(.*) en structured\.campos\[(\d+)\]/.exec(error.reason);
  const item = match ? items[Number(match[2])] : undefined;
  return match && item ? new TranslationFieldBlockedError(item.label, match[1]) : error;
}

/** Cualquier error del runner, con el de datos prohibidos traducido al campo (D3). */
export function explainRunnerError(
  error: DomainError,
  items: readonly ResolvedTranslationItem[],
): DomainError {
  return error instanceof ForbiddenDataError ? explainForbiddenData(error, items) : error;
}
