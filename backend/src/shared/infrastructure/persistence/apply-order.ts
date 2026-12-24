import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';

/** Una fila de la lista ya no existe: revierte la transacción del reordenamiento. */
class MissingRowError extends Error {}

/**
 * Asigna `order` = posición (0, 1, 2…) a cada id en una sola transacción interactiva. `updateOne`
 * hace el `updateMany` del modelo que corresponda y devuelve cuántas filas tocó: si alguna no se
 * actualiza (el ítem se borró entre la lectura y la escritura) se lanza dentro de la transacción,
 * que revierte todo, y la función devuelve `false`.
 */
export async function applyOrderInTransaction(
  prisma: PrismaService,
  ids: readonly string[],
  updateOne: (
    tx: Prisma.TransactionClient,
    id: string,
    order: number,
  ) => Promise<Prisma.BatchPayload>,
): Promise<boolean> {
  try {
    await prisma.$transaction(async (tx) => {
      for (const [position, id] of ids.entries()) {
        const { count } = await updateOne(tx, id, position);
        if (count === 0) throw new MissingRowError();
      }
    });
    return true;
  } catch (error) {
    if (error instanceof MissingRowError) return false;
    throw error;
  }
}
