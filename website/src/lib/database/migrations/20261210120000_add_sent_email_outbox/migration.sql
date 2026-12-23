ALTER TYPE "SentEmailStatus" ADD VALUE 'scheduled';
ALTER TYPE "SentEmailStatus" ADD VALUE 'skipped';

ALTER TABLE "sent_email"
ADD COLUMN "scheduled_for" TIMESTAMPTZ(3),
ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "data" JSONB;

CREATE INDEX "sent_email_status_scheduled_for_idx" ON "sent_email"("status", "scheduled_for");
