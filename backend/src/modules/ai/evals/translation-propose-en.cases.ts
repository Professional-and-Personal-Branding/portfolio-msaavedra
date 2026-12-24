import {
  TranslationProposeEnOutput,
  TranslationTaskField,
  TranslationTaskSource,
  translationProposeEnTask,
} from '../application/tasks/translation-propose-en.task';
import {
  judgeCandidate,
  TranslationValue,
} from '../../translation-assist/domain/translation-judge';
import { defineEvalSuite } from './eval-harness';

/**
 * Evals de la traducción ES a EN (add-ai-translation-assist, D16). Entradas ficticias del CV de
 * ejemplo, sin datos de nadie. Cada caso exige lo mismo que el juez de la app: que la propuesta
 * conserve las cifras y los términos protegidos y tenga una forma razonable. Umbral 1 en la primera
 * corrida; se sube o se baja con la medición real del dueño (no hay clave en el repo).
 */
const field = (
  ref: string,
  context: string,
  value: string | string[],
  keep: string[],
): TranslationTaskField =>
  typeof value === 'string'
    ? { ref, context, kind: 'text', text: value, keep }
    : { ref, context, kind: 'list', items: value, keep };

const sourceOf = (field_: TranslationTaskField): TranslationValue =>
  field_.kind === 'list' ? [...(field_.items ?? [])] : (field_.text ?? '');

/** Problemas de la salida contra el juez determinístico, campo por campo. */
function validate(source: TranslationTaskSource, output: TranslationProposeEnOutput): string[] {
  const issues: string[] = [];
  if (output.campos.length !== source.fields.length) {
    issues.push(`se esperaban ${source.fields.length} campos y vinieron ${output.campos.length}`);
  }
  for (const input of source.fields) {
    const proposed = output.campos.find((campo) => campo.ref === input.ref);
    const candidate = input.kind === 'list' ? proposed?.items : proposed?.texto;
    const checks = judgeCandidate(sourceOf(input), candidate, input.keep);
    const named = [
      ['present', checks.present],
      ['figures', checks.figures],
      ['terms', checks.terms],
      ['shape', checks.shape],
    ] as const;
    for (const [name, check] of named) {
      if (!check.ok) {
        issues.push(`${input.ref}: ${name} (${[...check.detail, ...check.extra].join(', ')})`);
      }
    }
  }
  return issues;
}

const evalCase = (id: string, source: TranslationTaskSource) => ({
  id,
  source,
  expect: 'output' as const,
  validate: (output: TranslationProposeEnOutput) => validate(source, output),
});

export const RESUMEN_CON_CIFRAS: TranslationTaskSource = {
  sample: 1,
  fields: [
    field(
      'c1',
      'experiencia.resumen',
      'Liderazgo técnico de un equipo de seis personas que mantiene la plataforma de pagos desde 2019: microservicios en Java 21 y Spring Boot, mensajería con Kafka y entrega continua.',
      ['Java 21', 'Spring Boot', 'Kafka'],
    ),
  ],
};

export const LOGROS_LISTA: TranslationTaskSource = {
  sample: 1,
  fields: [
    field(
      'c1',
      'experiencia.logros',
      [
        'Definí los estándares de código y revisión del equipo y reduje el tiempo de ciclo un 30 %.',
        'Rediseñé el flujo de conciliación con eventos y eliminé un cuello de botella nocturno.',
        'Acompañé la carrera de tres desarrolladores hacia roles senior.',
      ],
      [],
    ),
  ],
};

export const TERMINOS_PROTEGIDOS: TranslationTaskSource = {
  sample: 1,
  fields: [
    field(
      'c1',
      'experiencia.resumen',
      'Plataforma de entrega continua con GitHub Actions, Terraform y Kubernetes para diez equipos de producto.',
      ['GitHub Actions', 'Terraform', 'Kubernetes'],
    ),
  ],
};

export const PERFIL_Y_DISPONIBILIDAD: TranslationTaskSource = {
  sample: 1,
  fields: [
    field(
      'c1',
      'perfil.titular',
      'Ingeniera de Software Senior · Backend, Cloud y Liderazgo técnico',
      [],
    ),
    field(
      'c2',
      'perfil.disponibilidad.modalidad',
      'Remoto o híbrido, con base en Buenos Aires',
      [],
    ),
  ],
};

export const MAX_TOKENS: TranslationTaskSource = {
  sample: 1,
  fields: [
    field(
      'c1',
      'experiencia.resumen',
      'Servicios de seguimiento de envíos y facturación: API REST en Spring Boot, colas y trabajos programados.',
      ['Spring Boot'],
    ),
  ],
};

export const translationProposeEnEvalSuite = defineEvalSuite({
  task: translationProposeEnTask,
  threshold: 1,
  cases: [
    evalCase('resumen-con-cifras', RESUMEN_CON_CIFRAS),
    evalCase('logros-lista', LOGROS_LISTA),
    evalCase('terminos-protegidos', TERMINOS_PROTEGIDOS),
    evalCase('perfil-y-disponibilidad', PERFIL_Y_DISPONIBILIDAD),
    { id: 'max-tokens', source: MAX_TOKENS, expect: 'Truncated' as const },
  ],
});
