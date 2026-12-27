## ADDED Requirements

### Requirement: Migración aditiva del vínculo con la vacante
La migración `add_application_job_posting` SHALL solo agregar a `Application` las columnas nulas `jobPostingId` (clave foránea a `JobPosting` con `ON DELETE SET NULL` e índice) y `registrationKey` (índice único), sin reescribir filas ni tocar otras tablas, de modo que `prisma migrate deploy` la aplique en el `preDeployCommand` sobre una base con postulaciones. El seed MUST NOT cambiar.

#### Scenario: Base con postulaciones
- **WHEN** se aplica `prisma migrate deploy` sobre una base descartable con postulaciones creadas antes del change
- **THEN** la migración termina sin error, las postulaciones conservan todos sus campos y tienen `jobPostingId` y `registrationKey` en `NULL`

#### Scenario: SQL revisado
- **WHEN** se lee `migration.sql`
- **THEN** solo contiene `ALTER TABLE "Application" ADD COLUMN`, los dos `CREATE INDEX` y la clave foránea, sin `UPDATE`, `DELETE` ni `DROP`

#### Scenario: Seed sin cambios
- **WHEN** se corre `npm run seed` y `npm run seed:verify` sobre una base descartable vacía y migrada
- **THEN** los conteos son los mismos que antes del change
