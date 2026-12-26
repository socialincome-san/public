-- CreateTable
CREATE TABLE "local_partner_account" (
    "id" TEXT NOT NULL,
    "local_partner_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "local_partner_account_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "local_partner_account_local_partner_id_account_id_key" ON "local_partner_account"("local_partner_id", "account_id");
CREATE INDEX "local_partner_account_account_id_idx" ON "local_partner_account"("account_id");

-- AddForeignKeys
ALTER TABLE "local_partner_account" ADD CONSTRAINT "local_partner_account_local_partner_id_fkey" FOREIGN KEY ("local_partner_id") REFERENCES "local_partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "local_partner_account" ADD CONSTRAINT "local_partner_account_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve existing partner accounts as join mappings.
INSERT INTO "local_partner_account" ("id", "local_partner_id", "account_id")
SELECT 'lpacct-' || "id", "id", "account_id"
FROM "local_partner";
