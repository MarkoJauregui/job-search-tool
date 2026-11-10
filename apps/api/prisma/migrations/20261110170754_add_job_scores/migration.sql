-- CreateTable
CREATE TABLE "job_scores" (
    "id" SERIAL NOT NULL,
    "job_posting_id" INTEGER NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "seniority_fit" TEXT NOT NULL,
    "reasons" TEXT[],
    "gaps" TEXT[],
    "frameworks" TEXT[],
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "cache_read_tokens" INTEGER NOT NULL,
    "cache_write_tokens" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_scores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_scores_job_posting_id_prompt_version_key" ON "job_scores"("job_posting_id", "prompt_version");

-- AddForeignKey
ALTER TABLE "job_scores" ADD CONSTRAINT "job_scores_job_posting_id_fkey" FOREIGN KEY ("job_posting_id") REFERENCES "job_postings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
