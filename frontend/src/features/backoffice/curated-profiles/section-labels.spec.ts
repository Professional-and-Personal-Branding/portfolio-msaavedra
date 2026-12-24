import { describe, expect, it } from 'vitest';
import { SECTION_IDS } from '@/themes/layouts/sections';
import { SECTION_LABELS } from './section-labels';

describe('SECTION_LABELS', () => {
  it.each(SECTION_IDS)('%s tiene un nombre en español distinto del id', (id) => {
    const label = SECTION_LABELS[id];
    expect(label.trim()).not.toBe('');
    expect(label).not.toBe(id);
  });
});
