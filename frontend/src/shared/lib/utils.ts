import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * `twMerge` con la escala tipográfica del tema (`text-step-*`, D2 de `relook-typography-and-controls`):
 * sin declararla, la toma por un color y `text-transparent` o `text-brand-ink` la descartan.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['step--1', 'step-1', 'step-2', 'step-3', 'step-4'] }],
    },
  },
});

/** Combina clases Tailwind resolviendo conflictos (convención shadcn/ui). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
