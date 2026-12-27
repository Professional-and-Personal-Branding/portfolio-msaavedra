import { CircleCheckIcon, OctagonXIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { cn } from '@/shared/lib/utils';

/**
 * Avisos del panel (D4 de `enforce-strict-site-csp`): reemplazan a `sonner`, que inserta un `<style>`
 * al importarse y no entra en una CSP sin `'unsafe-inline'`. Sin dependencias: un almacén de módulo y
 * `useSyncExternalStore`. Todo el aspecto sale de clases y de los tokens del tema, nunca de un `<style>`.
 */

type ToastKind = 'success' | 'error';
interface ToastOptions {
  description?: string;
}
interface ToastItemData extends ToastOptions {
  id: number;
  kind: ToastKind;
  message: string;
}

/** Plazos de cierre automático: el éxito se lee rápido, el error se queda más tiempo. */
const DURATION_MS: Record<ToastKind, number> = { success: 5000, error: 10000 };
/** Como mucho tres a la vez: el cuarto saca el más viejo. */
const MAX_VISIBLE = 3;

let items: readonly ToastItemData[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(next: readonly ToastItemData[]): void {
  items = next;
  listeners.forEach((listener) => listener());
}

function push(kind: ToastKind, message: string, options?: ToastOptions): number {
  const id = nextId++;
  emit([...items, { id, kind, message, description: options?.description }].slice(-MAX_VISIBLE));
  return id;
}

function dismissOne(id: number): void {
  emit(items.filter((item) => item.id !== id));
}

/** API compatible con las llamadas que el panel hacía a `sonner`. */
export const toast = {
  success: (message: string, options?: ToastOptions) => push('success', message, options),
  error: (message: string, options?: ToastOptions) => push('error', message, options),
  /** Sin id cierra todos (como `sonner`); con id, solo ese. */
  dismiss: (id?: number) => (id === undefined ? emit([]) : dismissOne(id)),
};

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const getSnapshot = () => items;

function ToastItem({ data }: { data: ToastItemData }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Pausa mientras el puntero o el foco están encima; al salir, el plazo corre completo otra vez.
  const stop = useCallback(() => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  const start = useCallback(() => {
    if (timer.current !== undefined) return;
    timer.current = setTimeout(() => dismissOne(data.id), DURATION_MS[data.kind]);
  }, [data.id, data.kind]);

  useEffect(() => {
    start();
    return () => {
      if (timer.current !== undefined) clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [start]);

  const Icon = data.kind === 'success' ? CircleCheckIcon : OctagonXIcon;
  return (
    <div
      data-toast={data.kind}
      className="pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-theme border border-border bg-card p-3 text-sm text-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2"
      onPointerEnter={stop}
      onPointerLeave={start}
      onFocus={stop}
      onBlur={start}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          'mt-0.5 size-4 shrink-0',
          data.kind === 'success' ? 'text-success-ink' : 'text-danger-ink',
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium wrap-break-word">{data.message}</p>
        {data.description ? (
          <p className="mt-0.5 text-muted-foreground wrap-break-word">{data.description}</p>
        ) : null}
      </div>
      <button
        type="button"
        aria-label="Cerrar aviso"
        onClick={() => dismissOne(data.id)}
        className="-m-1 shrink-0 rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <XIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/**
 * Las dos regiones vivas existen desde el montaje, vacías: un lector de pantalla anuncia el texto que
 * entra en una región ya presente, no siempre el de una creada junto con su contenido. Con
 * `aboveActionBar` sube por encima de la barra fija (`--admin-action-bar-h`) por clase, no por estilo en línea.
 */
export function Toaster({ aboveActionBar = false }: { aboveActionBar?: boolean }) {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return (
    <div
      data-toaster=""
      data-above-bar={aboveActionBar ? 'true' : 'false'}
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2 data-[above-bar=true]:bottom-[calc(var(--admin-action-bar-h)+1rem)] sm:right-6 sm:bottom-6 sm:data-[above-bar=true]:bottom-[calc(var(--admin-action-bar-h)+1.5rem)]"
    >
      <div role="status" aria-label="Avisos" className="flex flex-col items-end gap-2">
        {current
          .filter((item) => item.kind === 'success')
          .map((item) => (
            <ToastItem key={item.id} data={item} />
          ))}
      </div>
      <div role="alert" aria-label="Errores" className="flex flex-col items-end gap-2">
        {current
          .filter((item) => item.kind === 'error')
          .map((item) => (
            <ToastItem key={item.id} data={item} />
          ))}
      </div>
    </div>
  );
}
