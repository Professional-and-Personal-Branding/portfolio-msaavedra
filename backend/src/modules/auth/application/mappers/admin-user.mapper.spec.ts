import { toCurrentAdminOutput } from './admin-user.mapper';

describe('toCurrentAdminOutput', () => {
  it('devuelve exactamente id, email, name y expiresAt (ISO UTC), sin la versión de sesión', () => {
    const output = toCurrentAdminOutput({
      id: 'a1',
      email: 'a@x.com',
      name: 'A',
      sessionVersion: 7,
      sessionExpiresAt: new Date('2025-12-29T09:20:00.000Z'),
    });
    expect(output).toEqual({
      id: 'a1',
      email: 'a@x.com',
      name: 'A',
      expiresAt: '2025-12-29T09:20:00.000Z',
    });
    expect(Object.keys(output).sort()).toEqual(['email', 'expiresAt', 'id', 'name']);
  });
});
