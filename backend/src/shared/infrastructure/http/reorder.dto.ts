import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Cuerpo de todo `PUT …/order` del panel: los ids de la lista COMPLETA (ocultos incluidos) en el
 * orden nuevo. Que sea una permutación exacta de lo que hay en la base lo decide el caso de uso
 * (422); acá solo se valida la forma (400).
 */
export class ReorderDto {
  @ApiProperty({
    type: [String],
    maxItems: 200,
    description: 'Ids de todos los ítems de la lista, en el orden nuevo (sin repetidos).',
  })
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(64, { each: true })
  ids!: string[];
}
