import { KeyedMutex } from './keyed-mutex';

describe('KeyedMutex', () => {
  it('serializa las tareas de la misma clave y no mezcla claves distintas', async () => {
    const mutex = new KeyedMutex();
    const order: string[] = [];
    const slow = (label: string, ms: number) => async () => {
      order.push(`${label}:start`);
      await new Promise((resolve) => setTimeout(resolve, ms));
      order.push(`${label}:end`);
      return label;
    };
    const results = await Promise.all([
      mutex.run('k', slow('a', 20)),
      mutex.run('k', slow('b', 1)),
      mutex.run('otra', slow('c', 1)),
    ]);
    expect(results).toEqual(['a', 'b', 'c']);
    expect(order.indexOf('a:end')).toBeLessThan(order.indexOf('b:start'));
    expect(order.indexOf('c:start')).toBeLessThan(order.indexOf('a:end'));
  });

  it('una tarea que falla no bloquea a la siguiente y propaga su error', async () => {
    const mutex = new KeyedMutex();
    const failing = mutex.run('k', () => Promise.reject(new Error('boom')));
    const next = mutex.run('k', () => Promise.resolve('ok'));
    await expect(failing).rejects.toThrow('boom');
    await expect(next).resolves.toBe('ok');
  });
});
