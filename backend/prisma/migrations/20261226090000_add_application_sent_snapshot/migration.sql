-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "sentSnapshot" JSONB,
ADD COLUMN     "sentSnapshotAt" TIMESTAMP(3),
ADD COLUMN     "sentSnapshotPurgedAt" TIMESTAMP(3);
