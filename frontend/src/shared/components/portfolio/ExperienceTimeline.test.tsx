import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeCuratedProfile, makeExperience } from '@/test/fixtures/curated-profile';
import { renderWithProviders } from '@/test/render';
import { ThemeProvider } from '@/themes/theme-provider';
import { ExperienceTimeline } from './ExperienceTimeline';

describe('ExperienceTimeline — insignia «Actual» (fix-admin-contrast, D2)', () => {
  it('usa el verde derivado del tema y ningún color literal de Tailwind', () => {
    renderWithProviders(
      <ThemeProvider presetSlug="modern-light">
        <ExperienceTimeline
          data={makeCuratedProfile({
            experiences: [
              makeExperience({ id: 'a', current: true }),
              makeExperience({ id: 'b', current: false, company: 'Initech' }),
            ],
          })}
        />
      </ThemeProvider>,
    );

    const badges = screen.getAllByText('Actual');
    expect(badges).toHaveLength(1);
    const badge = badges[0] as HTMLElement;
    expect(badge).toHaveClass('text-success-ink', 'bg-success/15', 'border-success/30');
    expect(badge.className).not.toMatch(/emerald/);
  });
});

describe('ExperienceTimeline — sin movimiento del texto y con ícono (D3 y D5 de relook-components)', () => {
  const render1 = () =>
    renderWithProviders(
      <ThemeProvider presetSlug="modern-light">
        <ExperienceTimeline
          data={makeCuratedProfile({ experiences: [makeExperience({ id: 'a', current: true })] })}
        />
      </ThemeProvider>,
    );

  it('«Actual» lleva un ícono decorativo y su texto', () => {
    render1();

    const badge = screen.getByText('Actual');
    const icon = badge.querySelector('svg');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(badge).toHaveClass('font-mono');
  });

  it('la tarjeta es un contenedor, solo cambia el borde y no hay traslación ni barra con degradado', () => {
    const { container } = render1();

    const card = container.querySelector('li.surface');
    expect(card).toHaveClass('@container', 'surface-card');
    expect(card?.className).not.toMatch(/translate|gradient/);
    expect(container.querySelector('[class*="bg-brand-gradient"]')).toBeNull();
  });
});
