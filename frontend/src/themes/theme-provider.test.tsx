import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MotionSection } from './motion-section';
import { ThemeProvider } from './theme-provider';
import { ADMIN_THEMES } from './presets/admin';
import { useTheme } from './use-theme';

function Probe() {
  const { tokens, source, preset, animationsEnabled } = useTheme();
  return (
    <output data-testid="probe">
      {[tokens.colors.accent, source, preset?.slug ?? '-', String(animationsEnabled)].join('|')}
    </output>
  );
}

function rootOf(container: HTMLElement): HTMLElement {
  const root = container.querySelector<HTMLElement>('[data-theme]');
  if (!root) throw new Error('sin contenedor raíz');
  return root;
}

describe('ThemeProvider', () => {
  it('aplica los tokens del perfil como variables --t-* en el contenedor raíz', () => {
    const { container } = render(
      <ThemeProvider profileTokens={{ colors: { accent: '#ff0000' } }}>
        <Probe />
      </ThemeProvider>,
    );
    const root = rootOf(container);

    expect(root.style.getPropertyValue('--t-accent')).toBe('#ff0000');
    expect(root.style.getPropertyValue('--t-bg')).toBe('#0a0e1a');
    expect(root.style.colorScheme).toBe('dark');
    expect(root).toHaveClass('dark');
    expect(screen.getByTestId('probe')).toHaveTextContent('#ff0000|profile|-|true');
    expect(document.documentElement.style.getPropertyValue('--t-accent')).toBe('');
  });

  it('deriva el acento legible sin tocar el acento guardado (también en el preview del panel)', () => {
    const { container } = render(
      <ThemeProvider profileTokens={{ colors: { accent: '#1E293B' } }}>
        <Probe />
      </ThemeProvider>,
    );
    const root = rootOf(container);

    // El relleno conserva el acento elegido; solo el texto, el foco y el atenuado se derivan.
    expect(root.style.getPropertyValue('--t-accent')).toBe('#1E293B');
    expect(root.style.getPropertyValue('--t-accent-ink')).not.toBe('#1E293B');
    expect(root.style.getPropertyValue('--t-accent-ink')).toMatch(/^#[0-9a-f]{6}$/);
    expect(root.style.getPropertyValue('--t-ring')).toBe(
      root.style.getPropertyValue('--t-accent-ink'),
    );
    expect(root.style.getPropertyValue('--t-text-dim')).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('cambia de tema sin remontar el árbol', () => {
    const { container, rerender } = render(
      <ThemeProvider presetSlug="modern-dark">
        <Probe />
      </ThemeProvider>,
    );
    const root = rootOf(container);
    const probe = screen.getByTestId('probe');

    rerender(
      <ThemeProvider presetSlug="modern-light">
        <Probe />
      </ThemeProvider>,
    );

    expect(root.style.getPropertyValue('--t-bg')).toBe('#f8fafc');
    expect(root.style.getPropertyValue('--t-text')).toBe('#0f172a');
    expect(root).not.toHaveClass('dark');
    expect(screen.getByTestId('probe')).toBe(probe);
    expect(probe).toHaveTextContent('preset|modern-light');
  });

  it('el preset elegido prevalece sobre el tema del perfil; uno desconocido se ignora', () => {
    const { rerender } = render(
      <ThemeProvider profileTokens={{ colors: { accent: '#ff0000' } }} presetSlug="elegant">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('#c8a04e|preset|elegant');

    rerender(
      <ThemeProvider profileTokens={{ colors: { accent: '#ff0000' } }} presetSlug="neon">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('#ff0000|profile|-');
  });

  it('sin tokens usa modern-dark', () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('#38bdf8|default|-');
  });

  it('con animations=false las secciones no se animan', () => {
    const { container } = render(
      <ThemeProvider presetSlug="minimal">
        <MotionSection>contenido</MotionSection>
      </ThemeProvider>,
    );
    expect(container.querySelector('section')).toHaveAttribute('data-motion', 'off');
  });

  it('con animations=true las secciones se animan', () => {
    const { container } = render(
      <ThemeProvider presetSlug="modern-dark">
        <MotionSection>contenido</MotionSection>
      </ThemeProvider>,
    );
    expect(container.querySelector('section')).toHaveAttribute('data-motion', 'on');
  });

  describe('tokens explícitos (tema del panel)', () => {
    it('tienen prioridad sobre el preset y el perfil, y data-theme lleva el nombre', () => {
      const { container } = render(
        <ThemeProvider
          tokens={ADMIN_THEMES['admin-light']}
          name="admin-light"
          presetSlug="elegant"
          profileTokens={{ colors: { accent: '#ff0000' } }}
        >
          <Probe />
        </ThemeProvider>,
      );
      const root = rootOf(container);
      expect(root).toHaveAttribute('data-theme', 'admin-light');
      expect(root).toHaveAttribute('data-mode', 'light');
      expect(root).not.toHaveClass('dark');
      expect(root.style.getPropertyValue('--t-bg')).toBe('#f8fafc');
      expect(screen.getByTestId('probe')).toHaveTextContent('#0284c7|explicit|-|false');
    });

    it('cambia de admin-light a admin-dark sin remontar el árbol', () => {
      const { container, rerender } = render(
        <ThemeProvider tokens={ADMIN_THEMES['admin-light']} name="admin-light">
          <Probe />
        </ThemeProvider>,
      );
      const probe = screen.getByTestId('probe');
      rerender(
        <ThemeProvider tokens={ADMIN_THEMES['admin-dark']} name="admin-dark">
          <Probe />
        </ThemeProvider>,
      );
      expect(rootOf(container)).toHaveAttribute('data-theme', 'admin-dark');
      expect(rootOf(container)).toHaveClass('dark');
      expect(screen.getByTestId('probe')).toBe(probe);
    });
  });

  describe('color-scheme del documento (relook-theme-tokens, D5)', () => {
    afterEach(() => {
      document.documentElement.style.colorScheme = '';
    });

    it('con documentColorScheme sigue al modo del tema y se restaura al desmontar', () => {
      document.documentElement.style.colorScheme = 'dark';
      const { rerender, unmount } = render(
        <ThemeProvider presetSlug="modern-dark" documentColorScheme>
          <Probe />
        </ThemeProvider>,
      );
      expect(document.documentElement.style.colorScheme).toBe('dark');

      rerender(
        <ThemeProvider presetSlug="modern-light" documentColorScheme>
          <Probe />
        </ThemeProvider>,
      );
      expect(document.documentElement.style.colorScheme).toBe('light');

      unmount();
      expect(document.documentElement.style.colorScheme).toBe('dark');
    });

    it('sin la prop no toca el documento (previews del constructor)', () => {
      document.documentElement.style.colorScheme = 'dark';
      const { container } = render(
        <ThemeProvider presetSlug="modern-light">
          <Probe />
        </ThemeProvider>,
      );
      expect(rootOf(container).style.colorScheme).toBe('light');
      expect(document.documentElement.style.colorScheme).toBe('dark');
    });
  });
});
