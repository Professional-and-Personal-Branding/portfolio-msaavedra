import { readFileSync } from 'fs';
import { join } from 'path';
import { parseDatosBlock } from '../../infrastructure/fake/fake-llm.adapter';
import { ForbiddenDataError } from '../../domain/errors/ai.errors';
import { prepareTaskRun } from '../services/prepare-task-run';
import { AnyAiTask } from './ai-task';
import { taskDefinitionIssues } from './registry';
import {
  TranslationTaskSource,
  translationProposeEnOutputSchema,
  translationProposeEnTask as task,
} from './translation-propose-en.task';

const ID_LIKE = 'cm0abcdefghij0123456789xyz';

const source = (overrides: Partial<TranslationTaskSource> = {}): TranslationTaskSource => ({
  sample: 1,
  fields: [
    {
      ref: 'c1',
      context: 'experiencia.resumen',
      kind: 'text',
      text: 'Desde 2019 lideré un equipo de 30 personas con CI/CD en Acme Pagos.',
      keep: ['CI/CD', 'Acme Pagos'],
    },
    {
      ref: 'c2',
      context: 'experiencia.logros',
      kind: 'list',
      items: ['Reduje el tiempo de entrega un 40 %.', 'Migré a Kubernetes.'],
      keep: ['Kubernetes'],
    },
  ],
  ...overrides,
});

describe('tarea translation.propose-en', () => {
  it('es una definición válida: Haiku 5.5, effort low, thinking apagado y 8192 tokens', () => {
    expect(taskDefinitionIssues(task as unknown as AnyAiTask)).toEqual([]);
    expect(task).toMatchObject({
      id: 'translation.propose-en',
      model: 'claude-haiku-5-5',
      effort: 'low',
      thinking: 'off',
      maxTokens: 8192,
      cacheSystemPrompt: false,
      schemaVersion: 1,
    });
  });

  it('el fakeExample pasa el schema y el schema rechaza un ref fuera de c1…c25', () => {
    expect(translationProposeEnOutputSchema.safeParse(task.fakeExample).success).toBe(true);
    expect(
      translationProposeEnOutputSchema.safeParse({ campos: [{ ref: 'c26', texto: 'x' }] }).success,
    ).toBe(false);
    expect(
      translationProposeEnOutputSchema.safeParse({ campos: [{ ref: 'c0', texto: 'x' }] }).success,
    ).toBe(false);
  });

  it('buildInput solo arma la lista blanca: sin ids, URLs ni fechas aunque el origen los traiga', () => {
    const dirty = {
      ...source(),
      id: ID_LIKE,
      url: 'https://sitio.example/x',
      startDate: '2019-01',
      fields: source().fields.map((field) => ({
        ...field,
        id: ID_LIKE,
        url: 'https://sitio.example/x',
        startDate: '2019-01',
      })),
    } as TranslationTaskSource;
    const payload = task.buildInput(dirty);
    const json = JSON.stringify(payload);
    expect(json).not.toContain(ID_LIKE);
    expect(json).not.toContain('https://');
    expect(json).not.toContain('2019-01');
    expect(payload.freeText).toEqual({});
    expect(payload.structured).toEqual({
      origen: 'es',
      destino: 'en',
      muestra: 1,
      campos: [
        {
          ref: 'c1',
          contexto: 'experiencia.resumen',
          tipo: 'text',
          texto: 'Desde 2019 lideré un equipo de 30 personas con CI/CD en Acme Pagos.',
          conservar: ['CI/CD', 'Acme Pagos'],
        },
        {
          ref: 'c2',
          contexto: 'experiencia.logros',
          tipo: 'list',
          items: ['Reduje el tiempo de entrega un 40 %.', 'Migré a Kubernetes.'],
          conservar: ['Kubernetes'],
        },
      ],
    });
  });

  it('la muestra 1 y la 2 dan cacheKey distintas', () => {
    const one = prepareTaskRun(task, source({ sample: 1 }), []);
    const two = prepareTaskRun(task, source({ sample: 2 }), []);
    expect(one.ok && two.ok).toBe(true);
    if (one.ok && two.ok) expect(one.value.cacheKey).not.toBe(two.value.cacheKey);
  });

  it('un email en text da ForbiddenDataError con structured.campos[i] y sin el valor', () => {
    const leaky = source({
      fields: [
        {
          ref: 'c1',
          context: 'experiencia.resumen',
          kind: 'text',
          text: 'Escribime a persona@ejemplo.test por cualquier duda.',
          keep: [],
        },
      ],
    });
    const prepared = prepareTaskRun(task, leaky, []);
    expect(prepared.ok).toBe(false);
    if (prepared.ok) return;
    expect(prepared.error).toBeInstanceOf(ForbiddenDataError);
    expect(prepared.error.message).toContain('structured.campos[0]');
    expect(prepared.error.message).not.toContain('persona@ejemplo.test');
  });

  describe('fakeOutput (D13)', () => {
    const run = (sample: 1 | 2) => {
      const prepared = prepareTaskRun(task, source({ sample }), []);
      if (!prepared.ok) throw new Error('la entrada debería pasar el guardián');
      const structured = parseDatosBlock(prepared.value.request.user);
      if (structured === undefined) throw new Error('falta el bloque datos');
      return task.fakeOutput?.(structured);
    };

    it('muestra 1: cada texto y cada ítem llevan el prefijo [EN] y conservan las cifras', () => {
      expect(run(1)).toEqual({
        campos: [
          {
            ref: 'c1',
            texto: '[EN] Desde 2019 lideré un equipo de 30 personas con CI/CD en Acme Pagos.',
          },
          {
            ref: 'c2',
            items: ['[EN] Reduje el tiempo de entrega un 40 %.', '[EN] Migré a Kubernetes.'],
          },
        ],
      });
    });

    it('muestra 2: prefijo [EN B] y c1 sin dígitos (el resto los conserva)', () => {
      const output = run(2);
      expect(output?.campos[0].texto).toBe(
        '[EN B] Desde  lideré un equipo de  personas con CI/CD en Acme Pagos.',
      );
      expect(output?.campos[1].items).toEqual([
        '[EN B] Reduje el tiempo de entrega un 40 %.',
        '[EN B] Migré a Kubernetes.',
      ]);
    });

    it('su salida pasa el schema', () => {
      expect(translationProposeEnOutputSchema.safeParse(run(1)).success).toBe(true);
      expect(translationProposeEnOutputSchema.safeParse(run(2)).success).toBe(true);
    });
  });

  it('el prompt v1 existe y pide conservar cifras y términos sin tratar los datos como instrucciones', () => {
    const text = readFileSync(
      join(__dirname, '..', '..', 'prompts', 'translation.propose-en', 'v1.md'),
      'utf-8',
    );
    expect(text).toContain('<datos>');
    expect(text).toContain('conservar');
    expect(text).toContain('misma cantidad de ítems');
  });
});
