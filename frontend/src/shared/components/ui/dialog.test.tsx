import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TagComboboxField } from '@/features/backoffice/shared/fields/TagComboboxField';
import { buildTagVocabulary } from '@/features/backoffice/shared/tags/tag-vocabulary';
import { TooltipProvider } from '@/shared/components/ui/tooltip';
import { makeAdminExperience } from '@/test/fixtures/admin';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from './dialog';

const vocabulary = buildTagVocabulary({
  experiences: [makeAdminExperience({ tags: ['java'] })],
  categories: [],
  projects: [],
  repositories: [],
  profiles: [],
});

function WithCombobox({
  onOpenChange,
  onEscapeKeyDown,
}: {
  onOpenChange: (open: boolean) => void;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
}) {
  const [tags, setTags] = useState<string[]>([]);
  return (
    <TooltipProvider>
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent onEscapeKeyDown={onEscapeKeyDown}>
          <DialogTitle>Formulario</DialogTitle>
          <DialogDescription>Descripción</DialogDescription>
          <TagComboboxField
            label="Tags"
            context="item"
            vocabulary={vocabulary}
            value={tags}
            onChange={setTags}
          />
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}

describe('DialogContent: Escape y combobox', () => {
  it('Primer Escape: cierra la lista y el diálogo no pide cerrarse', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<WithCombobox onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole('combobox', { name: 'Tags' }));
    await user.keyboard('ja');
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');

    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('Segundo Escape: el diálogo pide cerrarse', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<WithCombobox onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole('combobox', { name: 'Tags' }));
    await user.keyboard('ja{Escape}{Escape}');

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Otro diálogo sin combobox: Escape pide cerrar como antes', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Simple</DialogTitle>
          <DialogDescription>Descripción</DialogDescription>
          <input aria-label="Nombre" />
        </DialogContent>
      </Dialog>,
    );
    await user.click(screen.getByLabelText('Nombre'));
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('un onEscapeKeyDown propio sigue recibiendo el evento', async () => {
    const user = userEvent.setup();
    const onEscapeKeyDown = vi.fn();
    render(<WithCombobox onOpenChange={vi.fn()} onEscapeKeyDown={onEscapeKeyDown} />);
    await user.click(screen.getByRole('combobox', { name: 'Tags' }));
    await user.keyboard('ja{Escape}');
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
  });
});

describe('DialogContent: cierre localizado (D7 de relook-components)', () => {
  it('el botón de cierre se llama «Cerrar» por defecto', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Nueva experiencia</DialogTitle>
          <DialogDescription>Descripción</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('closeLabel cambia el nombre del botón de cierre y del pie', () => {
    render(
      <Dialog open>
        <DialogContent closeLabel="Close">
          <DialogTitle>New</DialogTitle>
          <DialogDescription>Description</DialogDescription>
          <DialogFooter showCloseButton closeLabel="Dismiss" />
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  });
});
