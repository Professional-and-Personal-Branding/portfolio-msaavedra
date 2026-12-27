import { Plus, X } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { cn } from '@/shared/lib/utils';
import { IconButton } from '../IconButton';
import {
  describeTagEvidence,
  findExistingTag,
  NEW_TAG_MARK,
  suggestTags,
  type TagContext,
  type TagVocabulary,
} from '../tags/tag-vocabulary';

export interface TagComboboxFieldProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  /** Qué marcas se muestran (D7 de `add-tag-autocomplete`). */
  context: TagContext;
  /** `null` mientras carga o si falla una lista: el campo agrega lo escrito, sin lista ni marcas. */
  vocabulary: TagVocabulary | null;
  placeholder?: string;
  description?: string;
}

interface TagOption {
  /** Lo que se agrega al elegirla. */
  tag: string;
  /** Texto de la marca (D7), si lleva. */
  mark: string | null;
  create: boolean;
}

const sameTag = (a: string, b: string) => a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es');

/**
 * Campo de tags con autocompletado: combobox de la APG con la lista en el mismo árbol (D2 y D3).
 * El foco queda siempre en el campo; Enter agrega la opción activa o lo escrito (reusando el tag
 * existente salvo mayúsculas, D6) y las teclas con Ctrl o Meta no se detienen (Ctrl/Cmd+S, D8).
 */
export function TagComboboxField({
  label,
  value,
  onChange,
  context,
  vocabulary,
  placeholder,
  description,
}: TagComboboxFieldProps) {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  const options = useMemo<TagOption[]>(() => {
    if (!vocabulary) return [];
    const found = suggestTags(vocabulary, draft, value).map<TagOption>((tag) => ({
      tag,
      mark: describeTagEvidence(vocabulary, tag, context),
      create: false,
    }));
    const text = draft.trim();
    const known =
      text && (findExistingTag(vocabulary, text) ?? value.find((v) => sameTag(v, text)));
    if (text && !known) found.push({ tag: text, mark: NEW_TAG_MARK[context], create: true });
    return found;
  }, [vocabulary, draft, value, context]);

  const expanded = open && options.length > 0;

  useEffect(() => {
    if (active < 0) return;
    document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
    // `optionId` depende solo de `id`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const commit = (text: string) => {
    const item = text.trim();
    setDraft('');
    close();
    if (!item) return;
    const tag = (vocabulary && findExistingTag(vocabulary, item)) || item;
    const duplicated = vocabulary ? value.some((v) => sameTag(v, tag)) : value.includes(tag);
    if (!duplicated) onChange([...value, tag]);
  };

  const removeAt = (index: number) => onChange(value.filter((_, i) => i !== index));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const downWithAlt = event.key === 'ArrowDown' && event.altKey;
    if ((event.ctrlKey || event.metaKey || event.altKey) && !downWithAlt) return;
    switch (event.key) {
      case 'ArrowDown':
        if (!vocabulary) return;
        event.preventDefault();
        if (!expanded) {
          setOpen(true);
          setActive(-1);
        } else if (!downWithAlt) {
          setActive((current) => Math.min(current + 1, options.length - 1));
        }
        return;
      case 'ArrowUp':
        if (!expanded) return;
        event.preventDefault();
        setActive((current) => (current > 0 ? current - 1 : current));
        return;
      case 'Enter': {
        event.preventDefault();
        const chosen = expanded ? options[active] : undefined;
        commit(chosen ? chosen.tag : draft);
        return;
      }
      case 'Escape':
        // El diálogo ya no se cierra: `DialogContent` lo evita con la lista expandida (D9).
        if (expanded) close();
        return;
      case 'Tab':
        close();
        return;
    }
  };

  const status = expanded
    ? options.length === 1
      ? '1 sugerencia'
      : `${options.length} sugerencias`
    : open && vocabulary
      ? 'Sin sugerencias'
      : '';

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((item, index) => {
            const mark =
              vocabulary && context === 'filter'
                ? describeTagEvidence(vocabulary, item, 'filter')
                : null;
            return (
              <li key={item} className="chip gap-1 pr-1">
                {item}
                {mark && (
                  <>
                    {' — '}
                    <span className="text-xs text-text-dim">{mark}</span>
                  </>
                )}
                <button
                  type="button"
                  aria-label={`Quitar ${item}`}
                  onClick={() => removeAt(index)}
                  className="rounded-full p-0.5 hover:text-danger-ink"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="relative flex items-start gap-2">
        <Input
          id={id}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(event.target.value.length > 0);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onBlur={close}
        />
        <IconButton
          type="button"
          variant="outline"
          size="icon-sm"
          label={`Agregar ${label}`}
          onClick={() => commit(draft)}
        >
          <Plus aria-hidden />
        </IconButton>

        {expanded && (
          <ul
            id={listId}
            role="listbox"
            aria-label={`Sugerencias de ${label}`}
            className="absolute top-full left-0 z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-md"
          >
            {options.map((option, index) => (
              <li
                key={`${option.create ? 'new' : 'tag'}-${option.tag}`}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                // El foco no sale del campo (D3): sin esto, el clic lo mueve y cierra la lista.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => commit(option.tag)}
                className={cn(
                  'cursor-pointer rounded-sm px-2 py-1.5',
                  index === active ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
                )}
              >
                {option.create ? (
                  `Agregar "${option.tag}" — ${option.mark}`
                ) : (
                  <>
                    {option.tag}
                    {option.mark && (
                      <>
                        {' — '}
                        <span className="text-text-dim">{option.mark}</span>
                      </>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {status}
      </div>
      {description && <p className="text-xs text-text-dim">{description}</p>}
    </div>
  );
}
