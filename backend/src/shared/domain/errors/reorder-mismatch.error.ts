import { RuleViolationError } from './rule-violation.error';

/**
 * Los ids de un reordenamiento no son una permutación exacta de los ítems actuales (→ 422, no 400:
 * la forma es válida pero la lista cambió). Cuenta los faltantes, los desconocidos y los repetidos
 * sin listar ids, para no filtrar identificadores en el mensaje.
 */
export class ReorderMismatchError extends RuleViolationError {
  readonly code = 'REORDER_MISMATCH';

  readonly missing: number;
  readonly unknown: number;
  readonly duplicated: number;

  constructor(counts: { missing: number; unknown: number; duplicated: number }) {
    super(
      `El orden enviado no coincide con la lista actual: faltan ${counts.missing}, ` +
        `sobran ${counts.unknown} y se repiten ${counts.duplicated}`,
    );
    this.missing = counts.missing;
    this.unknown = counts.unknown;
    this.duplicated = counts.duplicated;
  }
}
