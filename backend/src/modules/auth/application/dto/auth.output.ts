export interface AdminOutput {
  id: string;
  email: string;
  name: string;
}

/**
 * Administrador autenticado tal como lo deja `JwtStrategy` en `req.user`: suma la versión de
 * sesión para el cambio de contraseña y el vencimiento del token presentado. Nunca sale por
 * HTTP tal cual (`/me` devuelve `CurrentAdminOutput`).
 */
export interface AuthenticatedAdmin extends AdminOutput {
  sessionVersion: number;
  /** `exp` del token presentado (change `add-admin-session-reauth`). */
  sessionExpiresAt: Date;
}

/** Respuesta de `GET /api/auth/me`: el administrador y cuándo vence la sesión (ISO 8601 UTC). */
export interface CurrentAdminOutput extends AdminOutput {
  expiresAt: string;
}

export interface LoginOutput {
  accessToken: string;
  tokenType: 'Bearer';
  /** Segundos hasta la expiración. */
  expiresIn: number;
  user: AdminOutput;
}
