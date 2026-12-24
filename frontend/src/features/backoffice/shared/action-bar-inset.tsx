import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ActionBarInsetContext, type ActionBarInset } from './use-action-bar-inset';

/**
 * Lleva la cuenta de las `StickyActionBar` montadas para que los avisos suban y no las tapen
 * (D6 de `add-admin-ui-kit`). Un contador, para que dos barras no se pisen.
 */
export function ActionBarInsetProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  // `register` es estable: si cambiara con `count`, el efecto de cada barra se volvería a ejecutar.
  const register = useCallback(() => {
    setCount((current) => current + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setCount((current) => Math.max(0, current - 1));
    };
  }, []);
  const value = useMemo<ActionBarInset>(() => ({ count, register }), [count, register]);
  return <ActionBarInsetContext.Provider value={value}>{children}</ActionBarInsetContext.Provider>;
}
