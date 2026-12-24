import { AdminUser } from '../../domain/entities/admin-user.entity';
import { AdminOutput, AuthenticatedAdmin, CurrentAdminOutput } from '../dto/auth.output';

/** Nunca expone `passwordHash`. */
export function toAdminOutput(admin: AdminUser): AdminOutput {
  return { id: admin.id, email: admin.email, name: admin.name };
}

/** Salida de `/me`: nunca expone `sessionVersion`; solo el vencimiento de la sesión. */
export function toCurrentAdminOutput(admin: AuthenticatedAdmin): CurrentAdminOutput {
  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    expiresAt: admin.sessionExpiresAt.toISOString(),
  };
}
