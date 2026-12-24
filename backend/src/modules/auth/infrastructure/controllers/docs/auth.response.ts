import { ApiProperty } from '@nestjs/swagger';
import { AdminOutput, CurrentAdminOutput, LoginOutput } from '../../../application/dto/auth.output';

export class AdminResponse implements AdminOutput {
  @ApiProperty({ example: 'clx0admin' })
  id!: string;

  @ApiProperty({ example: 'admin@example.com' })
  email!: string;

  @ApiProperty({ example: 'Manuel Saavedra' })
  name!: string;
}

export class CurrentAdminResponse extends AdminResponse implements CurrentAdminOutput {
  @ApiProperty({
    format: 'date-time',
    description: 'Vencimiento de la sesión: el `exp` del token presentado, en ISO 8601 UTC',
    example: '2026-12-24T09:20:00.000Z',
  })
  expiresAt!: string;
}

export class LoginResponse implements LoginOutput {
  @ApiProperty({ description: 'JWT HS256' })
  accessToken!: string;

  @ApiProperty({ enum: ['Bearer'], example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({ description: 'Segundos hasta la expiración', example: 86400 })
  expiresIn!: number;

  @ApiProperty({ type: AdminResponse })
  user!: AdminResponse;
}
