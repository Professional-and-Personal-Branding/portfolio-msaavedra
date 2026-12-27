import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, GripVertical } from 'lucide-react';
import { useEffect, useId, useRef, type FocusEvent, type KeyboardEvent } from 'react';
import { Button } from '@/shared/components/ui/button';
import { IconButton } from './IconButton';
import type { MoveMode, MoveStartParams } from './use-move-mode';

export interface MoveHandleProps extends MoveStartParams {
  move: MoveMode;
  /** Hay un guardado del orden en vuelo (o retenido por la reautenticación): no se puede mover. */
  disabled?: boolean;
  /** `horizontal` en los chips de skills: las flechas izquierda y derecha también mueven. */
  orientation?: 'vertical' | 'horizontal';
}

const KEYS = {
  vertical: { prev: ['ArrowUp'], next: ['ArrowDown'] },
  horizontal: { prev: ['ArrowUp', 'ArrowLeft'], next: ['ArrowDown', 'ArrowRight'] },
} as const;

/**
 * Botón **Mover <nombre>** de una fila reordenable (D5 de `add-inline-visibility-and-reorder`).
 * Pulsado, la fila entra en modo mover: flechas, Inicio y Fin cambian la posición provisoria,
 * Enter o **Listo** guardan y Escape, **Cancelar**, Tab o un clic fuera restauran el orden.
 * Para el puntero y el táctil suma **Subir una posición** y **Bajar una posición**.
 */
export function MoveHandle({
  move,
  disabled = false,
  orientation = 'vertical',
  ...target
}: MoveHandleProps) {
  const { scope, id, name } = target;
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const descriptionId = useId();
  const position = move.positionOf(scope, id);
  const active = position !== null;
  const index = position?.index ?? 0;

  // El orden cambia el árbol del DOM: si el navegador suelta el foco del botón, se lo devuelve.
  useEffect(() => {
    if (active && document.activeElement === document.body) buttonRef.current?.focus();
  }, [active, index]);

  // Un clic fuera de la fila equivale a Cancelar.
  const { cancel } = move;
  useEffect(() => {
    if (!active) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapRef.current?.contains(event.target)) cancel();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [active, cancel]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!active) return;
    const keys = KEYS[orientation];
    if ((keys.prev as readonly string[]).includes(event.key)) move.step(-1);
    else if ((keys.next as readonly string[]).includes(event.key)) move.step(1);
    else if (event.key === 'Home') move.toEdge('start');
    else if (event.key === 'End') move.toEdge('end');
    else if (event.key === 'Escape') move.cancel();
    else return;
    event.preventDefault();
  };

  // Tab hacia fuera de la fila cancela. Sin `relatedTarget` (el foco se perdió) no se cancela.
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (
      active &&
      event.relatedTarget instanceof Node &&
      !wrapRef.current?.contains(event.relatedTarget)
    ) {
      move.cancel();
    }
  };

  const horizontal = orientation === 'horizontal';
  const UpIcon = horizontal ? ArrowLeft : ArrowUp;
  const DownIcon = horizontal ? ArrowRight : ArrowDown;

  return (
    <span
      ref={wrapRef}
      className="inline-flex flex-wrap items-center gap-1"
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      <IconButton
        ref={buttonRef}
        type="button"
        variant={active ? 'secondary' : 'outline'}
        size={horizontal ? 'icon-xs' : 'icon-sm'}
        label={`Mover ${name}`}
        aria-pressed={active}
        aria-describedby={descriptionId}
        disabled={disabled}
        onClick={() => (active ? move.commit() : move.start(target))}
      >
        <GripVertical aria-hidden />
      </IconButton>
      <span id={descriptionId} className="sr-only">
        Con las flechas cambiás la posición; Enter guarda y Escape cancela
      </span>
      {active && (
        <>
          <IconButton
            type="button"
            variant="outline"
            size={horizontal ? 'icon-xs' : 'icon-sm'}
            label="Subir una posición"
            disabled={index <= 1}
            onClick={() => move.step(-1)}
          >
            <UpIcon aria-hidden />
          </IconButton>
          <IconButton
            type="button"
            variant="outline"
            size={horizontal ? 'icon-xs' : 'icon-sm'}
            label="Bajar una posición"
            disabled={index >= (position?.total ?? 0)}
            onClick={() => move.step(1)}
          >
            <DownIcon aria-hidden />
          </IconButton>
          <Button type="button" size="sm" onClick={() => move.commit()}>
            Listo
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => move.cancel()}>
            Cancelar
          </Button>
        </>
      )}
    </span>
  );
}

/** Región `role="status"` de la pantalla: anuncia cada paso del modo mover a los lectores. */
export function MoveStatus({ message }: { message: string }) {
  return (
    <p role="status" className="sr-only">
      {message}
    </p>
  );
}
