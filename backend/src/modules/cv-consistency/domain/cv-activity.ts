/**
 * Instantánea de actividad de los perfiles curados (D10 de `add-application-follow-up`): lo que
 * las reglas de actividad miran y que `CvSnapshot` no tiene (visibilidad, listado, alta y visitas).
 * Son datos planos, sin entidades ni Prisma.
 */
export interface CvActivityProfileSnapshot {
  readonly id: string;
  readonly visibility: 'PUBLIC' | 'PRIVATE' | 'PROTECTED';
  readonly listed: boolean;
  readonly archived: boolean;
  /** Es la home (`HOME_SLUG`): archivarla deja la raíz del sitio en 404. */
  readonly isHome: boolean;
  /** Sin fecha de alta la regla no emite. */
  readonly createdAt: Date | null;
  /** Visitas `HUMAN` con `viewedAt` dentro de la ventana de la regla. */
  readonly humanViewsInWindow: number;
}

export interface CvActivitySnapshot {
  /** Reloj inyectado. */
  readonly now: Date;
  readonly curatedProfiles: readonly CvActivityProfileSnapshot[];
}
