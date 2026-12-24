import { ArgumentMetadata } from '@nestjs/common';
import { adminValidationPipe } from '../../../../../shared/infrastructure/http/admin-validation.pipe';
import { RegisterApplicationDto } from './application.dto';

const META: ArgumentMetadata = { type: 'body', metatype: RegisterApplicationDto };
const VALID = {
  company: 'Globex',
  role: 'Backend Senior',
  createShareLink: true,
  registrationKey: '3f2b8c1e-5d4a-4b7e-9c11-0a1b2c3d4e5f',
};

describe('RegisterApplicationDto (adminValidationPipe)', () => {
  it('acepta un cuerpo válido', async () => {
    const out: unknown = await adminValidationPipe.transform(
      { ...VALID, jobPostingId: 'jp1' },
      META,
    );
    expect(out).toMatchObject(VALID);
  });

  it.each([
    ['clave que no es UUID', { registrationKey: 'abc' }],
    ['clave UUID de otra versión', { registrationKey: '3f2b8c1e-5d4a-1b7e-9c11-0a1b2c3d4e5f' }],
    ['sin createShareLink', { createShareLink: undefined }],
    ['createShareLink que no es booleano', { createShareLink: 'si' }],
    ['status en el cuerpo', { status: 'APPLIED' }],
    ['appliedAt en el cuerpo', { appliedAt: '2026-12-01' }],
    ['shareLinkId en el cuerpo', { shareLinkId: 'sl1' }],
  ])('rechaza %s con 400', async (_name, over) => {
    await expect(adminValidationPipe.transform({ ...VALID, ...over }, META)).rejects.toMatchObject({
      status: 400,
    });
  });
});
