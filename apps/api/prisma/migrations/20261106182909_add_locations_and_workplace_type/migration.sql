-- AlterTable
ALTER TABLE "job_postings" ADD COLUMN     "locations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "workplace_type" TEXT;
