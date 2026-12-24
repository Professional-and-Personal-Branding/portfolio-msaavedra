import { ViewKind } from '../view-kind';

export const PROFILE_VIEW_REPOSITORY = Symbol('ProfileViewRepository');

/** Visita a registrar. Nunca contiene la IP en claro (solo `ipHash`). */
export interface NewProfileView {
  readonly curatedProfileId: string;
  readonly locale?: string;
  readonly referrer?: string;
  readonly userAgent?: string;
  readonly ipHash?: string;
  /** Tipo de la visita (D1): solo `HUMAN` incrementa `views`. */
  readonly kind: ViewKind;
  /** Enlace de seguimiento atribuido (activo y del mismo perfil), o nulo (D7 de `add-share-links`). */
  readonly shareLinkId?: string | null;
  /** Portal efectivo: el del enlace atribuido o el `?src=` normalizado. */
  readonly source?: string | null;
}

export interface DateRange {
  readonly from: Date;
  readonly to: Date;
}

/** Alcance de una lectura del agregado: un rango y, opcionalmente, un solo perfil. */
export interface ViewScope extends DateRange {
  /** Solo las visitas de este perfil; ausente = todos. */
  readonly curatedProfileId?: string;
}

/** Perfil curado mínimo para validar el filtro del agregado. */
export interface ProfileRef {
  readonly id: string;
  readonly slug: string;
  readonly archived: boolean;
}

/** Cantidad de visitas de un tipo en un rango. */
export interface KindCount {
  readonly kind: ViewKind;
  readonly views: number;
}

/** Cuenta solo las visitas `HUMAN` (decisión P19 del owner). */
export interface ProfileViewAggregate {
  readonly total: number;
  /** Ordenado por vistas descendente. */
  readonly byProfile: readonly { profileId: string; slug: string; views: number }[];
  readonly byLocale: readonly { locale: string; views: number }[];
  /** `day` en formato YYYY-MM-DD, ascendente. */
  readonly byDay: readonly { day: string; views: number }[];
}

/** Conteo por `referrer` tal como se guardó (sin normalizar: eso es del dominio). */
export interface ReferrerCount {
  readonly referrer: string | null;
  readonly views: number;
}

/** Visitas `HUMAN` del rango atribuidas a un enlace de seguimiento. */
export interface ShareLinkCount {
  readonly shareLinkId: string;
  readonly code: string;
  readonly label: string;
  readonly slug: string;
  readonly portal: string | null;
  readonly revoked: boolean;
  readonly views: number;
}

/** Visitas `HUMAN` del rango con un portal (`source`). */
export interface SourceCount {
  readonly source: string;
  readonly views: number;
}

/** Aperturas `HUMAN` de un enlace en toda su historia. */
export interface ShareLinkOpens {
  readonly shareLinkId: string;
  readonly opens: number;
  /** Primera apertura `HUMAN` (D8 de `add-application-tracking`); `null` sin aperturas. */
  readonly firstOpenedAt: Date | null;
  readonly lastOpenedAt: Date | null;
}

/** Visitas `HUMAN` de un perfil en una ventana (clave: el id del perfil, no el slug). */
export interface ProfileHumanViews {
  readonly curatedProfileId: string;
  readonly views: number;
}

export interface ProfileViewRepository {
  /** Crea la visita y, solo si es `HUMAN`, incrementa `views` del perfil de forma atómica. */
  record(view: NewProfileView): Promise<void>;
  /** Total y desgloses de las visitas `HUMAN` del alcance (rango y, si viene, perfil). */
  aggregate(scope: ViewScope): Promise<ProfileViewAggregate>;
  /** Visitas `HUMAN` del rango agrupadas por `referrer` crudo. */
  countByReferrer(scope: ViewScope): Promise<ReferrerCount[]>;
  /** Todas las visitas del rango agrupadas por tipo; los tipos sin filas pueden faltar. */
  countByKind(scope: ViewScope): Promise<KindCount[]>;
  /**
   * Visitas `HUMAN` del rango con `shareLinkId`, por enlace (con su código, etiqueta, slug, portal y
   * si está revocado); visitas descendente y, a igualdad, por etiqueta.
   */
  countByShareLink(scope: ViewScope): Promise<ShareLinkCount[]>;
  /** Visitas `HUMAN` del rango con `source`, descendente. */
  countBySource(scope: ViewScope): Promise<SourceCount[]>;
  /**
   * Aperturas `HUMAN`, primera y última apertura de cada enlace pedido, en toda su historia. Los enlaces
   * sin aperturas pueden faltar en el resultado.
   */
  countOpensByShareLink(shareLinkIds: readonly string[]): Promise<ShareLinkOpens[]>;
  /**
   * Visitas `HUMAN` con `viewedAt >= since`, por perfil (un `groupBy`). Los perfiles sin visitas
   * pueden faltar en el resultado.
   */
  countHumanViewsByProfileSince(since: Date): Promise<ProfileHumanViews[]>;
  /** Cantidad de visitas `HUMAN` del alcance (solo el total, sin desgloses). */
  countHuman(scope: ViewScope): Promise<number>;
  /** El perfil curado con ese id (archivado o no), o `null` si no existe. */
  findProfileRef(id: string): Promise<ProfileRef | null>;
}
