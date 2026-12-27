import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  TRANSLATABLE_ENTITIES,
  TRANSLATABLE_FIELDS,
  TranslatableEntity,
} from '../../../domain/translatable-fields';
import {
  MAX_TRANSLATION_ITEMS,
  TARGET_LOCALES,
  TranslationRequestItem,
  TranslationTargetLocale,
} from '../../../application/translation-assist.output';

/** Todos los nombres de campo del catálogo: el emparejamiento con cada entidad lo valida el caso de uso (400). */
const ALL_FIELDS = [
  ...new Set(TRANSLATABLE_ENTITIES.flatMap((entity) => Object.keys(TRANSLATABLE_FIELDS[entity]))),
];

export class TranslationItemDto implements TranslationRequestItem {
  @ApiProperty({ enum: TRANSLATABLE_ENTITIES, enumName: 'TranslatableEntity' })
  @IsIn(TRANSLATABLE_ENTITIES)
  entity!: TranslatableEntity;

  @ApiProperty({
    description: 'Id de la entidad, tal como lo trae `missingTranslations` del preview',
  })
  @IsString()
  @MaxLength(100)
  id!: string;

  @ApiProperty({
    description:
      'Campo bilingüe del catálogo de faltantes (`summary`, `highlights`, `availability.modality`…)',
    example: 'summary',
  })
  @IsIn(ALL_FIELDS)
  field!: string;
}

export class TranslationProposalRequest {
  @ApiProperty({ enum: TARGET_LOCALES, enumName: 'TranslationTargetLocale' })
  @IsIn(TARGET_LOCALES)
  targetLocale!: TranslationTargetLocale;

  @ApiProperty({
    type: [TranslationItemDto],
    minItems: 1,
    maxItems: MAX_TRANSLATION_ITEMS,
    description: 'Los faltantes a proponer: solo la referencia, el texto lo lee el servidor',
  })
  @IsDefined()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_TRANSLATION_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => TranslationItemDto)
  items!: TranslationItemDto[];

  @ApiPropertyOptional({
    description: '«Regenerar»: las dos muestras ignoran la caché y vuelven a llamar',
  })
  @IsOptional()
  @IsBoolean()
  regenerate?: boolean;
}

export class TranslationEstimateQuery {
  @ApiProperty({ enum: TARGET_LOCALES, enumName: 'TranslationTargetLocale' })
  @IsIn(TARGET_LOCALES)
  targetLocale!: TranslationTargetLocale;

  @ApiProperty({
    description: 'De 1 a 25 ítems `entidad:id:campo` separados por coma',
    example: 'experience:cm0abc123:summary,experience:cm0abc123:highlights',
  })
  @IsString()
  @MaxLength(4000)
  items!: string;
}
