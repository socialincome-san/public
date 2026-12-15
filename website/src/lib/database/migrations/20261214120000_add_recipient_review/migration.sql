-- AlterTable
ALTER TABLE "recipient" ADD COLUMN "flagged_for_review" BOOLEAN NOT NULL DEFAULT false;

-- CreateEnum
CREATE TYPE "RecipientReviewAction" AS ENUM ('flag', 'unflag', 'note');

-- CreateTable
CREATE TABLE "recipient_review_note" (
    "id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "action" "RecipientReviewAction" NOT NULL,
    "text" TEXT NOT NULL,
    "author_user_id" TEXT,
    "author_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipient_review_note_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recipient_review_note_recipient_id_created_at_idx" ON "recipient_review_note"("recipient_id", "created_at");

-- AddForeignKey
ALTER TABLE "recipient_review_note" ADD CONSTRAINT "recipient_review_note_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "recipient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipient_review_note" ADD CONSTRAINT "recipient_review_note_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
