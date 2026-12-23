import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Input } from '@/shared/components/ui/input';
import { formatCount, type PluralForms } from '@/shared/i18n/plural';
import { IconButton } from './IconButton';

export interface ListToolbarProps {
  /** «Buscar perfiles»: rótulo del landmark y etiqueta del campo. */
  searchLabel: string;
  query: string;
  onQueryChange: (next: string) => void;
  placeholder?: string;
  count?: { shown: number; total: number; noun: PluralForms };
  /** Filtros de la lista (Select, Switch…). */
  children?: ReactNode;
}

/**
 * Barra de búsqueda y filtros de una lista (D7 de `add-admin-ui-kit`). Presentacional y
 * controlada: no lee ni escribe la URL ni debouncea; eso lo decide quien la conecta.
 */
export function ListToolbar({
  searchLabel,
  query,
  onQueryChange,
  placeholder = 'Buscar…',
  count,
  children,
}: ListToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  // El efecto lee siempre el valor y el callback vigentes sin volver a registrarse en cada tecla.
  const latest = useRef({ query, onQueryChange });
  useEffect(() => {
    latest.current = { query, onQueryChange };
  });

  const clear = () => {
    onQueryChange('');
    inputRef.current?.focus();
  };

  // Radix cierra un Dialog con un `keydown` en captura sobre `document`, antes que cualquier
  // handler de React. Para que Escape con texto solo vacíe el campo se escucha en `window`, que
  // va antes en la fase de captura, y se corta ahí.
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      const input = inputRef.current;
      if (event.key !== 'Escape' || event.target !== input || latest.current.query === '') return;
      event.preventDefault();
      event.stopPropagation();
      latest.current.onQueryChange('');
      input?.focus();
    };
    window.addEventListener('keydown', onEscape, true);
    return () => window.removeEventListener('keydown', onEscape, true);
  }, []);

  return (
    <div role="search" aria-label={searchLabel} className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-56 flex-1">
        <label htmlFor={inputId} className="sr-only">
          {searchLabel}
        </label>
        <Input
          ref={inputRef}
          id={inputId}
          type="search"
          value={query}
          placeholder={placeholder}
          onChange={(event) => onQueryChange(event.target.value)}
          className="pr-10 [&::-webkit-search-cancel-button]:hidden"
        />
        {query !== '' && (
          <IconButton
            type="button"
            variant="ghost"
            size="icon-xs"
            label="Limpiar búsqueda"
            onClick={clear}
            className="absolute top-1/2 right-2 -translate-y-1/2"
          >
            <X aria-hidden />
          </IconButton>
        )}
      </div>
      {children}
      {count && (
        <p role="status" className="text-sm text-text-muted">
          {count.shown < count.total
            ? `Mostrando ${count.shown} de ${formatCount(count.total, count.noun)}`
            : formatCount(count.total, count.noun)}
        </p>
      )}
    </div>
  );
}
