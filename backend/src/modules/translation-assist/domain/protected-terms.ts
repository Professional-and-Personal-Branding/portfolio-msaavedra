/**
 * Términos protegidos (D6): los que el inglés debe conservar tal cual. Puro y determinista: no le
 * pide nada al modelo. Un campo protege solo los términos que **aparecen en su original**
 * (coincidencia exacta, sensible a mayúsculas y con límite de palabra).
 */

/** Unicode: letra, número o guion bajo, para decidir el límite de palabra (`\b` no sirve con `.NET` o `C#`). */
const WORD_CHAR = /[\p{L}\p{N}_]/u;

/** Menos de esto no se protege: una letra suelta daría falsos positivos en cualquier texto. */
const MIN_TERM_LENGTH = 2;

/** Índice de la primera aparición de `term` en `text` con límite de palabra, o -1. */
export function indexOfTerm(text: string, term: string): number {
  if (term.length === 0) return -1;
  let from = 0;
  for (;;) {
    const at = text.indexOf(term, from);
    if (at === -1) return -1;
    const before = at === 0 ? '' : text[at - 1];
    const after = text[at + term.length] ?? '';
    // El límite vale también para extremos que no son de palabra: `.NET` no está dentro de `ASP.NET`.
    const leftOk = before === '' || !WORD_CHAR.test(before);
    const rightOk = after === '' || !WORD_CHAR.test(after);
    if (leftOk && rightOk) return at;
    from = at + 1;
  }
}

export function containsTerm(text: string, term: string): boolean {
  return indexOfTerm(text, term) !== -1;
}

/**
 * Tokens del texto con forma de sigla o nombre técnico: letras y dígitos con `.`, `#`, `+` o `/`
 * internos, y un `.` inicial para `.NET`.
 */
const TOKEN = /\.?[\p{L}\p{N}][\p{L}\p{N}]*(?:[.#+/][\p{L}\p{N}]+)*[#+]*/gu;

function isTechnicalToken(token: string): boolean {
  const letters = token.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const uppers = token.match(/\p{Lu}/gu) ?? [];
  // Dos o más mayúsculas: AWS, PostgreSQL.
  if (uppers.length >= 2) return true;
  if (uppers.length === 0) return false;
  // Letras con dígitos (K8s, S3) o con `.`, `#`, `+` o `/` internos (.NET, C#, Node.js, CI/CD).
  return /\p{N}/u.test(token) || /[.#+/]/.test(token.replace(/^\./, ''));
}

/** Las siglas y nombres técnicos del propio texto (punto 3 de D6). */
export function technicalTokens(sourceText: string): string[] {
  const found: string[] = [];
  for (const match of sourceText.matchAll(TOKEN)) {
    // Sin la puntuación final que no es parte del nombre (`Node.js.` al cerrar la oración).
    const token = match[0].replace(/[.]+$/, '');
    if (isTechnicalToken(token)) found.push(token);
  }
  return found;
}

/**
 * Los términos a conservar de un campo: la unión de los del catálogo del CV, los nombres propios del
 * ítem y las siglas del propio texto, **que aparecen en `sourceText`**. Sin repetidos y en orden de
 * aparición (estable: forma parte de la clave de caché).
 */
export function collectProtectedTerms(
  catalog: readonly string[],
  ownNames: readonly string[],
  sourceText: string,
): string[] {
  const candidates = new Set<string>();
  for (const term of [...catalog, ...ownNames, ...technicalTokens(sourceText)]) {
    const trimmed = term.trim();
    if (trimmed.length >= MIN_TERM_LENGTH) candidates.add(trimmed);
  }
  return [...candidates]
    .map((term) => ({ term, at: indexOfTerm(sourceText, term) }))
    .filter((entry) => entry.at !== -1)
    .sort((a, b) => a.at - b.at || a.term.localeCompare(b.term))
    .map((entry) => entry.term);
}
