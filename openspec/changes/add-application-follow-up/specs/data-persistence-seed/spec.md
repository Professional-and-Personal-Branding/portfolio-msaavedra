## ADDED Requirements

### Requirement: Migración aditiva de la próxima acción
La migración `add_application_next_action` SHALL solo agregar a `Application` la columna nula `nextActionAt` de tipo `DATE`, sin valor por defecto, sin índice, sin reescribir filas y sin tocar otras tablas, de modo que `prisma migrate deploy` la aplique en el `preDeployCommand` sobre una base con postulaciones. El seed MUST NOT cambiar.

#### Scenario: Base con postulaciones
- **WHEN** se aplica `prisma migrate deploy` sobre una base descartable con postulaciones creadas antes del change
- **THEN** la migración termina sin error y las postulaciones conservan todos sus campos, con `nextActionAt` en `NULL`

#### Scenario: SQL revisado
- **WHEN** se lee `migration.sql`
- **THEN** solo contiene `ALTER TABLE "Application" ADD COLUMN "nextActionAt" DATE`, sin `UPDATE`, `DELETE`, `DROP` ni `CREATE INDEX`

#### Scenario: Seed sin cambios
- **WHEN** se corre `npm run seed` y `npm run seed:verify` sobre una base descartable vacía y migrada
- **THEN** los conteos son los mismos que antes del change
