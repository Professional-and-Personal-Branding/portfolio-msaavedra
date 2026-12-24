import { z } from 'zod';
import { JsonValue } from '../../domain/data-boundary/data-boundary';
import { AiTaskDefinition, loadPrompt } from './ai-task';

export const TRANSLATION_PROPOSE_EN_TASK_ID = 'translation.propose-en';
const PROMPT_VERSION = 1;
/** SHA-256 de `prompts/translation.propose-en/v1.md` (LF). Si cambia el texto, hay que crear `v2.md` y registrarlo. */
const PROMPT_SHA256 = 'b69ec129be07a94211abf52ae586444f28d5a1195ddf8721cacd6d0a711772f3';

/** Cantidad máxima de campos por corrida: la misma que admite la API (D10). */
export const TRANSLATION_MAX_FIELDS = 25;

export const translationProposeEnOutputSchema = z.object({
  campos: z
    .array(
      z.object({
        ref: z.string().regex(/^c([1-9]|1\d|2[0-5])$/),
        texto: z.string().max(4000).optional(),
        items: z.array(z.string().max(1000)).max(30).optional(),
      }),
    )
    .max(TRANSLATION_MAX_FIELDS),
});
export type TranslationProposeEnOutput = z.infer<typeof translationProposeEnOutputSchema>;

/**
 * Entrada neutra de la tarea (D2): no importa nada de los módulos de contenido. El `ref` es un
 * índice opaco (`c1`…`c25`) que el caso de uso traduce de vuelta al ítem; nunca viaja un id.
 */
export interface TranslationTaskField {
  readonly ref: string;
  /** Rótulo fijo del catálogo, p. ej. `experiencia.logros`. */
  readonly context: string;
  readonly kind: 'text' | 'list';
  readonly text?: string;
  readonly items?: readonly string[];
  /** Términos protegidos presentes en el original (D6). */
  readonly keep: readonly string[];
}

export interface TranslationTaskSource {
  readonly sample: 1 | 2;
  readonly fields: readonly TranslationTaskField[];
}

/** Forma que `buildInput` arma en `structured`: la usa `fakeOutput` para leerla de vuelta. */
const inputSchema = z.object({
  muestra: z.number(),
  campos: z.array(
    z.object({
      ref: z.string(),
      tipo: z.enum(['text', 'list']),
      texto: z.string().optional(),
      items: z.array(z.string()).optional(),
    }),
  ),
});

/** Salida de prueba (D13): determinista, derivada de los `ref` y los textos recibidos. */
function fakeOutput(structured: JsonValue): TranslationProposeEnOutput {
  const input = inputSchema.parse(structured);
  const prefix = input.muestra === 2 ? '[EN 2] ' : '[EN] ';
  return {
    campos: input.campos.map((campo) => {
      // La muestra 2 pierde las cifras solo en `c1`: así hay un `winner` y el resto empata.
      const strip = (value: string): string =>
        input.muestra === 2 && campo.ref === 'c1' ? value.replace(/\d/g, '') : value;
      return campo.tipo === 'list'
        ? { ref: campo.ref, items: (campo.items ?? []).map((item) => `${prefix}${strip(item)}`) }
        : { ref: campo.ref, texto: `${prefix}${strip(campo.texto ?? '')}` };
    }),
  };
}

function stringAt(record: unknown, ...path: string[]): string | undefined {
  let current: unknown = record;
  for (const key of path) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return typeof current === 'string' ? current : undefined;
}

function listAt(record: unknown, ...path: string[]): string[] | undefined {
  let current: unknown = record;
  for (const key of path) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return Array.isArray(current) && current.every((item) => typeof item === 'string')
    ? current
    : undefined;
}

/**
 * «Proponer el inglés de un campo» (change `add-ai-translation-assist`): traduce ES → EN los
 * campos que faltan, con Haiku 5.5. Lista blanca campo por campo y sin ids (D3); cada muestra tiene
 * su propia clave de caché porque `muestra` entra en la entrada (D5).
 */
export const translationProposeEnTask: AiTaskDefinition<
  TranslationTaskSource,
  TranslationProposeEnOutput
> = {
  id: TRANSLATION_PROPOSE_EN_TASK_ID,
  promptVersion: PROMPT_VERSION,
  promptSha256: PROMPT_SHA256,
  systemPrompt: loadPrompt(TRANSLATION_PROPOSE_EN_TASK_ID, PROMPT_VERSION, PROMPT_SHA256),
  model: 'claude-haiku-5-5',
  effort: 'low',
  thinking: 'off',
  maxTokens: 8192,
  cacheSystemPrompt: false,
  schemaVersion: 1,
  outputSchema: translationProposeEnOutputSchema,
  fakeExample: { campos: [{ ref: 'c1', texto: 'Technical leadership of the platform team.' }] },
  fakeOutput,
  sampleSource: (exampleCv) => {
    const experience = (exampleCv.experiences as unknown[] | undefined)?.[0];
    const summary = stringAt(experience, 'summary', 'es') ?? 'Liderazgo técnico de un equipo.';
    const highlights = listAt(experience, 'highlights', 'es') ?? [
      'Definí los estándares del equipo.',
    ];
    const headline =
      stringAt(exampleCv.profile, 'headline', 'es') ?? 'Ingeniera de Software Senior';
    return {
      sample: 1,
      fields: [
        { ref: 'c1', context: 'experiencia.resumen', kind: 'text', text: summary, keep: [] },
        { ref: 'c2', context: 'experiencia.logros', kind: 'list', items: highlights, keep: [] },
        { ref: 'c3', context: 'perfil.titular', kind: 'text', text: headline, keep: [] },
      ],
    };
  },
  buildInput: (source) => ({
    structured: {
      origen: 'es',
      destino: 'en',
      muestra: source.sample,
      campos: source.fields.map((field) => ({
        ref: field.ref,
        contexto: field.context,
        tipo: field.kind,
        ...(field.kind === 'list'
          ? { items: [...(field.items ?? [])] }
          : { texto: field.text ?? '' }),
        conservar: [...field.keep],
      })),
    },
    freeText: {},
  }),
};
