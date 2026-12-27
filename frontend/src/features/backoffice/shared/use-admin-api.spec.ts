import { toast } from '@/shared/components/ui/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/shared/lib/api-client';
import { adminKeys, notifyError } from './use-admin-api';

vi.mock('@/shared/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => vi.clearAllMocks());

describe('adminKeys.preview', () => {
  it('el idioma es un segmento propio de la clave, no parte del borrador', () => {
    expect(adminKeys.preview('borrador', 'en')).toEqual(['admin', 'preview', 'borrador', 'en']);
  });

  it('el mismo borrador en otro idioma produce otra clave y no pisa a la anterior', () => {
    const es = adminKeys.preview('borrador', 'es');
    const en = adminKeys.preview('borrador', 'en');
    expect(es).not.toEqual(en);
    expect(es.slice(0, 3)).toEqual(en.slice(0, 3));
  });
});

describe('notifyError', () => {
  it('un 401 no muestra aviso: lo explica el diálogo de reautenticación', () => {
    notifyError(new HttpError(401, 'Unauthorized'));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('un 409 sí muestra el mensaje de la API', () => {
    notifyError(new HttpError(409, 'Ya existe un perfil con ese slug'));
    expect(toast.error).toHaveBeenCalledWith('Ya existe un perfil con ese slug');
  });

  it('un error cualquiera usa su mensaje y, sin mensaje, el de respaldo', () => {
    notifyError(new Error('Revisá los campos marcados'));
    expect(toast.error).toHaveBeenLastCalledWith('Revisá los campos marcados');
    notifyError('algo raro', 'No se pudo guardar');
    expect(toast.error).toHaveBeenLastCalledWith('No se pudo guardar');
  });
});
