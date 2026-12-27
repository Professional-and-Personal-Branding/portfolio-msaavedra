import { beforeEach, describe, expect, it } from 'vitest';
import {
  incompleteActionsMessage,
  onDraftSnapshotRequest,
  ReauthCancelledError,
  requestDraftSnapshot,
  useReauthStore,
} from './reauth-store';

const store = () => useReauthStore.getState();

beforeEach(() => store().reset());

describe('reauth-store', () => {
  it('dos esperas comparten la misma promesa y se liberan juntas', async () => {
    const first = store().waitForReauth();
    const second = store().waitForReauth();
    expect(second).toBe(first);

    let released = 0;
    void first.then(() => (released += 1));
    void second.then(() => (released += 1));
    store().resolveReauth();
    await Promise.all([first, second]);
    expect(released).toBe(2);
  });

  it('cancelar rechaza a todas las esperas', async () => {
    const first = store().waitForReauth();
    const second = store().waitForReauth();
    store().cancelReauth();
    await expect(first).rejects.toBeInstanceOf(ReauthCancelledError);
    await expect(second).rejects.toBeInstanceOf(ReauthCancelledError);
  });

  it('una espera después de resolver crea una promesa nueva', async () => {
    const first = store().waitForReauth();
    store().resolveReauth();
    await first;
    const next = store().waitForReauth();
    expect(next).not.toBe(first);
    store().cancelReauth();
    await expect(next).rejects.toBeInstanceOf(ReauthCancelledError);
  });

  it('consumeSkipped devuelve lo contado y vuelve a 0', () => {
    store().noteSkipped();
    store().noteSkipped();
    expect(store().consumeSkipped()).toBe(2);
    expect(store().consumeSkipped()).toBe(0);
  });

  it('resolver pasa lo no reintentado al aviso y cierra el diálogo', async () => {
    store().markSession({ id: 'a1', email: 'a@x.com' });
    store().expire();
    expect(store().status).toBe('expired');
    store().noteSkipped();
    const wait = store().waitForReauth();
    store().resolveReauth();
    await wait;
    expect(store()).toMatchObject({ status: 'active', skipped: 0, incomplete: 1, pending: null });
    store().dismissIncomplete();
    expect(store().incomplete).toBe(0);
  });

  it('renovar desde la franja se puede cancelar sin tocar nada más; expirar lo reemplaza', () => {
    store().openRenew();
    expect(store()).toMatchObject({ status: 'renewing', reason: 'renew' });
    store().closeRenew();
    expect(store().status).toBe('active');

    store().openRenew();
    store().expire();
    expect(store()).toMatchObject({ status: 'expired', reason: 'expired' });
    // Con la sesión ya vencida, «Renovar» no hace nada y «cerrar» no cierra un vencimiento real.
    store().openRenew();
    store().closeRenew();
    expect(store().status).toBe('expired');
  });

  it('reset vuelve al estado inicial y rechaza lo que esperaba', async () => {
    store().markSession({ id: 'a1', email: 'a@x.com' });
    const wait = store().waitForReauth();
    store().reset();
    await expect(wait).rejects.toBeInstanceOf(ReauthCancelledError);
    expect(store()).toMatchObject({ hadSession: false, adminId: null, status: 'active' });
  });

  it('el mensaje de acciones sin completar distingue singular y plural', () => {
    expect(incompleteActionsMessage(1)).toBe('1 acción no se completó: volvé a hacerla');
    expect(incompleteActionsMessage(3)).toBe('3 acciones no se completaron: volvé a hacerlas');
  });

  it('las fichas suscriptas reciben el pedido de copia del borrador y pueden desuscribirse', () => {
    let calls = 0;
    const off = onDraftSnapshotRequest(() => (calls += 1));
    requestDraftSnapshot();
    off();
    requestDraftSnapshot();
    expect(calls).toBe(1);
  });
});
