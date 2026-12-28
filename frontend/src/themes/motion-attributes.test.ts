import { afterEach, describe, expect, it, vi } from 'vitest';
import { supportsScrollDrivenEntrance } from './motion-attributes';

afterEach(() => vi.unstubAllGlobals());

describe('supportsScrollDrivenEntrance', () => {
  it('es falso si CSS no existe', () => {
    vi.stubGlobal('CSS', undefined);
    expect(supportsScrollDrivenEntrance()).toBe(false);
  });

  it('es falso si CSS.supports no es una función (jsdom)', () => {
    vi.stubGlobal('CSS', {});
    expect(supportsScrollDrivenEntrance()).toBe(false);
  });

  it('es falso si supports responde falso', () => {
    vi.stubGlobal('CSS', { supports: () => false });
    expect(supportsScrollDrivenEntrance()).toBe(false);
  });

  it('es verdadero si supports responde verdadero a animation-timeline: view()', () => {
    const supports = vi.fn(() => true);
    vi.stubGlobal('CSS', { supports });
    expect(supportsScrollDrivenEntrance()).toBe(true);
    expect(supports).toHaveBeenCalledWith('animation-timeline: view()');
  });
});
