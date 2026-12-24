import { Button } from '@/shared/components/ui/button';
import { EmptyState } from './states';

/**
 * «Ningún resultado» (D8 de `add-admin-list-toolbar`): la API devolvió ítems pero la búsqueda y los
 * filtros no dejan ninguno. Distinto del estado de lista vacía, que sigue en cada pantalla.
 */
export function NoResults({
  query,
  hint,
  onClear,
}: {
  query: string;
  /** Aclaración extra (los archivados de Perfiles). */
  hint?: string;
  onClear: () => void;
}) {
  const trimmed = query.trim();
  const base = trimmed
    ? `Nada coincide con «${trimmed}» y los filtros elegidos.`
    : 'Nada coincide con los filtros elegidos.';
  return (
    <EmptyState
      title="Ningún resultado"
      description={hint ? `${base} ${hint}` : base}
      action={
        <Button variant="outline" onClick={onClear}>
          Limpiar filtros
        </Button>
      }
    />
  );
}
