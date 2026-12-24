import { ConflictError } from '../../../../shared/domain/errors';

/** Otra petición con la misma `registrationKey` ganó la carrera: el caso de uso relee y repite. */
export class RegistrationKeyTakenError extends ConflictError {
  constructor() {
    super('Registro de postulación', 'ya existe una postulación con esa clave de registro');
  }
}
