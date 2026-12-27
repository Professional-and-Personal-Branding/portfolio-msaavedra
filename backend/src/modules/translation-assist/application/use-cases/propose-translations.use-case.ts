import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../../shared/domain/errors';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { AI_TASK_RUNNER } from '../../../ai/application/ports/ai-support.ports';
import type {
  AiTaskError,
  AiTaskSuccess,
  AiTaskRunner,
} from '../../../ai/application/services/ai-task-runner';
import {
  TranslationProposeEnOutput,
  translationProposeEnTask,
} from '../../../ai/application/tasks/translation-propose-en.task';
import {
  AiBudgetExhaustedError,
  AiBusyError,
  AiDisabledError,
  AiInputTooLargeError,
  ForbiddenDataError,
} from '../../../ai/domain/errors/ai.errors';
import { AiRunFailedError } from '../../../ai/domain/errors/ai-run-failed.error';
import { microToUsd } from '../../../ai/domain/estimate-cost';
import { selectTranslation } from '../../domain/select-translation';
import {
  ResolvedTranslationItem,
  resolveTranslationItems,
  toTaskSource,
} from '../build-translation-source';
import { TranslationContentLoader } from '../translation-content.loader';
import {
  explainRunnerError,
  NothingToTranslateError,
  TranslationUnavailableError,
} from '../translation-errors';
import {
  TranslationProposalItem,
  TranslationProposalOutput,
  TranslationRequestItem,
  TranslationSampleRun,
  TranslationTargetLocale,
} from '../translation-assist.output';
import { validateRequestItems } from '../validate-request-items';

export interface ProposeTranslationsInput {
  readonly targetLocale: TranslationTargetLocale;
  readonly items: readonly TranslationRequestItem[];
  /** «Regenerar»: las dos muestras ignoran la caché (D5). */
  readonly regenerate?: boolean;
  readonly signal?: AbortSignal;
}

type SampleResult = Result<AiTaskSuccess<TranslationProposeEnOutput>, AiTaskError>;
type SampleNumber = 1 | 2;

/** Cómo se llama en la respuesta cada error del runner que no dejó una corrida. */
function failureKindOf(error: AiTaskError): string {
  if (error instanceof AiBudgetExhaustedError) return 'BudgetExhausted';
  if (error instanceof AiBusyError) return 'Busy';
  if (error instanceof AiInputTooLargeError) return 'InputTooLarge';
  if (error instanceof ForbiddenDataError) return 'ForbiddenData';
  if (error instanceof AiDisabledError) return 'Disabled';
  if (error instanceof AiRunFailedError) return error.failureKind;
  return 'Unknown';
}

/**
 * Propone el inglés de los campos que faltan (D7 y D9 de `add-ai-translation-assist`): lee lo
 * guardado, corre la tarea dos veces (muestras 1 y 2, cada una con su reserva del peor caso) y elige
 * por campo con el juez determinístico. Devuelve propuestas y no escribe nada: aplicar es una acción
 * del owner por las rutas de escritura existentes.
 */
@Injectable()
export class ProposeTranslationsUseCase {
  constructor(
    @Inject(AI_TASK_RUNNER) private readonly runner: AiTaskRunner,
    private readonly loader: TranslationContentLoader,
  ) {}

  async execute(
    input: ProposeTranslationsInput,
  ): Promise<Result<TranslationProposalOutput, DomainError>> {
    const invalid = validateRequestItems(input.items);
    if (invalid) return fail(invalid);
    if (!this.runner.enabled) return fail(new AiDisabledError());

    const content = await this.loader.load();
    const { items, skipped } = resolveTranslationItems(content, input.items);
    if (items.length === 0) return fail(new NothingToTranslateError());

    const [one, two] = await this.runSamples(items, input);

    const results: ReadonlyArray<readonly [SampleNumber, SampleResult]> = [
      [1, one],
      [2, two],
    ];
    const samples = results.map(([sample, result]) => this.sampleRun(sample, result));
    const reachedProvider = results.some(([, result]) =>
      result.ok
        ? true
        : result.error instanceof AiRunFailedError && result.error.reservedMicroUsd > 0,
    );
    if (!reachedProvider) return fail(this.firstError(results, items));

    const output = (result: SampleResult): TranslationProposeEnOutput | undefined =>
      result.ok ? result.value.output : undefined;
    const outputs: Record<SampleNumber, TranslationProposeEnOutput | undefined> = {
      1: output(one),
      2: output(two),
    };

    return ok({
      targetLocale: input.targetLocale,
      samples,
      items: items.map((item) => this.proposalItem(item, outputs)),
      skipped,
      costUsd: microToUsd(results.reduce((sum, [, result]) => sum + this.costOf(result), 0)),
    });
  }

  /**
   * Las dos muestras en paralelo con la misma `signal`. Una que no consigue lugar en el semáforo se
   * reintenta una sola vez cuando la otra terminó: no hubo reserva ni llamada facturable (D7).
   */
  private async runSamples(
    items: readonly ResolvedTranslationItem[],
    input: ProposeTranslationsInput,
  ): Promise<[SampleResult, SampleResult]> {
    const options = {
      bypassCache: input.regenerate === true,
      ...(input.signal ? { signal: input.signal } : {}),
    };
    const run = (sample: SampleNumber): Promise<SampleResult> =>
      this.runner.run(translationProposeEnTask, toTaskSource(items, sample), options);
    const retryIfBusy = async (
      sample: SampleNumber,
      result: SampleResult,
    ): Promise<SampleResult> =>
      !result.ok && result.error instanceof AiBusyError ? run(sample) : result;

    const [first, second] = await Promise.all([run(1), run(2)]);
    return [await retryIfBusy(1, first), await retryIfBusy(2, second)];
  }

  private sampleRun(sample: SampleNumber, result: SampleResult): TranslationSampleRun {
    if (result.ok) {
      const status = result.value.run.status;
      return {
        sample,
        aiRunId: result.value.run.id,
        status,
        cached: status === 'CACHED',
        failureKind: null,
        failureMessage: null,
      };
    }
    const error = result.error;
    return {
      sample,
      aiRunId: error instanceof AiRunFailedError ? error.runId : null,
      status: error instanceof AiRunFailedError ? error.status : 'BLOCKED',
      cached: false,
      failureKind: failureKindOf(error),
      failureMessage: error.message,
    };
  }

  private costOf(result: SampleResult): number {
    if (result.ok) return result.value.run.props.costMicroUsd ?? 0;
    return result.error instanceof AiRunFailedError ? result.error.costMicroUsd : 0;
  }

  /** Sin reserva en ninguna muestra: el error del runner (D7), con el campo nombrado si es de datos. */
  private firstError(
    results: ReadonlyArray<readonly [SampleNumber, SampleResult]>,
    items: readonly ResolvedTranslationItem[],
  ): DomainError {
    const errors = results.flatMap(([, result]) => (result.ok ? [] : [result.error]));
    const [first] = errors;
    const busy = errors.find((error) => error instanceof AiBusyError);
    const chosen = busy ?? first;
    if (chosen instanceof AiRunFailedError) {
      return new TranslationUnavailableError(
        `No se pudo proponer la traducción: ${chosen.message}`,
      );
    }
    return explainRunnerError(chosen, items);
  }

  private proposalItem(
    item: ResolvedTranslationItem,
    outputs: Record<SampleNumber, TranslationProposeEnOutput | undefined>,
  ): TranslationProposalItem {
    const valueOf = (sample: SampleNumber) => {
      const field = outputs[sample]?.campos.find((campo) => campo.ref === item.ref);
      return item.kind === 'list' ? field?.items : field?.texto;
    };
    const selection = selectTranslation(
      item.source,
      [
        { sample: 1, value: valueOf(1) },
        { sample: 2, value: valueOf(2) },
      ],
      item.keep,
    );
    return {
      entity: item.entity,
      id: item.id,
      field: item.field,
      kind: item.kind,
      label: item.label,
      name: item.name,
      source: item.source,
      outcome: selection.outcome,
      candidates: selection.candidates,
    };
  }
}
