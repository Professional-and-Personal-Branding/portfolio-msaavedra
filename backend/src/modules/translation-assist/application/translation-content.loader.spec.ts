import { TranslationContentLoader } from './translation-content.loader';

/** Repositorio doble que solo ofrece lecturas: llamar a cualquier otro método rompe el test. */
function readOnly(read: 'findOne' | 'findAll', value: unknown) {
  const reader = jest.fn(() => Promise.resolve(value));
  const target = { [read]: reader };
  const strict = new Proxy(target, {
    get: (obj, name) => {
      if (name in obj) return (obj as Record<string | symbol, unknown>)[name];
      throw new Error(`escritura o lectura no prevista: ${String(name)}`);
    },
  });
  return { reader, strict };
}

describe('TranslationContentLoader (R5: solo lee)', () => {
  it('hace una lectura por repositorio, nueve en total, y nada más', async () => {
    const profile = readOnly('findOne', null);
    const others = Array.from({ length: 8 }, () => readOnly('findAll', []));
    const [experiences, skills, education, certifications, projects, repositories, links, curated] =
      others;
    const loader = new TranslationContentLoader(
      profile.strict as never,
      experiences.strict as never,
      skills.strict as never,
      education.strict as never,
      certifications.strict as never,
      projects.strict as never,
      repositories.strict as never,
      links.strict as never,
      curated.strict as never,
    );
    const content = await loader.load();
    expect(content.profile).toBeNull();
    expect(content.curatedProfiles).toEqual([]);
    for (const { reader } of [profile, ...others]) expect(reader).toHaveBeenCalledTimes(1);
  });
});
