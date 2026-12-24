import { fail, ok, Result } from '../../../../shared/domain/result';
import { DomainError, ValidationError } from '../../../../shared/domain/errors';
import {
  AiBudgetExhaustedError,
  AiBusyError,
  AiDisabledError,
  ForbiddenDataError,
} from '../../../ai/domain/errors/ai.errors';
import { AiRunFailedError } from '../../../ai/domain/errors/ai-run-failed.error';
import type { AiTaskRunner } from '../../../ai/application/services/ai-task-runner';
import type { GetAiUsageUseCase } from '../../../ai/application/use-cases/get-ai-usage.use-case';
import {
  TranslationProposeEnOutput,
  TranslationTaskSource,
} from '../../../ai/application/tasks/translation-propose-en.task';
import type { TranslationContent } from '../translation-content.loader';
import { TranslationContentLoader } from '../translation-content.loader';
import { EstimateTranslationProposalUseCase } from './estimate-translation-proposal.use-case';
import { ProposeTranslationsUseCase } from './propose-translations.use-case';

function stub<T>(fields: Record<string, unknown>): T {
  return fields as unknown as T;
}

const experience = (id: string, summary: string) =>
  stub<TranslationContent['experiences'][number]>({
    id,
    company: 'Acme Pagos',
    role: { es: 'Tech Lead', en: 'Tech Lead' },
    summary: { es: summary, en: '' },
    highlights: { es: ['Migré a Kubernetes en 2020'], en: [] },
    technologies: ['Kubernetes'],
    tags: [],
  });

const content = (
  summary = 'Lideré 30 personas con CI/CD desde 2019 en Acme Pagos.',
): TranslationContent => ({
  profile: null,
  experiences: [experience('e1', summary), experience('e2', 'Otro resumen de 40 personas.')],
  skillCategories: [],
  education: [],
  certifications: [],
  projects: [],
  repositories: [],
  socialLinks: [],
  curatedProfiles: [],
});

/** Cargador que cuenta las lecturas; es la única forma de saber que se leyó una vez. */
function loaderOf(data: TranslationContent) {
  const load = jest.fn(() => Promise.resolve(data));
  return { load, loader: { load } as unknown as TranslationContentLoader };
}

const usage = (remainingUsd = 9.5) =>
  ({ execute: jest.fn(() => Promise.resolve({ remainingUsd })) }) as unknown as GetAiUsageUseCase;

const output = (prefix: string, ref = 'c1'): TranslationProposeEnOutput => ({
  campos: [{ ref, texto: `${prefix} Led 30 people with CI/CD since 2019 at Acme Pagos.` }],
});

type RunResult = Result<
  {
    output: TranslationProposeEnOutput;
    run: { id: string; status: string; props: { costMicroUsd: number | null } };
  },
  AiDisabledError | AiBudgetExhaustedError | AiBusyError | ForbiddenDataError | AiRunFailedError
>;

const success = (out: TranslationProposeEnOutput, cost = 400, status = 'SUCCEEDED'): RunResult =>
  ok({
    output: out,
    run: { id: `run-${out.campos[0]?.ref}-${cost}`, status, props: { costMicroUsd: cost } },
  });

interface RunOptions {
  readonly bypassCache?: boolean;
  readonly signal?: AbortSignal;
}
type EstimateResult = Result<{ cached: boolean; reservationMicroUsd: number }, DomainError>;

function runnerOf(
  handlers: {
    run?: (source: TranslationTaskSource) => Promise<RunResult> | RunResult;
    enabled?: boolean;
  } = {},
) {
  const sources: TranslationTaskSource[] = [];
  const run = jest.fn((_task: unknown, source: TranslationTaskSource, _options?: RunOptions) => {
    sources.push(source);
    return Promise.resolve(
      handlers.run
        ? handlers.run(source)
        : success(output(source.sample === 1 ? '[EN]' : '[EN 2]')),
    );
  });
  const estimate = jest.fn(
    (_task: unknown, source: TranslationTaskSource): Promise<EstimateResult> =>
      Promise.resolve(
        ok({ cached: false, reservationMicroUsd: source.sample === 1 ? 5_000 : 5_200 }),
      ),
  );
  const runner = { run, estimate, enabled: handlers.enabled ?? true } as unknown as AiTaskRunner;
  return { runner, run, estimate, sources };
}

const items = [{ entity: 'experience' as const, id: 'e1', field: 'summary' }];

describe('EstimateTranslationProposalUseCase', () => {
  it('con 3 ítems hace una sola lectura por repositorio (una carga) y estima las dos muestras', async () => {
    const { loader, load } = loaderOf(content());
    const { runner, estimate } = runnerOf();
    const useCase = new EstimateTranslationProposalUseCase(runner, loader, usage());
    const result = await useCase.execute({
      targetLocale: 'en',
      items: [
        ...items,
        { entity: 'experience', id: 'e1', field: 'highlights' },
        { entity: 'experience', id: 'e2', field: 'summary' },
      ],
    });
    expect(result.ok).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    expect(estimate).toHaveBeenCalledTimes(2);
    if (!result.ok) return;
    expect(result.value.items).toHaveLength(3);
    expect(result.value.samples).toBe(2);
  });

  it('maxUsd es la suma de las dos reservas y fits compara con lo que queda', async () => {
    const { loader } = loaderOf(content());
    const { runner } = runnerOf();
    const ok1 = await new EstimateTranslationProposalUseCase(runner, loader, usage(1)).execute({
      targetLocale: 'en',
      items,
    });
    expect(ok1.ok && [ok1.value.maxUsd, ok1.value.remainingUsd, ok1.value.fits]).toEqual([
      0.0102,
      1,
      true,
    ]);
    const tight = await new EstimateTranslationProposalUseCase(
      runner,
      loader,
      usage(0.005),
    ).execute({
      targetLocale: 'en',
      items,
    });
    expect(tight.ok && tight.value.fits).toBe(false);
  });

  it('con caché en las dos muestras: cachedSamples 2 y maxUsd 0', async () => {
    const { loader } = loaderOf(content());
    const { runner, estimate } = runnerOf();
    estimate.mockResolvedValue(ok({ cached: true, reservationMicroUsd: 0 }));
    const result = await new EstimateTranslationProposalUseCase(runner, loader, usage()).execute({
      targetLocale: 'en',
      items,
    });
    expect(result.ok && [result.value.cachedSamples, result.value.maxUsd]).toEqual([2, 0]);
  });

  it('sin ítems válidos responde 422 y no estima', async () => {
    const { loader } = loaderOf(content());
    const { runner, estimate } = runnerOf();
    const result = await new EstimateTranslationProposalUseCase(runner, loader, usage()).execute({
      targetLocale: 'en',
      items: [{ entity: 'experience', id: 'e1', field: 'role' }],
    });
    expect(!result.ok && result.error.code).toBe('TRANSLATION_NOTHING_TO_PROPOSE');
    expect(estimate).not.toHaveBeenCalled();
  });

  it('con la IA apagada responde eso antes de leer nada', async () => {
    const { loader, load } = loaderOf(content());
    const { runner } = runnerOf({ enabled: false });
    const result = await new EstimateTranslationProposalUseCase(runner, loader, usage()).execute({
      targetLocale: 'en',
      items,
    });
    expect(!result.ok && result.error.code).toBe('AI_DISABLED');
    expect(load).not.toHaveBeenCalled();
  });

  it('valida la cantidad de ítems y el catálogo con un 400', async () => {
    const { loader } = loaderOf(content());
    const useCase = new EstimateTranslationProposalUseCase(runnerOf().runner, loader, usage());
    const many = Array.from({ length: 26 }, () => items[0]);
    const tooMany = await useCase.execute({ targetLocale: 'en', items: many });
    expect(!tooMany.ok && tooMany.error).toBeInstanceOf(ValidationError);
    const wrong = await useCase.execute({
      targetLocale: 'en',
      items: [{ entity: 'experience', id: 'e1', field: 'company' }],
    });
    expect(!wrong.ok && wrong.error).toBeInstanceOf(ValidationError);
  });

  it('un dato prohibido nombra el campo y no incluye el valor', async () => {
    const { loader } = loaderOf(content('Escribime a persona@ejemplo.test por dudas.'));
    const { runner, estimate } = runnerOf();
    estimate.mockResolvedValue(
      fail(new ForbiddenDataError('dirección de email en structured.campos[0].texto')),
    );
    const result = await new EstimateTranslationProposalUseCase(runner, loader, usage()).execute({
      targetLocale: 'en',
      items,
    });
    expect(!result.ok && result.error.message).toBe(
      'El texto de Experiencias · Resumen contiene un dato que no puede salir (dirección de email)',
    );
  });
});

describe('ProposeTranslationsUseCase', () => {
  it('doble reserva: dos corridas con muestra 1 y 2 en paralelo con la misma signal', async () => {
    const { loader } = loaderOf(content());
    const { runner, run } = runnerOf();
    const signal = new AbortController().signal;
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
      signal,
    });
    expect(result.ok).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls.map((call) => call[1].sample)).toEqual([1, 2]);
    for (const call of run.mock.calls) expect(call[2]?.signal).toBe(signal);
    if (!result.ok) return;
    expect(result.value.samples.map((s) => [s.sample, s.status, s.cached])).toEqual([
      [1, 'SUCCEEDED', false],
      [2, 'SUCCEEDED', false],
    ]);
    expect(result.value.costUsd).toBeCloseTo(0.0008, 6);
  });

  it('arma el ítem con el original, la ganadora y los avisos del juez', async () => {
    const { loader } = loaderOf(content());
    const { runner } = runnerOf({
      run: (source) =>
        success(
          source.sample === 1
            ? output('[EN]')
            : { campos: [{ ref: 'c1', texto: '[EN 2] Led people with CI/CD at Acme Pagos.' }] },
        ),
    });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [item] = result.value.items;
    expect(item.source).toBe('Lideré 30 personas con CI/CD desde 2019 en Acme Pagos.');
    expect(item.outcome).toBe('winner');
    expect(item.candidates.filter((c) => c.selected).map((c) => c.sample)).toEqual([1]);
    expect(item.label).toBe('Experiencias · Resumen');
  });

  it('segunda muestra sin tope: 201 con la otra como single y el motivo en samples', async () => {
    const { loader } = loaderOf(content());
    const { runner } = runnerOf({
      run: (source) =>
        source.sample === 1 ? success(output('[EN]')) : fail(AiBudgetExhaustedError.cap()),
    });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.items[0].outcome).toBe('single');
    expect(result.value.samples[1]).toMatchObject({
      sample: 2,
      status: 'BLOCKED',
      failureKind: 'BudgetExhausted',
      aiRunId: null,
    });
  });

  it('tope agotado en las dos: el error del runner, sin propuesta', async () => {
    const { loader } = loaderOf(content());
    const { runner } = runnerOf({ run: () => fail(AiBudgetExhaustedError.cap()) });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(!result.ok && result.error.message).toBe('Se alcanzó el tope de IA del mes');
  });

  it('ocupada: la muestra sin lugar se reintenta una vez y quedan exactamente dos corridas exitosas', async () => {
    const { loader } = loaderOf(content());
    let busyOnce = true;
    const { runner, run } = runnerOf({
      run: (source) => {
        if (source.sample === 2 && busyOnce) {
          busyOnce = false;
          return fail(new AiBusyError());
        }
        return success(output(source.sample === 1 ? '[EN]' : '[EN 2]'));
      },
    });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(run).toHaveBeenCalledTimes(3);
    expect(result.ok && result.value.samples.map((s) => s.status)).toEqual([
      'SUCCEEDED',
      'SUCCEEDED',
    ]);
  });

  it('ocupada en las dos tras el reintento: 503 (AiBusyError)', async () => {
    const { loader } = loaderOf(content());
    const { runner } = runnerOf({ run: () => fail(new AiBusyError()) });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(!result.ok && result.error.code).toBe('AI_BUSY');
  });

  it('un fallo con reserva (truncado) deja la propuesta en 201 con el motivo y el costo', async () => {
    const { loader } = loaderOf(content());
    const { runner } = runnerOf({
      run: (source) =>
        source.sample === 1
          ? success(output('[EN]'))
          : fail(new AiRunFailedError('run-x', 'FAILED', 'Truncated', 'se cortó', 300, 5000)),
    });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.samples[1]).toMatchObject({
      status: 'FAILED',
      failureKind: 'Truncated',
      aiRunId: 'run-x',
    });
    expect(result.value.costUsd).toBeCloseTo(0.0007, 6);
  });

  it('un fallo antes de reservar en las dos no es una propuesta: error 422', async () => {
    const { loader } = loaderOf(content());
    const { runner } = runnerOf({
      run: () => fail(new AiRunFailedError('run-y', 'FAILED', 'Transient', 'HTTP 503', 0, 0)),
    });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(!result.ok && result.error.code).toBe('TRANSLATION_UNAVAILABLE');
  });

  it('email en un resumen: el mensaje nombra «Experiencias · Resumen» y no incluye la dirección', async () => {
    const { loader } = loaderOf(content('Escribime a persona@ejemplo.test por dudas.'));
    const { runner } = runnerOf({
      run: () => fail(new ForbiddenDataError('dirección de email en structured.campos[0].texto')),
    });
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
    });
    expect(!result.ok && result.error.message).toContain('Experiencias · Resumen');
    expect(!result.ok && result.error.message).not.toContain('persona@ejemplo.test');
  });

  it('regenerate pasa a bypassCache en las dos muestras', async () => {
    const { loader } = loaderOf(content());
    const { runner, run } = runnerOf();
    await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items,
      regenerate: true,
    });
    for (const call of run.mock.calls) {
      expect(call[2]?.bypassCache).toBe(true);
    }
  });

  it('sin ítems pendientes responde 422 y no llama al runner', async () => {
    const { loader } = loaderOf(content());
    const { runner, run } = runnerOf();
    const result = await new ProposeTranslationsUseCase(runner, loader).execute({
      targetLocale: 'en',
      items: [{ entity: 'experience', id: 'e1', field: 'role' }],
    });
    expect(!result.ok && result.error.code).toBe('TRANSLATION_NOTHING_TO_PROPOSE');
    expect(run).not.toHaveBeenCalled();
  });
});
