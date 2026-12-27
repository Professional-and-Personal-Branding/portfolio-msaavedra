import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RankBar } from './RankBar';
import { rankPercent } from './rank-percent';

describe('RankBar', () => {
  it('la cifra va como texto y la barra es decorativa con ancho proporcional', () => {
    render(
      <ol>
        <RankBar value={5} max={10}>
          <span>tech-lead</span>
        </RankBar>
        <RankBar value={10} max={10}>
          <span>backend</span>
        </RankBar>
      </ol>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('tech-lead');
    expect(items[0]).toHaveTextContent('5');
    const bars = screen.getAllByTestId('rank-bar');
    expect(bars[0]).toHaveAttribute('aria-hidden', 'true');
    expect(bars[0]).toHaveStyle({ width: '50%' });
    expect(bars[1]).toHaveStyle({ width: '100%' });
  });

  it('rankPercent: mínimo visible de 4 % con valor y 0 sin él', () => {
    expect(rankPercent(1, 1000)).toBe(4);
    expect(rankPercent(0, 10)).toBe(0);
    expect(rankPercent(3, 0)).toBe(0);
  });
});
