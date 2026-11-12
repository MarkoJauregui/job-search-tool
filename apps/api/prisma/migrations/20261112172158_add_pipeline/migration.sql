-- CreateTable
CREATE TABLE "pipeline_entries" (
    "id" SERIAL NOT NULL,
    "job_posting_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pipeline_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pipeline_status_changes" (
    "id" SERIAL NOT NULL,
    "pipeline_entry_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "changed_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pipeline_status_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pipeline_entries_job_posting_id_key" ON "pipeline_entries"("job_posting_id");

-- CreateIndex
CREATE INDEX "pipeline_status_changes_pipeline_entry_id_idx" ON "pipeline_status_changes"("pipeline_entry_id");

-- AddForeignKey
ALTER TABLE "pipeline_entries" ADD CONSTRAINT "pipeline_entries_job_posting_id_fkey" FOREIGN KEY ("job_posting_id") REFERENCES "job_postings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_status_changes" ADD CONSTRAINT "pipeline_status_changes_pipeline_entry_id_fkey" FOREIGN KEY ("pipeline_entry_id") REFERENCES "pipeline_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
