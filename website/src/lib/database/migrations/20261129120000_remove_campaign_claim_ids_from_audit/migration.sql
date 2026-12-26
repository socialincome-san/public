-- Campaign snapshots stored the claim IDs of pending campaigns, which act as
-- bearer tokens to take over a campaign. Snapshots no longer include them;
-- this removes them from existing events. The append-only trigger is
-- disabled for this one cleanup only, inside the transaction so a failed
-- cleanup cannot leave it disabled.
BEGIN;

ALTER TABLE "audit_event" DISABLE TRIGGER "audit_event_append_only";

UPDATE "audit_event"
SET "snapshot" = "snapshot" - 'campaignPendings'
WHERE "entity_type" = 'campaign' AND "snapshot" ? 'campaignPendings';

ALTER TABLE "audit_event" ENABLE TRIGGER "audit_event_append_only";

COMMIT;
