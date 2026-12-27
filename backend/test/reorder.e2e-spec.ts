/**
 * E2E — change `add-inline-visibility-and-reorder`: los ocho `PUT …/order` del panel, su
 * transacción, el 422/400/401/404 y que la ruta pública siga el orden nuevo (y, en las
 * experiencias, el cronológico). Requiere Postgres arriba y la base migrada + seedeada; corre
 * contra una base DESCARTABLE (`portfolio_reorder_e2e`), nunca la del owner.
 *
 * Cada lista guarda su `order` original en `beforeAll` y lo restaura en `afterAll`.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  PROJECT_REPOSITORY,
  ProjectRepository,
} from '../src/modules/project/domain/repositories/project.repository';
import { PrismaService } from '../src/shared/infrastructure/persistence/prisma.service';
import { createE2eAdmin, createTestApp, deleteE2eAdmin, login } from './e2e-helpers';

const MARK = 'E2E reorder';

interface Row {
  id: string;
  order: number;
}

interface Snapshot {
  experience: Row[];
  skillCategory: Row[];
  skill: Row[];
  education: Row[];
  certification: Row[];
  project: Row[];
  socialLink: Row[];
  featuredRepository: Row[];
}

const SELECT = { id: true, order: true } as const;

describe('Reordenamiento del panel (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let snapshot: Snapshot;

  const http = () => request(app.getHttpServer());
  const auth = (req: request.Test) => req.set('Authorization', `Bearer ${token}`);
  const get = async <T = Array<{ id: string }>>(path: string): Promise<T> =>
    (await auth(http().get(path)).expect(200)).body as T;
  const adminIds = async (path: string): Promise<string[]> =>
    (await get<Array<{ id: string }>>(`/api/admin/${path}`)).map((item) => item.id);
  const put = (path: string, body: unknown) =>
    auth(http().put(`/api/admin/${path}/order`)).send(body as object);

  async function takeSnapshot(): Promise<Snapshot> {
    return {
      experience: await prisma.experience.findMany({ select: SELECT }),
      skillCategory: await prisma.skillCategory.findMany({ select: SELECT }),
      skill: await prisma.skill.findMany({ select: SELECT }),
      education: await prisma.education.findMany({ select: SELECT }),
      certification: await prisma.certification.findMany({ select: SELECT }),
      project: await prisma.project.findMany({ select: SELECT }),
      socialLink: await prisma.socialLink.findMany({ select: SELECT }),
      featuredRepository: await prisma.featuredRepository.findMany({ select: SELECT }),
    };
  }

  async function restore(saved: Snapshot): Promise<void> {
    const each = async (rows: Row[], update: (row: Row) => Promise<unknown>) => {
      for (const row of rows) await update(row);
    };
    const data = (row: Row) => ({ where: { id: row.id }, data: { order: row.order } });
    await each(saved.experience, (r) => prisma.experience.updateMany(data(r)));
    await each(saved.skillCategory, (r) => prisma.skillCategory.updateMany(data(r)));
    await each(saved.skill, (r) => prisma.skill.updateMany(data(r)));
    await each(saved.education, (r) => prisma.education.updateMany(data(r)));
    await each(saved.certification, (r) => prisma.certification.updateMany(data(r)));
    await each(saved.project, (r) => prisma.project.updateMany(data(r)));
    await each(saved.socialLink, (r) => prisma.socialLink.updateMany(data(r)));
    await each(saved.featuredRepository, (r) => prisma.featuredRepository.updateMany(data(r)));
  }

  /** Dos repositorios destacados propios: el seed no trae ninguno. */
  async function createFeaturedRepositories(): Promise<void> {
    for (const [index, suffix] of ['uno', 'dos', 'tres'].entries()) {
      await auth(http().post('/api/admin/featured-repositories'))
        .send({
          name: `${MARK} ${suffix}`,
          url: `https://github.com/e2e-reorder/repo-${suffix}`,
          description: { es: 'Repositorio de prueba' },
          order: index,
        })
        .expect(201);
    }
  }

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await createE2eAdmin(prisma);
    token = await login(app);
    snapshot = await takeSnapshot();
    await createFeaturedRepositories();
  });

  afterAll(async () => {
    await restore(snapshot);
    await prisma.featuredRepository.deleteMany({ where: { name: { startsWith: MARK } } });
    await deleteE2eAdmin(prisma);
    await app.close();
  });

  describe('experiencias', () => {
    /** Dos experiencias que empiezan el mismo mes (el seed tiene 2023-01 y 2021-06). */
    async function findTiedPair(): Promise<[string, string, string]> {
      const list = await get<Array<{ id: string; startDate: string }>>('/api/admin/experiences');
      for (let i = 0; i < list.length - 1; i += 1) {
        if (list[i].startDate === list[i + 1].startDate) {
          return [list[i].id, list[i + 1].id, list[i].startDate];
        }
      }
      throw new Error('el seed no tiene dos experiencias del mismo mes');
    }

    it('reordena dos experiencias del mismo mes sin mover ninguna otra', async () => {
      const [first, second] = await findTiedPair();
      const before = await adminIds('experiences');
      const swapped = [...before];
      swapped[before.indexOf(first)] = second;
      swapped[before.indexOf(second)] = first;

      await put('experiences', { ids: swapped }).expect(204);

      const publicIds = (await http().get('/api/experiences').expect(200)).body.map(
        (e: { id: string }) => e.id,
      ) as string[];
      expect(publicIds).toEqual(swapped.filter((id) => publicIds.includes(id)));
      expect(publicIds.indexOf(second)).toBeLessThan(publicIds.indexOf(first));
      // El resto de las posiciones queda igual.
      expect(await adminIds('experiences')).toEqual(swapped);
    });

    it('el orden público sigue siendo cronológico aunque la más antigua quede en la posición 0', async () => {
      const list = await get<Array<{ id: string; startDate: string }>>('/api/admin/experiences');
      const oldest = list[list.length - 1];
      const ids = [oldest.id, ...list.slice(0, -1).map((e) => e.id)];

      await put('experiences', { ids }).expect(204);

      const publicList = (await http().get('/api/experiences').expect(200)).body as Array<{
        id: string;
        startDate: string;
      }>;
      expect(publicList[publicList.length - 1].id).toBe(oldest.id);
      const curated = (await http().get('/api/curated-profiles/all').expect(200)).body as {
        experiences: Array<{ id: string }>;
      };
      expect(curated.experiences[curated.experiences.length - 1].id).toBe(oldest.id);
    });

    it('asigna order = posición a todas, ocultas incluidas, en una transacción', async () => {
      const ids = await adminIds('experiences');
      await put('experiences', { ids: [...ids].reverse() }).expect(204);
      const rows = await prisma.experience.findMany({ select: SELECT });
      const reversed = [...ids].reverse();
      for (const row of rows) expect(row.order).toBe(reversed.indexOf(row.id));
    });

    it('falta una experiencia: 422 y ningún order cambia', async () => {
      const ids = await adminIds('experiences');
      const before = await prisma.experience.findMany({ select: SELECT, orderBy: { id: 'asc' } });
      await put('experiences', { ids: ids.slice(1) }).expect(422);
      expect(await prisma.experience.findMany({ select: SELECT, orderBy: { id: 'asc' } })).toEqual(
        before,
      );
    });

    it('un id desconocido de más: 422 y ningún order cambia', async () => {
      const ids = await adminIds('experiences');
      const before = await prisma.experience.findMany({ select: SELECT, orderBy: { id: 'asc' } });
      await put('experiences', { ids: [...ids, 'no-existe'] }).expect(422);
      expect(await prisma.experience.findMany({ select: SELECT, orderBy: { id: 'asc' } })).toEqual(
        before,
      );
    });

    it('ids repetidos: 400', async () => {
      const ids = await adminIds('experiences');
      await put('experiences', { ids: [...ids, ids[0]] }).expect(400);
    });

    it('sin sesión: 401 y ningún order cambia', async () => {
      const ids = await adminIds('experiences');
      const before = await prisma.experience.findMany({ select: SELECT, orderBy: { id: 'asc' } });
      await http()
        .put('/api/admin/experiences/order')
        .send({ ids: [...ids].reverse() })
        .expect(401);
      expect(await prisma.experience.findMany({ select: SELECT, orderBy: { id: 'asc' } })).toEqual(
        before,
      );
    });
  });

  describe('categorías y skills', () => {
    interface AdminCategory {
      id: string;
      name: { es: string };
      skills: Array<{ id: string }>;
    }

    it('reordena las categorías con la última primero (admin y sección pública)', async () => {
      const ids = await adminIds('skill-categories');
      const reordered = [ids[ids.length - 1], ...ids.slice(0, -1)];

      await put('skill-categories', { ids: reordered }).expect(204);

      expect(await adminIds('skill-categories')).toEqual(reordered);
      const admin = await get<AdminCategory[]>('/api/admin/skill-categories');
      const curated = (await http().get('/api/curated-profiles/all').expect(200)).body as {
        skillCategories: Array<{ name: string }>;
      };
      expect(curated.skillCategories[0].name).toBe(admin[0].name.es);
    });

    it('reordena las skills de una categoría sin tocar las de las demás', async () => {
      const categories = await get<AdminCategory[]>('/api/admin/skill-categories');
      const target = categories.find((c) => c.skills.length >= 2);
      if (!target) throw new Error('el seed no tiene una categoría con dos skills');
      const others = categories.filter((c) => c.id !== target.id);
      const reordered = [...target.skills.map((s) => s.id)].reverse();

      await put(`skill-categories/${target.id}/skills`, { ids: reordered }).expect(204);

      const after = await get<AdminCategory[]>('/api/admin/skill-categories');
      expect(after.find((c) => c.id === target.id)?.skills.map((s) => s.id)).toEqual(reordered);
      for (const other of others) {
        expect(after.find((c) => c.id === other.id)?.skills.map((s) => s.id)).toEqual(
          other.skills.map((s) => s.id),
        );
      }
    });

    it('una skill de otra categoría: 422 y ningún order cambia', async () => {
      const categories = await get<AdminCategory[]>('/api/admin/skill-categories');
      const withSkills = categories.filter((c) => c.skills.length >= 1);
      const [a, b] = withSkills;
      const before = await prisma.skill.findMany({ select: SELECT, orderBy: { id: 'asc' } });
      const mixed = [...a.skills.slice(1).map((s) => s.id), b.skills[0].id, a.skills[0].id];
      await put(`skill-categories/${a.id}/skills`, { ids: mixed }).expect(422);
      expect(await prisma.skill.findMany({ select: SELECT, orderBy: { id: 'asc' } })).toEqual(
        before,
      );
    });

    it('categoría inexistente: 404', async () => {
      await put('skill-categories/no-existe/skills', { ids: [] }).expect(404);
    });

    it('categorías: falta una, 422; repetida, 400; sin sesión, 401', async () => {
      const ids = await adminIds('skill-categories');
      await put('skill-categories', { ids: ids.slice(1) }).expect(422);
      await put('skill-categories', { ids: [...ids, ids[0]] }).expect(400);
      await http().put('/api/admin/skill-categories/order').send({ ids }).expect(401);
    });
  });

  describe.each([
    ['education', 'education', '/api/education'],
    ['certifications', 'certifications', '/api/certifications'],
    ['projects', 'projects', '/api/projects'],
    ['social-links', 'social-links', '/api/social-links'],
    ['featured-repositories', 'featured-repositories', '/api/featured-repositories'],
  ])('%s', (_nombre, path, publicPath) => {
    it('reordena la lista completa y la ruta pública sigue ese orden', async () => {
      const ids = await adminIds(path);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      const reordered = [ids[ids.length - 1], ...ids.slice(0, -1)];

      await put(path, { ids: reordered }).expect(204);

      expect(await adminIds(path)).toEqual(reordered);
      const publicIds = (await http().get(publicPath).expect(200)).body.map(
        (item: { id: string }) => item.id,
      ) as string[];
      expect(publicIds).toEqual(reordered.filter((id) => publicIds.includes(id)));
    });

    it('ocultos incluidos: sin el id de un oculto, 422 y ningún order cambia', async () => {
      const ids = await adminIds(path);
      const hiddenId = ids[ids.length - 1];
      await auth(http().patch(`/api/admin/${path}/${hiddenId}`))
        .send({ visible: false })
        .expect(200);
      try {
        const rowsBefore = await adminIds(path);
        await put(path, { ids: ids.filter((id) => id !== hiddenId) }).expect(422);
        expect(await adminIds(path)).toEqual(rowsBefore);
        // Con todos los ids (el oculto incluido) sí se aplica.
        await put(path, { ids: [...ids].reverse() }).expect(204);
      } finally {
        await auth(http().patch(`/api/admin/${path}/${hiddenId}`))
          .send({ visible: true })
          .expect(200);
      }
    });

    it('un id desconocido de más: 422', async () => {
      const ids = await adminIds(path);
      await put(path, { ids: [...ids, 'no-existe'] }).expect(422);
    });

    it('ids repetidos: 400', async () => {
      const ids = await adminIds(path);
      await put(path, { ids: [...ids, ids[0]] }).expect(400);
    });

    it('campo de más: 400', async () => {
      const ids = await adminIds(path);
      await put(path, { ids, order: 3 }).expect(400);
    });

    it('ids que no es un arreglo: 400', async () => {
      await put(path, { ids: 'a,b' }).expect(400);
    });

    it('sin sesión: 401 y ningún order cambia', async () => {
      const ids = await adminIds(path);
      await http()
        .put(`/api/admin/${path}/order`)
        .send({ ids: [...ids].reverse() })
        .expect(401);
      expect(await adminIds(path)).toEqual(ids);
    });
  });

  describe('certificaciones', () => {
    it('la última, primera: GET /api/certifications y la sección curada la muestran primera', async () => {
      const ids = await adminIds('certifications');
      const target = ids[ids.length - 1];

      await put('certifications', { ids: [target, ...ids.filter((id) => id !== target)] }).expect(
        204,
      );

      const publicList = (await http().get('/api/certifications').expect(200)).body as Array<{
        id: string;
      }>;
      expect(publicList[0].id).toBe(target);
      const curated = (await http().get('/api/curated-profiles/all').expect(200)).body as {
        certifications: Array<{ id: string }>;
      };
      expect(curated.certifications[0].id).toBe(target);
    });

    it('PATCH { visible: false } la saca de GET /api/certifications', async () => {
      const ids = await adminIds('certifications');
      const target = ids[0];
      await auth(http().patch(`/api/admin/certifications/${target}`))
        .send({ visible: false })
        .expect(200);
      try {
        const publicList = (await http().get('/api/certifications').expect(200)).body as Array<{
          id: string;
        }>;
        expect(publicList.map((c) => c.id)).not.toContain(target);
        // El orden del panel no cambió: el oculto sigue en su lugar.
        expect(await adminIds('certifications')).toEqual(ids);
      } finally {
        await auth(http().patch(`/api/admin/certifications/${target}`))
          .send({ visible: true })
          .expect(200);
      }
    });
  });

  describe('transacción', () => {
    it('un ítem borrado entre la lectura y la escritura revierte todo', async () => {
      const projects = app.get<ProjectRepository>(PROJECT_REPOSITORY);
      const rows = await prisma.project.findMany({ select: SELECT, orderBy: { order: 'desc' } });
      const moved = rows.find((row) => row.order !== 0);
      if (!moved) throw new Error('el seed no tiene un proyecto con order distinto de cero');

      // `moved` recibiría order 0 antes de que falle `fantasma`: la transacción debe revertirlo.
      const applied = await projects.applyOrder([moved.id, 'fantasma']);

      expect(applied).toBe(false);
      const after = await prisma.project.findUnique({ where: { id: moved.id }, select: SELECT });
      expect(after?.order).toBe(moved.order);
    });
  });
});
