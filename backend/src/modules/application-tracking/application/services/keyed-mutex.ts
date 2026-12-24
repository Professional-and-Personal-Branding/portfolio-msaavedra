/**
 * Exclusión mutua por clave dentro del proceso: las ejecuciones con la misma clave corren una
 * detrás de otra; las de claves distintas no se esperan. El registro de una postulación la usa
 * para que dos peticiones con la misma `registrationKey` no emitan dos enlaces (D4, D5): el
 * índice único evita la segunda fila, pero no un segundo enlace en el medio de la reanudación.
 */
export class KeyedMutex {
  private readonly tails = new Map<string, Promise<unknown>>();

  async run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const current = previous.then(task, task);
    const tail = current.catch(() => undefined);
    this.tails.set(key, tail);
    try {
      return await current;
    } finally {
      if (this.tails.get(key) === tail) this.tails.delete(key);
    }
  }
}
