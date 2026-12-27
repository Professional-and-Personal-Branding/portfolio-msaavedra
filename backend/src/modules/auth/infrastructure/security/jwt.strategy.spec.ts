import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fail, ok } from '../../../../shared/domain/result';
import { AdminUser } from '../../domain/entities/admin-user.entity';
import { AdminUserRepository } from '../../domain/repositories/admin-user.repository';
import { GetCurrentAdminUseCase } from '../../application/use-cases/get-current-admin.use-case';
import { SessionRevokedError } from '../../domain/errors/session-revoked.error';
import { JwtStrategy } from './jwt.strategy';

const EXP = 1767000000;
const EXPIRES = new Date('2025-12-29T09:20:00.000Z');

function config(): ConfigService {
  return {
    getOrThrow: () => ({ jwt: { secret: 'un-secreto-de-prueba-largo' } }),
  } as unknown as ConfigService;
}

function build(valid: boolean) {
  const execute = jest.fn().mockResolvedValue(
    valid
      ? ok({
          id: 'a1',
          email: 'a@x.com',
          name: 'A',
          sessionVersion: 0,
          sessionExpiresAt: EXPIRES,
        })
      : fail(new SessionRevokedError()),
  );
  const strategy = new JwtStrategy(config(), { execute } as unknown as GetCurrentAdminUseCase);
  return { strategy, execute };
}

describe('JwtStrategy.validate', () => {
  it('devuelve el admin (con la versión y el vencimiento) cuando la sesión vale', async () => {
    const { strategy } = build(true);
    await expect(
      strategy.validate({ sub: 'a1', email: 'a@x.com', name: 'A', sv: 0, exp: EXP }),
    ).resolves.toEqual({
      id: 'a1',
      email: 'a@x.com',
      name: 'A',
      sessionVersion: 0,
      sessionExpiresAt: EXPIRES,
    });
  });

  it('le pasa el sv y el exp del token al caso de uso, sin interpretarlos', async () => {
    const { strategy, execute } = build(true);
    await strategy.validate({ sub: 'a1', email: '', name: '', sv: 4, exp: EXP });
    expect(execute).toHaveBeenLastCalledWith({ id: 'a1', sessionVersion: 4, expiresAt: EXP });
    await strategy.validate({ sub: 'a1', email: '', name: '', exp: EXP });
    expect(execute).toHaveBeenLastCalledWith({
      id: 'a1',
      sessionVersion: undefined,
      expiresAt: EXP,
    });
  });

  it('sesión revocada o payload sin sub → Unauthorized', async () => {
    await expect(
      build(false).strategy.validate({ sub: 'a1', email: '', name: '', sv: 0, exp: EXP }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      build(true).strategy.validate({ sub: '', email: '', name: '' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('un payload sin exp → Unauthorized, con el caso de uso real y el sv vigente', async () => {
    const admin = AdminUser.create({
      id: 'a1',
      email: 'a@x.com',
      passwordHash: 'h',
      name: 'A',
      createdAt: new Date('2026-01-01'),
      lastLoginAt: null,
      sessionVersion: 0,
    });
    const repo = { findById: jest.fn().mockResolvedValue(admin) } as unknown as AdminUserRepository;
    const strategy = new JwtStrategy(config(), new GetCurrentAdminUseCase(repo));
    await expect(
      strategy.validate({ sub: 'a1', email: 'a@x.com', name: 'A', sv: 0 }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      strategy.validate({ sub: 'a1', email: 'a@x.com', name: 'A', sv: 0, exp: EXP }),
    ).resolves.toMatchObject({ id: 'a1', sessionExpiresAt: EXPIRES });
  });
});
