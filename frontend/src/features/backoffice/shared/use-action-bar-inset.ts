import { createContext, useContext, useEffect } from 'react';

export interface ActionBarInset {
  /** Cantidad de barras fijas montadas. */
  count: number;
  register: () => () => void;
}

export const ActionBarInsetContext = createContext<ActionBarInset | null>(null);

/** Lo llama `StickyActionBar` al montarse; se libera al desmontarse. Sin proveedor, no hace nada. */
export function useRegisterActionBar(): void {
  const context = useContext(ActionBarInsetContext);
  const register = context?.register;
  useEffect(() => register?.(), [register]);
}

/** `true` si hay al menos una barra fija montada. */
export function useActionBarInset(): boolean {
  return (useContext(ActionBarInsetContext)?.count ?? 0) > 0;
}
