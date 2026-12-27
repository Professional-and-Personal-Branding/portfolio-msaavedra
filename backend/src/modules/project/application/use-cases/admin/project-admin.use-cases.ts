import { Inject, Injectable } from '@nestjs/common';
import { ValidationError, ReorderMismatchError } from '../../../../../shared/domain/errors';
import { checkExactPermutation } from '../../../../../shared/domain/ordering/check-exact-permutation';
import { fail, ok, Ok, Result } from '../../../../../shared/domain/result';
import { NewProjectProps } from '../../../domain/entities/project.entity';
import { ProjectNotFoundError } from '../../../domain/errors/project-not-found.error';
import {
  PROJECT_REPOSITORY,
  ProjectRepository,
} from '../../../domain/repositories/project.repository';
import { validateProject } from '../../../domain/services/validate-project';
import { AdminProjectOutput } from '../../dto/project.admin-output';
import { toAdminProjectOutput } from '../../mappers/project.admin-mapper';

/** Listado del backoffice: todos (incluidos ocultos), por `order`, datos crudos. */
@Injectable()
export class ListAllProjectsUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  async execute(): Promise<Ok<AdminProjectOutput[]>> {
    return ok((await this.projects.findAll()).map(toAdminProjectOutput));
  }
}

@Injectable()
export class GetProjectAdminUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  async execute(input: { id: string }): Promise<Result<AdminProjectOutput, ProjectNotFoundError>> {
    const found = await this.projects.findById(input.id);
    if (!found) return fail(new ProjectNotFoundError(input.id));
    return ok(toAdminProjectOutput(found));
  }
}

@Injectable()
export class CreateProjectUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  async execute(props: NewProjectProps): Promise<Result<AdminProjectOutput, ValidationError>> {
    const valid = validateProject(props);
    if (!valid.ok) return valid;
    return ok(toAdminProjectOutput(await this.projects.create(props)));
  }
}

export interface UpdateProjectInput {
  id: string;
  changes: Partial<NewProjectProps>;
}

@Injectable()
export class UpdateProjectUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  async execute(
    input: UpdateProjectInput,
  ): Promise<Result<AdminProjectOutput, ProjectNotFoundError | ValidationError>> {
    const existing = await this.projects.findById(input.id);
    if (!existing) return fail(new ProjectNotFoundError(input.id));

    const updated = existing.with(input.changes);
    const valid = validateProject(updated.toProps());
    if (!valid.ok) return valid;

    const saved = await this.projects.update(updated);
    if (!saved) return fail(new ProjectNotFoundError(input.id));
    return ok(toAdminProjectOutput(saved));
  }
}

@Injectable()
export class DeleteProjectUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository) {}

  async execute(input: { id: string }): Promise<Result<void, ProjectNotFoundError>> {
    const deleted = await this.projects.delete(input.id);
    if (!deleted) return fail(new ProjectNotFoundError(input.id));
    return ok(undefined);
  }
}

/** Reordena los proyectos: `ids` es la lista completa (ocultos incluidos), permutación exacta. */
@Injectable()
export class ReorderProjectsUseCase {
  constructor(@Inject(PROJECT_REPOSITORY) private readonly repo: ProjectRepository) {}

  async execute(input: { ids: readonly string[] }): Promise<Result<void, ReorderMismatchError>> {
    const current = (await this.repo.findAll()).map((item) => item.id);
    const valid = checkExactPermutation(current, input.ids);
    if (!valid.ok) return valid;
    // false: algún ítem desapareció entre la lectura y la escritura; la transacción no cambió nada.
    if (!(await this.repo.applyOrder(input.ids))) {
      return fail(new ReorderMismatchError({ missing: 1, unknown: 0, duplicated: 0 }));
    }
    return ok(undefined);
  }
}
