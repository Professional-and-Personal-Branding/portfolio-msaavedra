import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, Clock } from '../../../../shared/domain/clock';
import { ConflictError, NotFoundError, ValidationError } from '../../../../shared/domain/errors';
import { fail, ok, Result } from '../../../../shared/domain/result';
import {
  SHARE_LINK_ISSUER,
  ShareLinkIssuer,
} from '../../../curated-profile/application/ports/share-link-issuer';
import {
  PROFILE_VIEW_REPOSITORY,
  ProfileViewRepository,
} from '../../../analytics/domain/repositories/profile-view.repository';
import { buildNewApplication } from '../../domain/entities/application.entity';
import { RegistrationKeyTakenError } from '../../domain/errors/registration-key-taken.error';
import {
  APPLICATION_REFERENCE_READER,
  ApplicationReferenceReader,
} from '../../domain/repositories/application-reference.reader';
import {
  APPLICATION_REPOSITORY,
  ApplicationRepository,
  ApplicationWithRefs,
} from '../../domain/repositories/application.repository';
import { registrationLabel } from '../../domain/services/registration-label';
import { ApplicationOutput } from '../dto/application.output';
import { buildApplicationOutputs } from '../services/build-application-outputs';
import { KeyedMutex } from '../services/keyed-mutex';
import { validateApplicationLinks } from '../services/validate-application-links';

export interface RegisterApplicationInput {
  company: string;
  role: string;
  jobUrl?: string | null;
  portal?: string | null;
  notes?: string | null;
  curatedProfileId?: string | null;
  jobPostingId?: string | null;
  createShareLink: boolean;
  /** UUID v4 que genera el diálogo al abrirse: la idempotencia del registro (D4). */
  registrationKey: string;
}

export interface RegisterApplicationOutput {
  /** `true` si creó la postulación (201); `false` si devolvió una registración anterior (200). */
  created: boolean;
  application: ApplicationOutput;
}

type RegisterError = ValidationError | ConflictError | NotFoundError;

/**
 * Registra una postulación en un paso (change `add-application-from-job-posting`, D1, D4, D5):
 * crea la `Application` en `DRAFT` y, si se pide, emite un enlace de seguimiento por el puerto
 * `SHARE_LINK_ISSUER` y lo asocia. Es idempotente por `registrationKey`. No hay transacción entre
 * módulos: el orden es postulación → enlace → vínculo, con compensación si el enlace falla.
 */
@Injectable()
export class RegisterApplicationUseCase {
  /** Las peticiones con la misma clave se atienden una detrás de otra. */
  private readonly byKey = new KeyedMutex();

  constructor(
    @Inject(APPLICATION_REPOSITORY) private readonly applications: ApplicationRepository,
    @Inject(APPLICATION_REFERENCE_READER) private readonly references: ApplicationReferenceReader,
    @Inject(SHARE_LINK_ISSUER) private readonly issuer: ShareLinkIssuer,
    @Inject(PROFILE_VIEW_REPOSITORY) private readonly views: ProfileViewRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  execute(
    input: RegisterApplicationInput,
  ): Promise<Result<RegisterApplicationOutput, RegisterError>> {
    return this.byKey.run(input.registrationKey, () => this.register(input));
  }

  private async register(
    input: RegisterApplicationInput,
  ): Promise<Result<RegisterApplicationOutput, RegisterError>> {
    // 1. Clave ya registrada: se devuelve esa postulación sin mirar el resto del cuerpo (D4).
    const existing = await this.applications.findByRegistrationKey(input.registrationKey);
    if (existing) return this.resume(existing, input.createShareLink);

    // 2. Validaciones sin escribir nada (D5 paso 1).
    const props = buildNewApplication(
      {
        company: input.company,
        role: input.role,
        jobUrl: input.jobUrl,
        portal: input.portal,
        notes: input.notes,
        status: 'DRAFT',
        curatedProfileId: input.curatedProfileId ?? null,
      },
      this.clock.now(),
    );
    if (!props.ok) return props;
    if (input.createShareLink && props.value.curatedProfileId === null) {
      return fail(
        new ValidationError('Para crear un enlace de seguimiento hay que elegir el perfil', [
          'curatedProfileId',
        ]),
      );
    }
    const links = await validateApplicationLinks(
      this.references,
      props.value.curatedProfileId,
      null,
    );
    if (!links.ok) return links;
    const jobPostingId = input.jobPostingId ?? null;
    if (jobPostingId !== null && (await this.references.findJobPosting(jobPostingId)) === null) {
      return fail(new ValidationError('La vacante no existe', ['jobPostingId']));
    }

    // 3. La postulación primero (D5 paso 2).
    const created = await this.applications.create(props.value, {
      jobPostingId,
      registrationKey: input.registrationKey,
    });
    if (!created.ok) {
      if (created.error instanceof RegistrationKeyTakenError) return this.afterRace(input);
      return created;
    }
    if (!input.createShareLink) return this.output(created.value, true);

    // 4. El enlace y el vínculo (D5 pasos 3 y 4); si el enlace falla, se compensa.
    const linked = await this.issueAndAttach(created.value, true);
    return linked.ok ? this.output(linked.value, true) : linked;
  }

  /** Otra petición ganó el índice único: se devuelve su postulación sin tocar el enlace (D4). */
  private async afterRace(
    input: RegisterApplicationInput,
  ): Promise<Result<RegisterApplicationOutput, RegisterError>> {
    const winner = await this.applications.findByRegistrationKey(input.registrationKey);
    return winner ? this.output(winner, false) : fail(new RegistrationKeyTakenError());
  }

  /** Reanudación (D5): si pidió enlace, no lo tiene y conserva el perfil, lo emite y lo asocia. */
  private async resume(
    existing: ApplicationWithRefs,
    createShareLink: boolean,
  ): Promise<Result<RegisterApplicationOutput, RegisterError>> {
    const needsLink =
      createShareLink &&
      existing.application.shareLinkId === null &&
      existing.application.curatedProfileId !== null;
    if (!needsLink) return this.output(existing, false);
    const linked = await this.issueAndAttach(existing, false);
    return linked.ok ? this.output(linked.value, false) : linked;
  }

  /**
   * Emite el enlace y lo asocia. Si emitir falla y `compensate` (la postulación se acaba de crear
   * acá), la borra y devuelve el error del emisor. Si asociar falla porque la postulación
   * desapareció, el enlace queda como un `MANUAL` más del perfil y se devuelve 404.
   */
  private async issueAndAttach(
    row: ApplicationWithRefs,
    compensate: boolean,
  ): Promise<Result<ApplicationWithRefs, RegisterError>> {
    const { application } = row;
    const profileId = application.curatedProfileId;
    if (profileId === null) return ok(row);
    const issued = await this.issuer.issue({
      profileId,
      label: registrationLabel(application.company, application.role),
      portal: application.portal,
    });
    if (!issued.ok) {
      if (compensate) await this.applications.delete(application.id);
      return issued;
    }
    const saved = await this.applications.update(
      application.withLinks({ curatedProfileId: profileId, shareLinkId: issued.value.id }),
    );
    if (!saved.ok) return saved;
    return ok(saved.value);
  }

  private async output(
    row: ApplicationWithRefs,
    created: boolean,
  ): Promise<Result<RegisterApplicationOutput, RegisterError>> {
    const [application] = await buildApplicationOutputs(this.views, [row], this.clock.now());
    return ok({ created, application });
  }
}
