/**
 * Test de arquitectura: hace verificable la regla de dependencia de CLAUDE.md.
 *   domain      → no importa @nestjs/*, @prisma/client ni nada de infrastructure/application
 *   application → no importa @prisma/client ni infrastructure
 */
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.resolve(__dirname, '../src');

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts') ? [full] : [];
  });
}

function importsOf(file: string): string[] {
  const source = fs.readFileSync(file, 'utf-8');
  const regex = /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]/g;
  const found: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(source)) !== null) found.push(match[1]);
  return found;
}

function filesIn(layer: 'domain' | 'application'): string[] {
  const moduleDirs = fs.existsSync(path.join(SRC, 'modules'))
    ? fs
        .readdirSync(path.join(SRC, 'modules'), { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => path.join(SRC, 'modules', d.name, layer))
    : [];
  const shared =
    layer === 'domain'
      ? [path.join(SRC, 'shared', 'domain')]
      : [path.join(SRC, 'shared', 'application')];
  return [...moduleDirs, ...shared].flatMap(walk);
}

function violations(files: string[], forbidden: RegExp[]): string[] {
  return files.flatMap((file) =>
    importsOf(file)
      .filter((imp) => forbidden.some((rule) => rule.test(imp)))
      .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
  );
}

describe('Regla de dependencia (Clean Architecture)', () => {
  it('existen archivos de dominio y aplicación que auditar', () => {
    expect(filesIn('domain').length).toBeGreaterThan(0);
    expect(filesIn('application').length).toBeGreaterThan(0);
  });

  it('domain no depende de NestJS, Prisma, application ni infrastructure', () => {
    const found = violations(filesIn('domain'), [
      /^@nestjs\//,
      /^@prisma\/client/,
      /(^|\/)infrastructure(\/|$)/,
      /(^|\/)application(\/|$)/,
    ]);
    expect(found).toEqual([]);
  });

  it('application no depende de Prisma ni de infrastructure', () => {
    const found = violations(filesIn('application'), [
      /^@prisma\/client/,
      /(^|\/)infrastructure(\/|$)/,
    ]);
    expect(found).toEqual([]);
  });

  // add-share-links (D10): cada módulo escribe solo su agregado y la dependencia va en un sentido.
  it('curated-profile no importa nada de analytics/infrastructure', () => {
    const files = walk(path.join(SRC, 'modules', 'curated-profile'));
    expect(files.length).toBeGreaterThan(0);
    expect(violations(files, [/analytics\/infrastructure/])).toEqual([]);
  });

  it('analytics lee ShareLink pero nunca lo escribe', () => {
    const files = walk(path.join(SRC, 'modules', 'analytics'));
    const writers = files.filter((file) =>
      /\.shareLink\.(create|createMany|update|updateMany|upsert|delete|deleteMany)/.test(
        fs.readFileSync(file, 'utf-8'),
      ),
    );
    expect(writers.map((file) => path.relative(SRC, file))).toEqual([]);
  });

  // add-integrations-foundation (D1): la ruta pública no depende de las integraciones.
  // add-github-code-evidence (D2): `featured-repository` también lee la evidencia de la base y no
  // conoce al conector que la escribe.
  it.each(['curated-profile', 'profile', 'analytics', 'featured-repository'])(
    'modules/%s no importa nada de modules/integrations',
    (name) => {
      const files = walk(path.join(SRC, 'modules', name));
      expect(files.length).toBeGreaterThan(0);
      expect(
        violations(files, [/(^|\/)modules\/integrations(\/|$)/, /(^|\/)integrations\//]),
      ).toEqual([]);
    },
  );

  it('el composer del perfil curado no importa de integrations', () => {
    const composer = walk(path.join(SRC, 'modules', 'curated-profile')).filter((file) =>
      /composer/i.test(path.basename(file)),
    );
    expect(composer.length).toBeGreaterThan(0);
    expect(violations(composer, [/integrations/])).toEqual([]);
  });

  // add-github-code-evidence (D2): solo el almacén del conector `github` escribe RepositoryEvidence
  // (el borrado en cascada lo hace la base al borrar el repositorio destacado).
  const WRITES_REPOSITORY_EVIDENCE =
    /\.repositoryEvidence\.(create|createMany|update|updateMany|upsert|delete|deleteMany)/;
  const EVIDENCE_WRITER = 'prisma-code-evidence.store.ts';

  const evidenceWriters = (files: string[]): string[] =>
    files
      .filter((file) => WRITES_REPOSITORY_EVIDENCE.test(fs.readFileSync(file, 'utf-8')))
      .filter((file) => path.basename(file) !== EVIDENCE_WRITER)
      .map((file) => path.relative(SRC, file));

  it('solo prisma-code-evidence.store.ts escribe repositoryEvidence', () => {
    const files = walk(SRC);
    expect(files.some((file) => path.basename(file) === EVIDENCE_WRITER)).toBe(true);
    expect(evidenceWriters(files)).toEqual([]);
  });

  it('el escritor permitido existe y realmente escribe (la regla no está vacía)', () => {
    const store = walk(SRC).find((file) => path.basename(file) === EVIDENCE_WRITER);
    expect(store).toBeDefined();
    expect(WRITES_REPOSITORY_EVIDENCE.test(fs.readFileSync(store as string, 'utf-8'))).toBe(true);
  });

  it('autocontrol: la regla detecta un escritor de ejemplo y deja pasar una lectura', () => {
    const probe = path.join(__dirname, '__arch_probe_evidence__.ts');
    fs.writeFileSync(
      probe,
      'export const f = (prisma: unknown) => prisma.repositoryEvidence.upsert({});\n',
    );
    try {
      expect(evidenceWriters([probe])).toHaveLength(1);
    } finally {
      fs.unlinkSync(probe);
    }
    fs.writeFileSync(
      probe,
      'export const f = (prisma: unknown) => prisma.repositoryEvidence.findUnique({});\n',
    );
    try {
      expect(evidenceWriters([probe])).toEqual([]);
    } finally {
      fs.unlinkSync(probe);
    }
  });

  // add-job-posting-intake (D19): `job-posting` sugiere y `curated-profile` crea; la dependencia
  // va en un sentido y por el puerto de lectura.
  const WRITES_CURATED_PROFILE =
    /\.curatedProfile\.(create|createMany|update|updateMany|upsert|delete|deleteMany)/;

  /** Regla 1: nada de `job-posting` importa una ruta de `curated-profile/`. */
  const jobPostingImportsCuratedProfile = (files: string[]): string[] =>
    violations(files, [/curated-profile\//]);

  /** Regla 2: nada de `job-posting` escribe `CuratedProfile`. */
  const jobPostingWritesCuratedProfile = (files: string[]): string[] =>
    files
      .filter((file) => WRITES_CURATED_PROFILE.test(fs.readFileSync(file, 'utf-8')))
      .map((file) => path.relative(SRC, file));

  const JOB_POSTING_PORTS = /(^|\/)job-posting\/application\/ports\//;
  const JOB_POSTING_MODULE = /(^|\/)job-posting\/job-posting\.module$/;
  /** Los únicos casos de uso de `curated-profile` que leen la vacante por el puerto (D12). */
  const JOB_POSTING_CONSUMERS = [
    'create-curated-profile-from-job-posting.use-case.ts',
    'suggest-base-profiles.use-case.ts',
  ];

  /** Regla 3: `curated-profile` solo importa de `job-posting/` los puertos (y el módulo, desde su módulo). */
  const curatedProfileImportsMoreThanPorts = (files: string[]): string[] =>
    files.flatMap((file) =>
      importsOf(file)
        .filter((imp) => /(^|\/)job-posting\//.test(imp))
        .filter(
          (imp) =>
            !JOB_POSTING_PORTS.test(imp) &&
            !(path.basename(file) === 'curated-profile.module.ts' && JOB_POSTING_MODULE.test(imp)),
        )
        .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
    );

  /** Regla 4: fuera de su módulo y de los dos casos de uso consumidores, nadie de `curated-profile` importa `job-posting/`. */
  const curatedProfileImportsJobPostingOutsideAllowed = (files: string[]): string[] =>
    violations(
      files.filter(
        (file) =>
          path.basename(file) !== 'curated-profile.module.ts' &&
          !JOB_POSTING_CONSUMERS.includes(path.basename(file)),
      ),
      [/(^|\/)job-posting(\/|$)/],
    );

  const jobPostingFiles = (): string[] => walk(path.join(SRC, 'modules', 'job-posting'));
  const curatedProfileFiles = (): string[] => walk(path.join(SRC, 'modules', 'curated-profile'));

  it('job-posting no importa nada de curated-profile (regla 1)', () => {
    expect(jobPostingFiles().length).toBeGreaterThan(0);
    expect(jobPostingImportsCuratedProfile(jobPostingFiles())).toEqual([]);
  });

  it('job-posting no escribe CuratedProfile (regla 2)', () => {
    expect(jobPostingWritesCuratedProfile(jobPostingFiles())).toEqual([]);
  });

  it('curated-profile solo importa de job-posting su puerto de lectura (regla 3)', () => {
    expect(curatedProfileFiles().length).toBeGreaterThan(0);
    expect(curatedProfileImportsMoreThanPorts(curatedProfileFiles())).toEqual([]);
  });

  it('solo el módulo y los dos casos de uso consumidores de curated-profile importan job-posting (regla 4)', () => {
    expect(curatedProfileImportsJobPostingOutsideAllowed(curatedProfileFiles())).toEqual([]);
  });

  describe('autocontrol de las reglas de job-posting', () => {
    const withProbe = (
      name: string,
      body: string,
      check: (files: string[]) => string[],
    ): string[] => {
      const tmp = path.join(__dirname, name);
      fs.writeFileSync(tmp, body);
      try {
        return check([tmp]);
      } finally {
        fs.unlinkSync(tmp);
      }
    };

    it('la regla 1 detecta un import de curated-profile', () => {
      const found = withProbe(
        '__arch_probe_jp1__.ts',
        "import { X } from '../src/modules/curated-profile/domain/entities/curated-profile.entity';\nexport const x = X;\n",
        jobPostingImportsCuratedProfile,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 2 detecta una escritura de CuratedProfile', () => {
      const found = withProbe(
        '__arch_probe_jp2__.ts',
        'export const f = (prisma: unknown) => prisma.curatedProfile.create({});\n',
        jobPostingWritesCuratedProfile,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 3 detecta un import de job-posting que no es un puerto', () => {
      const found = withProbe(
        '__arch_probe_jp3__.ts',
        "import { X } from '../src/modules/job-posting/domain/entities/job-posting.entity';\nexport const x = X;\n",
        curatedProfileImportsMoreThanPorts,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 3 acepta un puerto', () => {
      const found = withProbe(
        '__arch_probe_jp3b__.ts',
        "import { X } from '../src/modules/job-posting/application/ports/job-posting.reader';\nexport const x = X;\n",
        curatedProfileImportsMoreThanPorts,
      );
      expect(found).toEqual([]);
    });

    it('la regla 4 detecta un import de job-posting fuera de los archivos permitidos', () => {
      const found = withProbe(
        '__arch_probe_jp4__.ts',
        "import { X } from '../src/modules/job-posting/application/ports/job-posting.reader';\nexport const x = X;\n",
        curatedProfileImportsJobPostingOutsideAllowed,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 4 acepta el caso de uso de los perfiles base sugeridos', () => {
      const found = withProbe(
        'suggest-base-profiles.use-case.ts',
        "import { X } from '../src/modules/job-posting/application/ports/job-posting.reader';\nexport const x = X;\n",
        curatedProfileImportsJobPostingOutsideAllowed,
      );
      expect(found).toEqual([]);
    });
  });

  // add-application-from-job-posting (D13): `application-tracking` orquesta el registro de una
  // postulación sin importar repositorios ajenos ni escribir tablas que no son suyas.
  const WRITES_FOREIGN_MODEL =
    /\.(shareLink|curatedProfile|jobPosting|profileView)\.(create|createMany|update|updateMany|upsert|delete|deleteMany)/;
  const CURATED_PROFILE_PORTS = /(^|\/)curated-profile\/application\/ports\//;
  const CURATED_PROFILE_MODULE = /(^|\/)curated-profile\/curated-profile\.module$/;

  /** Regla 1: nada de `application-tracking` importa una ruta de `job-posting/`. */
  const trackingImportsJobPosting = (files: string[]): string[] =>
    violations(files, [/(^|\/)job-posting(\/|$)/]);

  /** Regla 2: de `curated-profile/` solo los puertos (y su módulo, desde el módulo de tracking). */
  const trackingImportsMoreThanPorts = (files: string[]): string[] =>
    files.flatMap((file) =>
      importsOf(file)
        .filter((imp) => /(^|\/)curated-profile\//.test(imp))
        .filter(
          (imp) =>
            !CURATED_PROFILE_PORTS.test(imp) &&
            !(
              path.basename(file) === 'application-tracking.module.ts' &&
              CURATED_PROFILE_MODULE.test(imp)
            ),
        )
        .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
    );

  /** Regla 3: ningún archivo escribe con Prisma otro modelo que `application`. */
  const trackingWritesForeignModel = (files: string[]): string[] =>
    files
      .filter((file) => WRITES_FOREIGN_MODEL.test(fs.readFileSync(file, 'utf-8')))
      .map((file) => path.relative(SRC, file));

  const trackingFiles = (): string[] => walk(path.join(SRC, 'modules', 'application-tracking'));

  it('application-tracking no importa nada de job-posting (regla 1)', () => {
    expect(trackingFiles().length).toBeGreaterThan(0);
    expect(trackingImportsJobPosting(trackingFiles())).toEqual([]);
  });

  it('application-tracking importa de curated-profile solo puertos y su módulo (regla 2)', () => {
    expect(trackingImportsMoreThanPorts(trackingFiles())).toEqual([]);
  });

  it('application-tracking no escribe ShareLink, CuratedProfile, JobPosting ni ProfileView (regla 3)', () => {
    expect(trackingWritesForeignModel(trackingFiles())).toEqual([]);
  });

  it('el puerto SHARE_LINK_ISSUER realmente se importa desde application-tracking (la regla 2 no está vacía)', () => {
    const imports = trackingFiles().flatMap((file) => importsOf(file));
    expect(imports.some((imp) => CURATED_PROFILE_PORTS.test(imp))).toBe(true);
  });

  describe('autocontrol de las reglas de application-tracking', () => {
    const withProbe = (
      name: string,
      body: string,
      check: (files: string[]) => string[],
    ): string[] => {
      const tmp = path.join(__dirname, name);
      fs.writeFileSync(tmp, body);
      try {
        return check([tmp]);
      } finally {
        fs.unlinkSync(tmp);
      }
    };

    it('la regla 1 detecta un import de job-posting', () => {
      const found = withProbe(
        '__arch_probe_at1__.ts',
        "import { X } from '../src/modules/job-posting/application/ports/job-posting.reader';\nexport const x = X;\n",
        trackingImportsJobPosting,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 2 detecta un import de un caso de uso de curated-profile', () => {
      const found = withProbe(
        '__arch_probe_at2__.ts',
        "import { X } from '../src/modules/curated-profile/application/use-cases/admin/share-links.use-cases';\nexport const x = X;\n",
        trackingImportsMoreThanPorts,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 2 acepta el puerto del emisor de enlaces', () => {
      const found = withProbe(
        '__arch_probe_at2b__.ts',
        "import { X } from '../src/modules/curated-profile/application/ports/share-link-issuer';\nexport const x = X;\n",
        trackingImportsMoreThanPorts,
      );
      expect(found).toEqual([]);
    });

    it('la regla 3 detecta una escritura de ShareLink y deja pasar una lectura', () => {
      expect(
        withProbe(
          '__arch_probe_at3__.ts',
          'export const f = (prisma: unknown) => prisma.shareLink.create({});\n',
          trackingWritesForeignModel,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_at3b__.ts',
          'export const f = (prisma: unknown) => prisma.shareLink.findUnique({});\n',
          trackingWritesForeignModel,
        ),
      ).toEqual([]);
    });
  });

  // add-curated-profile-health (D15): `cv-consistency` lee `curated-profile` por su dominio y por
  // el puerto del inspector, lee `analytics` solo por su dominio y no escribe nada con Prisma.
  const CURATED_PROFILE_ALLOWED = /(^|\/)curated-profile\/(domain\/|application\/ports\/)/;
  const ANALYTICS_DOMAIN = /(^|\/)analytics\/domain\//;
  const MODULE_IMPORT = (name: string) => new RegExp(`(^|/)${name}/${name}\\.module$`);
  const WRITES_ANYTHING =
    /\.\w+\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(|\b(INSERT\s+INTO|UPDATE\s+"?\w+"?\s+SET|DELETE\s+FROM)\b/i;

  /** Regla 1: de `curated-profile/` solo `domain/` y `application/ports/` (y su módulo, desde el módulo). */
  const healthImportsMoreThanDomainAndPorts = (files: string[]): string[] =>
    files.flatMap((file) =>
      importsOf(file)
        .filter((imp) => /(^|\/)curated-profile\//.test(imp))
        .filter(
          (imp) =>
            !CURATED_PROFILE_ALLOWED.test(imp) &&
            !(
              path.basename(file) === 'cv-consistency.module.ts' &&
              MODULE_IMPORT('curated-profile').test(imp)
            ),
        )
        .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
    );

  /** Regla 2: de `analytics/` solo `domain/` (y su módulo, desde el módulo). */
  const healthImportsMoreThanAnalyticsDomain = (files: string[]): string[] =>
    files.flatMap((file) =>
      importsOf(file)
        .filter((imp) => /(^|\/)analytics\//.test(imp))
        .filter(
          (imp) =>
            !ANALYTICS_DOMAIN.test(imp) &&
            !(
              path.basename(file) === 'cv-consistency.module.ts' &&
              MODULE_IMPORT('analytics').test(imp)
            ),
        )
        .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
    );

  /** Regla 3: ningún archivo escribe con Prisma ni con SQL crudo. */
  const healthWrites = (files: string[]): string[] =>
    files
      .filter((file) => WRITES_ANYTHING.test(fs.readFileSync(file, 'utf-8')))
      .map((file) => path.relative(SRC, file));

  const cvConsistencyFiles = (): string[] => walk(path.join(SRC, 'modules', 'cv-consistency'));

  it('cv-consistency importa de curated-profile solo dominio, puertos y su módulo (regla 1)', () => {
    expect(cvConsistencyFiles().length).toBeGreaterThan(0);
    expect(healthImportsMoreThanDomainAndPorts(cvConsistencyFiles())).toEqual([]);
  });

  it('cv-consistency importa de analytics solo su dominio y su módulo (regla 2)', () => {
    expect(healthImportsMoreThanAnalyticsDomain(cvConsistencyFiles())).toEqual([]);
  });

  it('cv-consistency no escribe con Prisma ni con SQL (regla 3)', () => {
    expect(healthWrites(cvConsistencyFiles())).toEqual([]);
  });

  it('el puerto CURATED_PROFILE_INSPECTOR realmente se importa desde cv-consistency (la regla 1 no está vacía)', () => {
    const imports = cvConsistencyFiles().flatMap((file) => importsOf(file));
    expect(imports.some((imp) => /curated-profile\/application\/ports\//.test(imp))).toBe(true);
  });

  describe('autocontrol de las reglas de cv-consistency', () => {
    const withProbe = (
      name: string,
      body: string,
      check: (files: string[]) => string[],
    ): string[] => {
      const tmp = path.join(__dirname, name);
      fs.writeFileSync(tmp, body);
      try {
        return check([tmp]);
      } finally {
        fs.unlinkSync(tmp);
      }
    };

    it('Import prohibido: la regla 1 detecta el composer de curated-profile', () => {
      const found = withProbe(
        '__arch_probe_cv1__.ts',
        "import { X } from '../src/modules/curated-profile/application/services/curated-profile.composer';\nexport const x = X;\n",
        healthImportsMoreThanDomainAndPorts,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 1 detecta un import de infrastructure de curated-profile', () => {
      const found = withProbe(
        '__arch_probe_cv1b__.ts',
        "import { X } from '../src/modules/curated-profile/infrastructure/persistence/prisma-share-link.repository';\nexport const x = X;\n",
        healthImportsMoreThanDomainAndPorts,
      );
      expect(found).toHaveLength(1);
    });

    it('Puerto permitido: la regla 1 acepta el puerto del inspector y el dominio', () => {
      expect(
        withProbe(
          '__arch_probe_cv1c__.ts',
          "import { X } from '../src/modules/curated-profile/application/ports/curated-profile-inspector';\nexport const x = X;\n",
          healthImportsMoreThanDomainAndPorts,
        ),
      ).toEqual([]);
      expect(
        withProbe(
          '__arch_probe_cv1d__.ts',
          "import { X } from '../src/modules/curated-profile/domain/services/select-by-tags';\nexport const x = X;\n",
          healthImportsMoreThanDomainAndPorts,
        ),
      ).toEqual([]);
    });

    it('la regla 2 detecta un import de analytics que no es de dominio y acepta el de dominio', () => {
      expect(
        withProbe(
          '__arch_probe_cv2__.ts',
          "import { X } from '../src/modules/analytics/application/use-cases/get-analytics.use-case';\nexport const x = X;\n",
          healthImportsMoreThanAnalyticsDomain,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_cv2b__.ts',
          "import { X } from '../src/modules/analytics/domain/repositories/profile-view.repository';\nexport const x = X;\n",
          healthImportsMoreThanAnalyticsDomain,
        ),
      ).toEqual([]);
    });

    it('la regla 3 detecta una escritura de ejemplo y deja pasar una lectura', () => {
      expect(
        withProbe(
          '__arch_probe_cv3__.ts',
          'export const f = (prisma: unknown) => prisma.shareLink.update({});\n',
          healthWrites,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_cv3b__.ts',
          'export const f = (prisma: unknown) => prisma.$executeRaw`DELETE FROM "ShareLink"`;\n',
          healthWrites,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_cv3c__.ts',
          'export const f = (prisma: unknown) => prisma.shareLink.groupBy({});\n',
          healthWrites,
        ),
      ).toEqual([]);
    });
  });

  it('el detector realmente detecta un import prohibido (autocontrol)', () => {
    const tmp = path.join(__dirname, '__arch_probe__.ts');
    fs.writeFileSync(
      tmp,
      "import { PrismaClient } from '@prisma/client';\nexport const x = PrismaClient;\n",
    );
    try {
      expect(violations([tmp], [/^@prisma\/client/])).toHaveLength(1);
    } finally {
      fs.unlinkSync(tmp);
    }
  });
});

// D16: ningún fixture versionado puede contener un token con forma de credencial real.
describe('Fixtures sin tokens (riesgo «Se filtra un token»)', () => {
  const FIXTURE_DIRS = [
    path.resolve(__dirname, 'fixtures'),
    path.resolve(__dirname, '../../docs/fixtures'),
  ];
  const TOKEN = /(?:ghp_|github_pat_|sk-ant-)[A-Za-z0-9_-]{20,}/;

  function allFiles(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? allFiles(full) : [full];
    });
  }

  it('hay fixtures que escanear', () => {
    expect(FIXTURE_DIRS.flatMap(allFiles).length).toBeGreaterThan(0);
  });

  it('ninguno contiene ghp_, github_pat_ o sk-ant- seguidos de 20 o más caracteres', () => {
    const leaks = FIXTURE_DIRS.flatMap(allFiles).filter((file) =>
      TOKEN.test(fs.readFileSync(file, 'utf-8')),
    );
    expect(leaks.map((file) => path.relative(path.resolve(__dirname, '../..'), file))).toEqual([]);
  });

  it('el detector detecta un token de ejemplo (autocontrol)', () => {
    expect(TOKEN.test(`ghp_${'a'.repeat(36)}`)).toBe(true);
    expect(TOKEN.test(`github_pat_${'B'.repeat(30)}`)).toBe(true);
    expect(TOKEN.test(`sk-ant-api03-${'c'.repeat(30)}`)).toBe(true);
    expect(TOKEN.test('ghp_corto')).toBe(false);
  });
});

// add-ai-foundation (D13, D14, D15): el módulo `ai` queda aislado y confinado.
describe('Módulo ai (add-ai-foundation)', () => {
  const AI_DIR = path.join(SRC, 'modules', 'ai');
  const aiFiles = (): string[] => walk(AI_DIR);
  const unix = (file: string): string => file.split(path.sep).join('/');

  /** Módulos de la ruta pública: ninguno puede importar `modules/ai` (D14). */
  const PUBLIC_MODULES = [
    'curated-profile',
    'profile',
    'experience',
    'skill',
    'analytics',
    'featured-repository',
    'education',
    'project',
    'social-link',
    'theme',
    'health',
  ];

  /** Regla 1: `@anthropic-ai/sdk` solo se importa en `modules/ai/infrastructure/anthropic/`. */
  const sdkImportsOutsideAdapter = (files: string[]): string[] =>
    files
      .filter((file) => !/modules\/ai\/infrastructure\/anthropic\//.test(unix(file)))
      .flatMap((file) =>
        importsOf(file)
          .filter((imp) => /^@anthropic-ai\/sdk(\/|$)/.test(imp))
          .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
      );

  /** Regla 2: nada de la ruta pública importa `modules/ai`. */
  const publicImportsAi = (files: string[]): string[] =>
    violations(files, [/(^|\/)modules\/ai(\/|$)/, /(^|\/)\.\.\/ai(\/|$)/]);

  /**
   * Regla 3: `modules/ai` no importa `analytics`, `auth` (salvo el guard del controller),
   * `share-link` ni la persistencia de credenciales de `integrations`.
   */
  const aiImportsForbidden = (files: string[]): string[] =>
    files.flatMap((file) =>
      importsOf(file)
        .filter(
          (imp) =>
            /(^|\/)(modules\/)?(analytics|share-link)(\/|$)/.test(imp) ||
            (/(^|\/)(modules\/)?auth(\/|$)/.test(imp) && !/jwt-auth\.guard$/.test(imp)) ||
            /integrations\/.*(credential|crypto|keyring)/i.test(imp),
        )
        .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
    );

  /** Regla 4: las únicas escrituras de Prisma en `modules/ai` son `aiRun` y `aiBudgetMonth`. */
  const WRITE_CALL =
    /\.(\w+)\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/g;
  const WRITE_SQL = /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"([A-Za-z]+)"/g;
  const ALLOWED_MODELS = new Set(['aiRun', 'aiBudgetMonth']);
  const ALLOWED_TABLES = new Set(['AiRun', 'AiBudgetMonth']);
  const aiForeignWrites = (files: string[]): string[] =>
    files.flatMap((file) => {
      const source = fs.readFileSync(file, 'utf-8');
      const rel = path.relative(SRC, file);
      const calls = [...source.matchAll(WRITE_CALL)]
        .filter((m) => !ALLOWED_MODELS.has(m[1]))
        .map((m) => `${rel} → ${m[1]}.${m[2]}`);
      const sql = [...source.matchAll(WRITE_SQL)]
        .filter((m) => !ALLOWED_TABLES.has(m[1]))
        .map((m) => `${rel} → SQL sobre "${m[1]}"`);
      return [...calls, ...sql];
    });

  it('existe el módulo ai y tiene archivos que auditar', () => {
    expect(aiFiles().length).toBeGreaterThan(0);
  });

  it('el SDK de Anthropic solo se importa en modules/ai/infrastructure/anthropic/ (regla 1)', () => {
    const files = [...walk(SRC), ...walk(path.resolve(__dirname, '../scripts'))];
    expect(files.some((f) => /anthropic-llm\.adapter\.ts$/.test(f))).toBe(true);
    expect(sdkImportsOutsideAdapter(files)).toEqual([]);
  });

  it.each(PUBLIC_MODULES)('modules/%s no importa modules/ai (regla 2)', (name) => {
    const files = walk(path.join(SRC, 'modules', name));
    expect(files.length).toBeGreaterThan(0);
    expect(publicImportsAi(files)).toEqual([]);
  });

  it('el head renderizado y los controllers públicos no importan modules/ai (regla 2)', () => {
    const publicFiles = walk(path.join(SRC, 'modules')).filter(
      (file) =>
        !unix(file).includes('/modules/ai/') &&
        (/head/i.test(path.basename(file)) || /public.*controller/i.test(path.basename(file))),
    );
    expect(publicFiles.length).toBeGreaterThan(0);
    expect(publicImportsAi(publicFiles)).toEqual([]);
  });

  it('modules/ai no importa analytics, auth (salvo el guard), share-link ni credenciales (regla 3)', () => {
    expect(aiImportsForbidden(aiFiles())).toEqual([]);
  });

  it('las únicas escrituras de Prisma en modules/ai son aiRun y aiBudgetMonth (regla 4)', () => {
    expect(aiForeignWrites(aiFiles())).toEqual([]);
    // La regla no está vacía: el repositorio de presupuesto realmente escribe.
    const store = aiFiles().find((f) => /prisma-ai-budget\.repository\.ts$/.test(f));
    expect(store).toBeDefined();
    expect(
      /\b(?:INSERT\s+INTO|UPDATE)\s+"AiBudgetMonth"/.test(
        fs.readFileSync(store as string, 'utf-8'),
      ),
    ).toBe(true);
  });

  describe('autocontrol de las reglas de ai', () => {
    const withProbe = (name: string, body: string, check: (files: string[]) => string[]) => {
      const tmp = path.join(__dirname, name);
      fs.writeFileSync(tmp, body);
      try {
        return check([tmp]);
      } finally {
        fs.unlinkSync(tmp);
      }
    };

    it('la regla 1 detecta un import del SDK fuera del adaptador', () => {
      const found = withProbe(
        '__arch_probe_ai1__.ts',
        "import Anthropic from '@anthropic-ai/sdk';\nimport { z } from '@anthropic-ai/sdk/helpers/zod';\nexport const x = [Anthropic, z];\n",
        sdkImportsOutsideAdapter,
      );
      expect(found).toHaveLength(2);
    });

    it('la regla 2 detecta un import de modules/ai desde la ruta pública', () => {
      const found = withProbe(
        '__arch_probe_ai2__.ts',
        "import { X } from '../src/modules/ai/application/services/ai-task-runner';\nexport const x = X;\n",
        publicImportsAi,
      );
      expect(found).toHaveLength(1);
    });

    it('la regla 3 detecta analytics, auth y credenciales, pero acepta el guard', () => {
      const check = (imp: string) =>
        withProbe(
          '__arch_probe_ai3__.ts',
          `import { X } from '${imp}';\nexport const x = X;\n`,
          aiImportsForbidden,
        );
      expect(check('../../analytics/domain/x')).toHaveLength(1);
      expect(check('../../share-link/domain/x')).toHaveLength(1);
      expect(check('../../auth/domain/entities/admin-user.entity')).toHaveLength(1);
      expect(check('../../integrations/infrastructure/crypto/keyring')).toHaveLength(1);
      expect(check('../../../../auth/infrastructure/security/jwt-auth.guard')).toEqual([]);
    });

    it('la regla 4 detecta una escritura ajena (cliente y SQL) y deja pasar las propias', () => {
      expect(
        withProbe(
          '__arch_probe_ai4a__.ts',
          'export const f = (prisma: unknown) => prisma.curatedProfile.update({});\n',
          aiForeignWrites,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_ai4b__.ts',
          'export const f = (tx: unknown) => tx.$executeRaw`UPDATE "CuratedProfile" SET x = 1`;\n',
          aiForeignWrites,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_ai4c__.ts',
          'export const f = (tx: unknown) => { tx.aiRun.create({}); tx.$executeRaw`UPDATE "AiBudgetMonth" SET x = 1`; };\n',
          aiForeignWrites,
        ),
      ).toEqual([]);
    });
  });
});

// add-ai-translation-assist (D19): `translation-assist` solo propone. Lee por los puertos de los
// módulos de contenido (nunca los escribe, nunca usa Prisma) y de `ai` toma solo el token del
// runner, sus tipos y la tarea; jamás `ai/infrastructure`.
describe('Módulo translation-assist (add-ai-translation-assist)', () => {
  const translationFiles = (): string[] => walk(path.join(SRC, 'modules', 'translation-assist'));

  /** Receptores que son repositorios de contenido (los inyecta el cargador de lectura). */
  const REPOSITORY_RECEIVER =
    '(?:\\w*[Rr]epositor\\w*|profiles|experiences|skills|education|certifications|projects|repositories|socialLinks|curatedProfiles)';
  const WRITES_FOREIGN_REPOSITORY = new RegExp(
    `\\b${REPOSITORY_RECEIVER}\\.(?:save|create|update|delete|replace|reorder)\\w*\\s*\\(`,
  );
  const USES_PRISMA = /@prisma\/client|PrismaService|\bprisma\b\./;

  /** R5: ni escribe repositorios ajenos ni usa Prisma. */
  const translationWritesOrUsesPrisma = (files: string[]): string[] =>
    files
      .filter((file) => {
        const source = fs.readFileSync(file, 'utf-8');
        return WRITES_FOREIGN_REPOSITORY.test(source) || USES_PRISMA.test(source);
      })
      .map((file) => path.relative(SRC, file));

  /** Lo único que puede importar de `ai/` (fuera de su módulo, que solo lo importa el módulo propio). */
  const AI_ALLOWED = [
    /(^|\/)ai\/application\/ports\/ai-support\.ports$/,
    /(^|\/)ai\/application\/services\/ai-task-runner$/,
    /(^|\/)ai\/application\/tasks\/translation-propose-en\.task$/,
    /(^|\/)ai\/application\/use-cases\/get-ai-usage\.use-case$/,
    /(^|\/)ai\/domain\/errors\/(ai\.errors|ai-run-failed\.error)$/,
    /(^|\/)ai\/domain\/estimate-cost$/,
  ];

  /** R6: de `ai/` solo el token, los tipos del runner, la tarea y sus errores; nunca `infrastructure`. */
  const translationImportsMoreThanAllowedAi = (files: string[]): string[] =>
    files.flatMap((file) =>
      importsOf(file)
        .filter((imp) => /(^|\/)ai\//.test(imp))
        .filter(
          (imp) =>
            !AI_ALLOWED.some((rule) => rule.test(imp)) &&
            !(
              path.basename(file) === 'translation-assist.module.ts' &&
              /(^|\/)ai\/ai\.module$/.test(imp)
            ),
        )
        .map((imp) => `${path.relative(SRC, file)} → ${imp}`),
    );

  const withProbe = (name: string, body: string, check: (files: string[]) => string[]) => {
    const tmp = path.join(__dirname, name);
    fs.writeFileSync(tmp, body);
    try {
      return check([tmp]);
    } finally {
      fs.unlinkSync(tmp);
    }
  };

  it('existe el módulo translation-assist y tiene archivos que auditar', () => {
    expect(translationFiles().length).toBeGreaterThan(0);
  });

  it('no escribe repositorios ajenos ni usa Prisma (R5)', () => {
    expect(translationWritesOrUsesPrisma(translationFiles())).toEqual([]);
  });

  it('de ai importa solo el token, los tipos del runner, la tarea y sus errores (R6)', () => {
    expect(translationImportsMoreThanAllowedAi(translationFiles())).toEqual([]);
    // La regla no está vacía: realmente importa el token del runner.
    const imports = translationFiles().flatMap((file) => importsOf(file));
    expect(imports.some((imp) => /ai\/application\/ports\/ai-support\.ports$/.test(imp))).toBe(
      true,
    );
  });

  describe('autocontrol de las reglas de translation-assist', () => {
    it('R5 detecta una escritura de repositorio y un uso de Prisma, y deja pasar las lecturas y un replace de texto', () => {
      const write = withProbe(
        '__arch_probe_ta5a__.ts',
        'export class X { constructor(private readonly experiences: { save(x: unknown): void }) {} run() { this.experiences.save({}); } }\n',
        translationWritesOrUsesPrisma,
      );
      expect(write).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_ta5b__.ts',
          "import { PrismaClient } from '@prisma/client';\nexport const x = PrismaClient;\n",
          translationWritesOrUsesPrisma,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_ta5c__.ts',
          "export const f = (r: { findAll(): unknown }, t: string) => [r.findAll(), t.replace('a', 'b')];\n",
          translationWritesOrUsesPrisma,
        ),
      ).toEqual([]);
    });

    it('R6 detecta un import de ai/infrastructure y acepta el token del runner', () => {
      expect(
        withProbe(
          '__arch_probe_ta6a__.ts',
          "import { X } from '../src/modules/ai/infrastructure/fake/fake-llm.adapter';\nexport const x = X;\n",
          translationImportsMoreThanAllowedAi,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_ta6b__.ts',
          "import { X } from '../src/modules/ai/application/services/budget-guard';\nexport const x = X;\n",
          translationImportsMoreThanAllowedAi,
        ),
      ).toHaveLength(1);
      expect(
        withProbe(
          '__arch_probe_ta6c__.ts',
          "import { AI_TASK_RUNNER } from '../src/modules/ai/application/ports/ai-support.ports';\nexport const x = AI_TASK_RUNNER;\n",
          translationImportsMoreThanAllowedAi,
        ),
      ).toEqual([]);
    });
  });
});
