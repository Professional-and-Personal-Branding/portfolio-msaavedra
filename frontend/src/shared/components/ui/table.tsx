import * as React from 'react';
import { cn } from '@/shared/lib/utils';

/**
 * Indica a las filas y celdas que la tabla se apila por debajo de 36rem: en ese caso declaran sus
 * roles de forma explícita, porque `display: block` hace perder la semántica nativa en algunos
 * navegadores (D6 de `relook-components`).
 */
const StackContext = React.createContext(false);

/**
 * Con `regionLabel`, el contenedor que desplaza la tabla es una región con nombre y foco
 * (`polish-pre-deploy-cleanup`, D7): sin nada enfocable adentro, el teclado no puede desplazarla
 * y axe marca `scrollable-region-focusable`. Sin la prop queda como antes.
 *
 * Opciones de `relook-components` (D6), todas opt-in:
 * - `caption`: nombre de la tabla; con `captionHidden` solo lo leen los lectores de pantalla.
 * - `stickyHeader`: la fila de encabezados queda fija; el contenedor toma un alto máximo
 *   (`24rem`, o el valor que se pase), que es lo que hace que el desplazamiento vertical exista.
 * - `stickyFirstColumn`: la primera columna queda fija en la versión ancha.
 * - `stackBelow`: con el contenedor de menos de 36rem cada fila es un bloque y cada celda muestra
 *   el rótulo de su columna, que sale del `data-label` de la celda (lo pinta `::before`).
 */
function Table({
  className,
  regionLabel,
  caption,
  captionHidden = false,
  stickyHeader = false,
  stickyFirstColumn = false,
  stackBelow = false,
  children,
  ...props
}: React.ComponentProps<'table'> & {
  regionLabel?: string;
  caption?: React.ReactNode;
  captionHidden?: boolean;
  stickyHeader?: boolean | string;
  stickyFirstColumn?: boolean;
  stackBelow?: boolean;
}) {
  const region =
    regionLabel === undefined
      ? {}
      : { role: 'region' as const, 'aria-label': regionLabel, tabIndex: 0 };
  const maxBlockSize = stickyHeader === true ? '24rem' : stickyHeader || undefined;
  return (
    <div
      data-slot="table-container"
      className={cn('relative w-full overflow-x-auto', stackBelow && '@container')}
      style={maxBlockSize ? { maxBlockSize } : undefined}
      {...region}
    >
      <StackContext.Provider value={stackBelow}>
        <table
          data-slot="table"
          data-stack-below={stackBelow ? '' : undefined}
          role={stackBelow ? 'table' : undefined}
          className={cn(
            'w-full caption-bottom text-sm',
            stackBelow && '@max-[36rem]:block',
            // Apilada, el encabezado no se ve (sr-only): el `sticky` solo rige en la versión ancha.
            stickyHeader &&
              !stackBelow &&
              '[&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10 [&_thead]:bg-card',
            stickyHeader &&
              stackBelow &&
              '@min-[36rem]:[&_thead]:sticky @min-[36rem]:[&_thead]:top-0 @min-[36rem]:[&_thead]:z-10 @min-[36rem]:[&_thead]:bg-card',
            stickyFirstColumn &&
              '[&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:bg-card',
            stickyFirstColumn && stackBelow && '@max-[36rem]:[&_tr>*:first-child]:static',
            className,
          )}
          {...props}
        >
          {caption !== undefined && (
            <TableCaption className={captionHidden ? 'sr-only' : undefined}>{caption}</TableCaption>
          )}
          {children}
        </table>
      </StackContext.Provider>
    </div>
  );
}

/** Apilada, la fila de encabezados deja de verse pero sigue en el árbol: los rótulos pasan a cada celda. */
function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  const stacked = React.useContext(StackContext);
  return (
    <thead
      data-slot="table-header"
      role={stacked ? 'rowgroup' : undefined}
      className={cn('[&_tr]:border-b', stacked && '@max-[36rem]:sr-only', className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  const stacked = React.useContext(StackContext);
  return (
    <tbody
      data-slot="table-body"
      role={stacked ? 'rowgroup' : undefined}
      className={cn('[&_tr:last-child]:border-0', stacked && '@max-[36rem]:block', className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn('border-t bg-muted/50 font-medium [&>tr]:last:border-b-0', className)}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  const stacked = React.useContext(StackContext);
  return (
    <tr
      data-slot="table-row"
      role={stacked ? 'row' : undefined}
      className={cn(
        'border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted',
        stacked && '@max-[36rem]:block @max-[36rem]:py-2',
        className,
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  const stacked = React.useContext(StackContext);
  return (
    <th
      data-slot="table-head"
      role={stacked ? 'columnheader' : undefined}
      className={cn(
        'h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Con `stackBelow`, `data-label` lleva el rótulo de la columna: la celda lo muestra antes de su
 * valor cuando la tabla se apila. Sin apilar no tiene efecto visual.
 */
function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  const stacked = React.useContext(StackContext);
  return (
    <td
      data-slot="table-cell"
      role={stacked ? 'cell' : undefined}
      className={cn(
        'p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        stacked &&
          '@max-[36rem]:flex @max-[36rem]:items-baseline @max-[36rem]:justify-between @max-[36rem]:gap-4 @max-[36rem]:py-1 @max-[36rem]:whitespace-normal @max-[36rem]:before:shrink-0 @max-[36rem]:before:text-text-muted @max-[36rem]:before:content-[attr(data-label)]',
        className,
      )}
      {...props}
    />
  );
}

function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-4 text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
