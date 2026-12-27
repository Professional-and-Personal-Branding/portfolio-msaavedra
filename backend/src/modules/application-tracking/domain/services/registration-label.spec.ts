import { registrationLabel } from './registration-label';

describe('registrationLabel', () => {
  it('une empresa y puesto con «·»', () => {
    expect(registrationLabel('Globex', 'Backend Senior')).toBe('Globex · Backend Senior');
  });

  it('exactamente 80 caracteres: no corta', () => {
    const role = 'r'.repeat(80 - 'Globex · '.length);
    const label = registrationLabel('Globex', role);
    expect(label).toHaveLength(80);
    expect(label.endsWith('…')).toBe(false);
  });

  it('81 caracteres: 79 más «…»', () => {
    const role = 'r'.repeat(81 - 'Globex · '.length);
    const label = registrationLabel('Globex', role);
    expect(label).toHaveLength(80);
    expect(label.endsWith('r…')).toBe(true);
    expect(label.slice(0, 79)).toBe(`Globex · ${'r'.repeat(70)}`);
  });

  it('recorta los espacios al borde', () => {
    expect(registrationLabel('  Globex ', ' Dev  ')).toBe('Globex · Dev');
  });

  it('no parte un emoji en el corte', () => {
    const company = 'x'.repeat(76);
    const label = registrationLabel(company, '😀 puesto largo');
    expect(label).toBe(`${company} ·…`);
    expect(label).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/);
    const mid = registrationLabel('x'.repeat(75), '😀😀 puesto');
    expect(mid).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/);
    expect(mid.length).toBeLessThanOrEqual(80);
  });
});
