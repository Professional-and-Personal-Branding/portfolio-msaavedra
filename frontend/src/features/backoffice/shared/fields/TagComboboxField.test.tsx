import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/components/ui/tooltip';
import {
  makeAdminCuratedProfile,
  makeAdminExperience,
  makeAdminRepository,
} from '@/test/fixtures/admin';
import { buildTagVocabulary, type TagVocabulary } from '../tags/tag-vocabulary';
import { TagComboboxField, type TagComboboxFieldProps } from './TagComboboxField';

const VOCABULARY: TagVocabulary = buildTagVocabulary({
  experiences: [
    makeAdminExperience({ id: 'e1', tags: ['java', 'spring-boot', 'microservices'] }),
    makeAdminExperience({ id: 'e2', tags: ['java', 'solo-oculto'], visible: false }),
  ],
  categories: [
    {
      id: 'c1',
      name: { es: 'Cat', en: 'Cat' },
      order: 0,
      skills: [
        { id: 's1', categoryId: 'c1', name: 'Python', tags: ['python'], order: 0 },
        { id: 's2', categoryId: 'c1', name: 'Full', tags: ['fullstack'], order: 1 },
      ],
    },
  ],
  projects: [],
  repositories: [makeAdminRepository({ tags: ['fullstack'] })],
  profiles: [
    makeAdminCuratedProfile({ id: 'p1', filterTags: ['microservices', 'spring-boot', 'java'] }),
    makeAdminCuratedProfile({ id: 'p2', filterTags: ['python'], archivedAt: '2026-01-01' }),
    makeAdminCuratedProfile({ id: 'p3', filterTags: ['huerfano'] }),
  ],
});

function Harness({
  initial = [],
  onValue,
  ...props
}: Partial<TagComboboxFieldProps> & { initial?: string[]; onValue?: (v: string[]) => void }) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <TooltipProvider>
      <form onSubmit={(event) => event.preventDefault()}>
        <TagComboboxField
          label="Tags"
          context="item"
          vocabulary={VOCABULARY}
          value={value}
          onChange={(next) => {
            setValue(next);
            onValue?.(next);
          }}
          {...props}
        />
      </form>
    </TooltipProvider>
  );
}

const field = () => screen.getByRole('combobox', { name: 'Tags' });
const chips = () => [...document.querySelectorAll('li.chip')].map((li) => li.textContent?.trim());

describe('TagComboboxField', () => {
  it('Elegir con las flechas: la lista se abre y aria-activedescendant apunta a la opción', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(field());
    await user.keyboard('ja');
    await user.keyboard('{ArrowDown}');

    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveAttribute('aria-autocomplete', 'list');
    const listbox = screen.getByRole('listbox', { name: 'Sugerencias de Tags' });
    expect(field()).toHaveAttribute('aria-controls', listbox.id);
    const java = within(listbox).getByRole('option', { name: 'java' });
    expect(field()).toHaveAttribute('aria-activedescendant', java.id);
    expect(java).toHaveAttribute('aria-selected', 'true');
    expect(field()).toHaveFocus();
  });

  it('las flechas no dan la vuelta', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(field());
    await user.keyboard('s{ArrowDown}{ArrowUp}{ArrowUp}');
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(options.at(-1)).toHaveAttribute('aria-selected', 'true');
  });

  it('Enter agrega la opción activa, vacía el campo, cierra la lista y no envía el formulario', async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    render(
      <TooltipProvider>
        <form onSubmit={submit}>
          <Harness />
        </form>
      </TooltipProvider>,
    );
    await user.click(field());
    await user.keyboard('ja{ArrowDown}{Enter}');

    expect(chips()).toEqual(['java']);
    expect(field()).toHaveValue('');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it('Enter sin opción activa agrega lo escrito', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    await user.click(field());
    await user.keyboard('kafka-streams{Enter}');
    expect(onValue).toHaveBeenLastCalledWith(['kafka-streams']);
  });

  it('Tab cierra la lista sin agregar y deja pasar el foco', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(field());
    await user.keyboard('ja{ArrowDown}{Tab}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(chips()).toEqual([]);
    expect(field()).not.toHaveFocus();
  });

  it('Elegir con el mouse agrega la opción y el foco sigue en el campo', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(field());
    await user.keyboard('spr');
    await user.click(screen.getByRole('option', { name: 'spring-boot' }));

    expect(chips()).toEqual(['spring-boot']);
    expect(field()).toHaveFocus();
  });

  it('Cantidad anunciada: la región de estado dice cuántas sugerencias hay', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const status = screen.getByRole('status');
    await user.click(field());
    await user.keyboard('jav');
    // «java» y la opción de crear «jav».
    expect(status).toHaveTextContent('2 sugerencias');
    await user.keyboard('a');
    expect(status).toHaveTextContent('1 sugerencia');
  });

  it('Reusar el existente: «JAVA» agrega java y no ofrece crear «JAVA»', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    await user.click(field());
    await user.keyboard('JAVA');
    expect(screen.queryByRole('option', { name: /Agregar/ })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onValue).toHaveBeenLastCalledWith(['java']);
  });

  it('Reusar el existente con el botón +', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    await user.click(field());
    await user.paste('SPRING-BOOT');
    await user.click(screen.getByRole('button', { name: 'Agregar Tags' }));
    expect(onValue).toHaveBeenLastCalledWith(['spring-boot']);
  });

  it('Ya elegido: no se sugiere y escribirlo de nuevo no duplica', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness initial={['java']} onValue={onValue} />);
    await user.click(field());
    await user.keyboard('ja');
    expect(screen.queryByRole('option', { name: 'java' })).not.toBeInTheDocument();
    await user.clear(field());
    await user.keyboard('JAVA{Enter}');
    expect(onValue).not.toHaveBeenCalled();
    expect(chips()).toEqual(['java']);
  });

  it('Tag nuevo: la última opción lo marca', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(field());
    await user.keyboard('kafka-streams');
    const options = screen.getAllByRole('option');
    expect(options.at(-1)).toHaveAccessibleName(
      'Agregar "kafka-streams" — tag nuevo: no lo usa ningún perfil',
    );
  });

  it('Solo lo filtra un perfil archivado: la opción dice «ningún perfil lo filtra»', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(field());
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'python — ningún perfil lo filtra' })).toBeVisible();
    // Lo filtra un perfil activo: sin marca.
    expect(screen.getByRole('option', { name: 'microservices' })).toBeVisible();
  });

  it('Filtro sin ítems: la opción de crear y la sugerencia sin ítems', async () => {
    const user = userEvent.setup();
    render(<Harness context="filter" />);
    await user.click(field());
    await user.keyboard('kafka');
    expect(screen.getAllByRole('option').at(-1)).toHaveAccessibleName(
      'Agregar "kafka" — tag nuevo: ningún ítem lo usa',
    );
    await user.clear(field());
    await user.keyboard('huer');
    expect(screen.getByRole('option', { name: 'huerfano — ningún ítem lo usa' })).toBeVisible();
  });

  it('Solo en ítems ocultos, pero un tag con una skill visible no se marca', async () => {
    const user = userEvent.setup();
    render(<Harness context="filter" />);
    await user.click(field());
    await user.keyboard('solo');
    expect(
      screen.getByRole('option', { name: 'solo-oculto — solo en ítems ocultos' }),
    ).toBeVisible();
    await user.clear(field());
    await user.keyboard('full');
    expect(screen.getByRole('option', { name: 'fullstack' })).toBeVisible();
  });

  it('Chip sin ítems antes de guardar: el chip de filtro lleva su marca como texto', async () => {
    const user = userEvent.setup();
    render(<Harness context="filter" initial={['kafka', 'java']} />);
    expect(chips()).toEqual(['kafka — ningún ítem lo usa', 'java']);
    await user.click(field());
  });

  it('Una lista falla: sin vocabulario agrega lo escrito, sin lista ni marcas', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness vocabulary={null} context="filter" onValue={onValue} />);
    await user.click(field());
    await user.keyboard('ja');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await user.keyboard('{ArrowDown}va{Enter}');
    expect(onValue).toHaveBeenLastCalledWith(['java']);
    expect(chips()).toEqual(['java']);
  });

  it('Escape cierra la lista y deja el texto', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(field());
    await user.keyboard('ja{Escape}');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(field()).toHaveValue('ja');
  });

  it('Ctrl+S con la lista abierta llega a window y no agrega nada', async () => {
    const user = userEvent.setup();
    const seen = vi.fn();
    window.addEventListener('keydown', seen);
    render(<Harness />);
    await user.click(field());
    await user.keyboard('ja{ArrowDown}');
    await user.keyboard('{Control>}s{/Control}');
    window.removeEventListener('keydown', seen);

    expect(seen.mock.calls.some(([event]) => event.key === 's' && event.ctrlKey)).toBe(true);
    expect(chips()).toEqual([]);
  });

  it('quitar un chip lo saca de la lista', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['java', 'python']} />);
    await user.click(screen.getByRole('button', { name: 'Quitar java' }));
    expect(chips()).toEqual(['python']);
  });

  it('axe: sin violaciones graves con la lista abierta', async () => {
    const user = userEvent.setup();
    render(<Harness context="filter" initial={['kafka']} />);
    await user.click(field());
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    // jsdom no calcula estilos: el contraste lo verifica `a11y:check` sobre la app real.
    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    const serious = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
