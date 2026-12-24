## ADDED Requirements

### Requirement: Migración aditiva de la vacante de origen
La migración `add_curated_profile_source_job_posting` SHALL solo agregar a `CuratedProfile` la columna nula `sourceJobPostingId`, con clave foránea a `JobPosting` (`ON DELETE SET NULL`) e índice, sin reescribir filas ni tocar otras tablas, de modo que `prisma migrate deploy` la aplique en el `preDeployCommand` sobre una base con perfiles. El seed MUST NOT cambiar.

#### Scenario: Base con perfiles
- **WHEN** se aplica `prisma migrate deploy` sobre una base descartable sembrada antes del change
- **THEN** la migración termina sin error, los perfiles conservan todos sus campos, incluido `updatedAt`, y tienen `sourceJobPostingId` en `NULL`

#### Scenario: SQL revisado
- **WHEN** se lee `migration.sql`
- **THEN** solo contiene `ALTER TABLE "CuratedProfile" ADD COLUMN "sourceJobPostingId" TEXT`, el `CREATE INDEX` y la clave foránea, sin `UPDATE`, `DELETE` ni `DROP`

#### Scenario: Seed sin cambios
- **WHEN** se corre `npm run seed` y `npm run seed:verify` sobre una base descartable vacía y migrada
- **THEN** los conteos son los mismos que antes del change
