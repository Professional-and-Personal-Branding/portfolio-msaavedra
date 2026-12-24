-- AlterTable
ALTER TABLE "CuratedProfile" ADD COLUMN     "sourceJobPostingId" TEXT;

-- CreateIndex
CREATE INDEX "CuratedProfile_sourceJobPostingId_idx" ON "CuratedProfile"("sourceJobPostingId");

-- AddForeignKey
ALTER TABLE "CuratedProfile" ADD CONSTRAINT "CuratedProfile_sourceJobPostingId_fkey" FOREIGN KEY ("sourceJobPostingId") REFERENCES "JobPosting"("id") ON DELETE SET NULL ON UPDATE CASCADE;
