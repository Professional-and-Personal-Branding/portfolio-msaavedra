-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "jobPostingId" TEXT,
ADD COLUMN     "registrationKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Application_registrationKey_key" ON "Application"("registrationKey");

-- CreateIndex
CREATE INDEX "Application_jobPostingId_idx" ON "Application"("jobPostingId");

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_jobPostingId_fkey" FOREIGN KEY ("jobPostingId") REFERENCES "JobPosting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

