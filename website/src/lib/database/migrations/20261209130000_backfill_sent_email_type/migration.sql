-- Rows from before the type column, so Admin > Emails counts them too.
UPDATE "sent_email" SET "type" = 'monthly-summary' WHERE "type" IS NULL AND "subject" LIKE 'Monthly summary%';

UPDATE "sent_email" SET "type" = 'campaign-edited' WHERE "type" IS NULL AND "subject" LIKE 'Campaign edited:%';
