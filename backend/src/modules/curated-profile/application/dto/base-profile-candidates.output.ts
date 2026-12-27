import { LocalizedText } from '../../../../shared/domain/i18n';
import { CuratedVisibility } from '../../domain/entities/curated-profile.entity';

/** Un perfil sugerido como punto de partida de un borrador (D4 de `add-intake-smart-defaults`). */
export interface BaseProfileCandidateOutput {
  id: string;
  slug: string;
  /** Crudo, como la salida del panel. */
  title: LocalizedText | string;
  visibility: CuratedVisibility;
  /** `filterTags` del perfil que la vacante detectó, por tag ascendente. */
  matchedTags: string[];
  matchedCount: number;
  /** Cantidad de `filterTags` distintos del perfil. */
  filterTagCount: number;
}

export interface BaseProfileCandidatesOutput {
  candidates: BaseProfileCandidateOutput[];
}
