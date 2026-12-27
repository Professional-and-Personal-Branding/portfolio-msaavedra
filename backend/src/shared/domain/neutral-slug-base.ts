const MAX_SLUG_LENGTH = 60;
const FALLBACK_SLUG = 'perfil';
/** Tokens de la empresa más cortos que esto no se buscan en el puesto (D6): dan falsos positivos. */
export const MIN_COMPANY_TOKEN_LENGTH = 3;

/** Conectores que se quitan de los bordes del puesto, en español e inglés (D6). */
const EDGE_CONNECTORS = new Set([
  'at',
  'en',
  'in',
  'para',
  'for',
  'de',
  'del',
  'con',
  'with',
  'y',
  'and',
]);

/** NFKD sin diacríticos, minúsculas y tokens `[a-z0-9]+`. Es la normalización de D6. */
export function slugTokens(text: string): string[] {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token !== '');
}

/**
 * Tokens de la empresa que cuentan como «nombrarla»: los de 3 o más caracteres. Los usan el
 * borrador (para quitarlos) y el aviso del cliente (para detectarlos).
 */
export function companyTokens(company: string | null | undefined): string[] {
  return slugTokens(company ?? '').filter((token) => token.length >= MIN_COMPANY_TOKEN_LENGTH);
}

function cutAtWordBoundary(joined: string): string {
  if (joined.length <= MAX_SLUG_LENGTH) return joined;
  const cut = joined.slice(0, MAX_SLUG_LENGTH);
  // Si el corte cae a mitad de palabra, se vuelve al último guion (si hay uno).
  const atWordEnd = joined[MAX_SLUG_LENGTH] === '-';
  const lastDash = cut.lastIndexOf('-');
  const trimmed = !atWordEnd && lastDash > 0 ? cut.slice(0, lastDash) : cut;
  return trimmed.replace(/-+$/, '');
}

/** Quita del puesto los tokens de la empresa, también cuando vienen partidos (`mercado libre`). */
function removeCompany(tokens: string[], company: ReadonlySet<string>): string[] {
  const kept: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    // Secuencia contigua de 2 o más tokens que, pegados, forman un token de la empresa.
    let skipTo = -1;
    let joined = tokens[i];
    for (let j = i + 1; j < tokens.length; j += 1) {
      joined += tokens[j];
      if (company.has(joined)) skipTo = j;
    }
    if (skipTo >= 0) {
      i = skipTo + 1;
    } else if (company.has(tokens[i])) {
      i += 1;
    } else {
      kept.push(tokens[i]);
      i += 1;
    }
  }
  return kept;
}

function trimEdgeConnectors(tokens: string[]): string[] {
  let start = 0;
  let end = tokens.length;
  while (start < end && EDGE_CONNECTORS.has(tokens[start])) start += 1;
  while (end > start && EDGE_CONNECTORS.has(tokens[end - 1])) end -= 1;
  return tokens.slice(start, end);
}

/**
 * Base de slug neutra para un borrador desde una vacante (D6 de `add-intake-smart-defaults`, P9 =
 * A): el puesto sin los tokens de la empresa ni los conectores de los bordes; si no queda nada,
 * el primer tag; si tampoco hay, `perfil`. Nunca nombra a la empresa cuando sale del puesto.
 * Siempre cumple `SLUG_REGEX` de `curated-profile` y mide 60 caracteres como máximo. Vive en
 * `shared/domain` porque la usan `job-posting` (sugerencia) y `curated-profile` (borrador) sin
 * importarse entre sí (D19 de `add-job-posting-intake`).
 */
export function neutralSlugBase(input: {
  title: string;
  company?: string | null;
  tags?: readonly string[];
}): string {
  const company = new Set(companyTokens(input.company));
  const role = trimEdgeConnectors(removeCompany(slugTokens(input.title), company));
  const fromRole = cutAtWordBoundary(role.join('-'));
  if (fromRole !== '') return fromRole;

  const firstTag = (input.tags ?? [])
    .map((tag) => cutAtWordBoundary(slugTokens(tag).join('-')))
    .find((tag) => tag !== '');
  return firstTag ?? FALLBACK_SLUG;
}
