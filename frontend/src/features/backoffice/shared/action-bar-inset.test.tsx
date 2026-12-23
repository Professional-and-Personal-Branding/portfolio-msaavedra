import { render, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ActionBarInsetProvider } from './action-bar-inset';
import { useActionBarInset, useRegisterActionBar } from './use-action-bar-inset';

function Bar() {
  useRegisterActionBar();
  return null;
}

function Probe({ onValue }: { onValue: (value: boolean) => void }) {
  onValue(useActionBarInset());
  return null;
}

describe('ActionBarInsetProvider', () => {
  it('lleva la cuenta de dos barras montadas y desmontadas en distinto orden, sin bajar de cero', () => {
    const seen: boolean[] = [];
    const tree = (a: boolean, b: boolean) => (
      <ActionBarInsetProvider>
        <Probe onValue={(value) => seen.push(value)} />
        {a && <Bar />}
        {b && <Bar />}
      </ActionBarInsetProvider>
    );
    const { rerender } = render(tree(true, true));
    expect(seen.at(-1)).toBe(true);
    rerender(tree(true, false));
    expect(seen.at(-1)).toBe(true); // queda una
    rerender(tree(false, false));
    expect(seen.at(-1)).toBe(false);
    rerender(tree(false, true));
    expect(seen.at(-1)).toBe(true);
    rerender(tree(false, false));
    expect(seen.at(-1)).toBe(false);
  });

  it('sin proveedor no hay barras y registrar no falla', () => {
    const { result } = renderHook(() => {
      useRegisterActionBar();
      return useActionBarInset();
    });
    expect(result.current).toBe(false);
  });
});
