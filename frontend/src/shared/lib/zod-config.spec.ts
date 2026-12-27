import { config } from 'zod/mini';
import { describe, expect, it } from 'vitest';
import './zod-config';

describe('zod-config', () => {
  it('deja a Zod en modo jitless: sin la prueba de `new Function` que reporta la CSP', () => {
    expect(config().jitless).toBe(true);
  });
});
