import { ApiProperty } from '@nestjs/swagger';
import { LocalizedText } from '../../../../../shared/domain/i18n';
import { LocalizedTextDto } from '../../../../../shared/infrastructure/http/dto/localized.dto';
import {
  BaseProfileCandidateOutput,
  BaseProfileCandidatesOutput,
} from '../../../application/dto/base-profile-candidates.output';
import {
  CURATED_VISIBILITIES,
  CuratedVisibility,
} from '../../../domain/entities/curated-profile.entity';

export class BaseProfileCandidateResponse implements BaseProfileCandidateOutput {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'ejemplo-backend' }) slug!: string;
  @ApiProperty({ type: LocalizedTextDto }) title!: LocalizedText | string;
  @ApiProperty({ enum: CURATED_VISIBILITIES }) visibility!: CuratedVisibility;
  @ApiProperty({
    type: [String],
    description: 'filterTags del perfil que la vacante detectó, por tag ascendente',
  })
  matchedTags!: string[];
  @ApiProperty({ example: 2 }) matchedCount!: number;
  @ApiProperty({ example: 3, description: 'Cantidad de filterTags distintos del perfil' })
  filterTagCount!: number;
}

export class BaseProfileCandidatesResponse implements BaseProfileCandidatesOutput {
  @ApiProperty({
    type: [BaseProfileCandidateResponse],
    description:
      'Hasta 3, por tags compartidos, proporción y slug. Excluye archivados y perfiles sin filterTags.',
  })
  candidates!: BaseProfileCandidateResponse[];
}
