## ADDED Requirements

### Requirement: Migración aditiva de la versión enviada
La migración `add_application_sent_snapshot` SHALL solo agregar a `Application` las columnas nulas `sentSnapshot` (`JSONB`), `sentSnapshotAt` y `sentSnapshotPurgedAt` (`TIMESTAMP(3)`), sin valor por defecto, sin índices, sin reescribir filas y sin tocar otras tablas, para aplicarse en el `preDeployCommand` sobre una base con postulaciones. El seed MUST NOT cambiar.

#### Scenario: Base con postulaciones
- **WHEN** se aplica `prisma migrate deploy` sobre una base descartable con postulaciones creadas antes del change
- **THEN** la migración termina sin error y las postulaciones conservan todos sus campos, con las tres columnas nuevas en `NULL`

#### Scenario: SQL revisado
- **WHEN** se lee `migration.sql`
- **THEN** solo contiene un `ALTER TABLE "Application"` con los tres `ADD COLUMN`, sin `UPDATE`, `DELETE`, `DROP` ni `CREATE INDEX`

#### Scenario: Seed sin cambios
- **WHEN** se corre `npm run seed` y `npm run seed:verify` sobre una base descartable vacía y migrada
- **THEN** los conteos son los mismos que antes del change

#### Scenario: Tamaño acotado
- **WHEN** el e2e captura la versión enviada del perfil `all` sembrado con `docs/cv-data.json`, en `es` y en `en`
- **THEN** `octet_length` de cada sobre es de 64 KB o menos y queda anotado en la salida
