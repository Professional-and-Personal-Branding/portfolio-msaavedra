import { Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError, ValidationError } from '../../../../shared/domain/errors';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { CreateShareLinkUseCase } from '../../application/use-cases/admin/share-links.use-cases';
import { IssuedShareLink, ShareLinkIssuer } from '../../application/ports/share-link-issuer';

/** Adaptador del puerto sobre `CreateShareLinkUseCase`: reusa validación, `kind` y reintentos de código. */
@Injectable()
export class UseCaseShareLinkIssuer implements ShareLinkIssuer {
  constructor(private readonly createLink: CreateShareLinkUseCase) {}

  async issue(input: {
    profileId: string;
    label: string;
    portal: string | null;
  }): Promise<Result<IssuedShareLink, NotFoundError | ValidationError | ConflictError>> {
    const result = await this.createLink.execute(input);
    if (!result.ok) return fail(result.error);
    return ok({ id: result.value.id, code: result.value.code });
  }
}
