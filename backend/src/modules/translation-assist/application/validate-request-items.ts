import { ValidationError } from '../../../shared/domain/errors';
import { findTranslatableField, isTranslatableEntity } from '../domain/translatable-fields';
import { MAX_TRANSLATION_ITEMS, TranslationRequestItem } from './translation-assist.output';

/**
 * Los mismos límites que la API (D10), por si el caso de uso se llama desde otro lado: de 1 a 25
 * ítems, y cada uno con una entidad y un campo del catálogo. `null` si todo está en orden.
 */
export function validateRequestItems(
  items: readonly TranslationRequestItem[],
): ValidationError | null {
  if (items.length < 1 || items.length > MAX_TRANSLATION_ITEMS) {
    return new ValidationError(`Se piden de 1 a ${MAX_TRANSLATION_ITEMS} campos`, ['items']);
  }
  for (const item of items) {
    if (!isTranslatableEntity(item.entity) || !findTranslatableField(item.entity, item.field)) {
      return new ValidationError(`El campo ${item.entity}.${item.field} no es traducible`, [
        'items',
      ]);
    }
  }
  return null;
}
