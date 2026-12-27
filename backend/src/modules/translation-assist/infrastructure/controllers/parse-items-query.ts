import { isTranslatableEntity } from '../../domain/translatable-fields';
import { TranslationRequestItem } from '../../application/translation-assist.output';

/**
 * `items=<entidad>:<id>:<campo>,…` a ítems. `null` si algún ítem no tiene las tres partes o su
 * entidad no es del catálogo (→ 400). El campo y su emparejamiento con la entidad los valida el
 * caso de uso; los ids no llevan `:` (son cuid).
 */
export function parseItemsQuery(raw: string): TranslationRequestItem[] | null {
  const items: TranslationRequestItem[] = [];
  for (const part of raw.split(',')) {
    const pieces = part.trim().split(':');
    if (pieces.length !== 3 || pieces.some((piece) => piece === '')) return null;
    const [entity, id, field] = pieces;
    if (!isTranslatableEntity(entity)) return null;
    items.push({ entity, id, field });
  }
  return items;
}
