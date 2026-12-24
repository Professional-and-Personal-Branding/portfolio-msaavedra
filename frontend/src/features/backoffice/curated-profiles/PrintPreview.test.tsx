import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrintableSheet } from '@/features/curated-view/print/PrintableSheet';
import { PRINT_CAPACITY_LINES } from '@/features/curated-view/print/print-sheet';
import { makeCuratedProfile, makeExperience } from '@/test/fixtures/curated-profile';
import { ThemeProvider } from '@/themes/theme-provider';
import { PAGE_END_LABEL, PRINT_NOTICE_FITS, PRINT_NOTICE_OVER, PrintPreview } from './PrintPreview';
import type { PaperSize } from './preview-modes';

function renderPreview(
  data = makeCuratedProfile(),
  paper: PaperSize = 'a4',
  locale: 'es' | 'en' = 'es',
) {
  return render(
    <MemoryRouter>
      <ThemeProvider profileTokens={data.theme?.tokens ?? null}>
        <PrintPreview data={data} locale={locale} paper={paper} />
      </ThemeProvider>
    </MemoryRouter>,
  );
}

/** Un perfil con un logro enorme: el estimado supera la capacidad de la hoja. */
const overflowing = () =>
  makeCuratedProfile({
    experiences: [makeExperience({ highlights: ['x'.repeat(110 * (PRINT_CAPACITY_LINES + 10))] })],
  });

afterEach(() => vi.restoreAllMocks());

describe('PrintPreview', () => {
  it('muestra la misma hoja que la pública: mismo texto, bloques y orden', () => {
    const data = makeCuratedProfile();
    const reference = render(
      <MemoryRouter>
        <ThemeProvider profileTokens={data.theme?.tokens ?? null}>
          <PrintableSheet data={data} locale="es" />
        </ThemeProvider>
      </MemoryRouter>,
    );
    const publicSheet = reference.container.querySelector('[data-print-sheet]');
    const publicBlocks = [...(publicSheet?.querySelectorAll('[data-print-block]') ?? [])].map(
      (block) => block.getAttribute('data-print-block'),
    );
    const publicText = publicSheet?.textContent;
    reference.unmount();

    const { container } = renderPreview(data);
    const sheet = container.querySelector('[data-print-preview]');
    expect(sheet).not.toBeNull();
    expect(sheet?.textContent).toBe(publicText);
    expect(
      [...(sheet?.querySelectorAll('[data-print-block]') ?? [])].map((block) =>
        block.getAttribute('data-print-block'),
      ),
    ).toEqual(publicBlocks);
    expect(container.querySelector('[data-print-sheet]')).toBeNull();
  });

  it('avisa que puede ocupar más de una hoja y dice que es aproximado', () => {
    renderPreview(overflowing());
    expect(screen.getByRole('status')).toHaveTextContent(PRINT_NOTICE_OVER);
    expect(PRINT_NOTICE_OVER).toBe(
      'Puede ocupar más de una hoja. Es un cálculo aproximado: el PDF real puede variar.',
    );
  });

  it('avisa que entra cuando el estimado no supera la capacidad', () => {
    renderPreview();
    expect(screen.getByRole('status')).toHaveTextContent(PRINT_NOTICE_FITS);
    expect(PRINT_NOTICE_FITS).toBe('Entra en una hoja según un cálculo aproximado.');
  });

  it('A4: página de 210 × 297 mm con márgenes de 12 mm y la marca a 273 mm', () => {
    renderPreview(makeCuratedProfile(), 'a4');
    const page = screen.getByTestId('print-page');
    expect(page.style.width).toBe('210mm');
    expect(page.style.minHeight).toBe('297mm');
    expect(page.style.padding).toBe('12mm');
    expect(screen.getByTestId('page-end-mark').style.top).toBe('273mm');
    expect(screen.getByText(PAGE_END_LABEL)).toBeInTheDocument();
  });

  it('Carta: 215,9 × 279,4 mm, la marca a 255,4 mm y el aviso no cambia', () => {
    const { rerender } = renderPreview(makeCuratedProfile(), 'carta');
    const page = screen.getByTestId('print-page');
    expect(page.style.width).toBe('215.9mm');
    expect(page.style.minHeight).toBe('279.4mm');
    expect(screen.getByTestId('page-end-mark').style.top).toBe('255.4mm');
    expect(screen.getByRole('status')).toHaveTextContent(PRINT_NOTICE_FITS);
    rerender(
      <MemoryRouter>
        <ThemeProvider profileTokens={null}>
          <PrintPreview data={makeCuratedProfile()} locale="es" paper="a4" />
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('status')).toHaveTextContent(PRINT_NOTICE_FITS);
  });

  it('en inglés la hoja usa los títulos de bloque en inglés', () => {
    const { container } = renderPreview(makeCuratedProfile(), 'a4', 'en');
    const sheet = container.querySelector<HTMLElement>('[data-print-preview]');
    if (!sheet) throw new Error('sin hoja');
    expect(sheet).toHaveAttribute('lang', 'en');
    expect(
      within(sheet).getByRole('heading', { level: 2, name: 'Experience' }),
    ).toBeInTheDocument();
    expect(within(sheet).queryByRole('heading', { name: 'Experiencia' })).toBeNull();
  });

  it('no imprime ni hace peticiones', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderPreview(overflowing(), 'carta');
    expect(print).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
