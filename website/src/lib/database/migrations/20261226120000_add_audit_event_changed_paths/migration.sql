-- AlterTable
ALTER TABLE "audit_event" ADD COLUMN "changed_paths" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Fills existing updates by comparing each snapshot with the entity's
-- previous one, like the application does for new events: every changed
-- field as a dot path, plus its parents. Empty objects count as fields. The
-- append-only trigger is disabled for this one backfill only, inside the
-- transaction so a failed backfill cannot leave it disabled.
BEGIN;

ALTER TABLE "audit_event" DISABLE TRIGGER "audit_event_append_only";

WITH RECURSIVE "ordered" AS (
    SELECT
        "id",
        "action",
        "snapshot",
        LAG("id") OVER "history" AS "previous_id",
        LAG("snapshot") OVER "history" AS "previous_snapshot"
    FROM "audit_event"
    WINDOW "history" AS (PARTITION BY "entity_type", "entity_id" ORDER BY "created_at", "id")
),
"nodes" AS (
    SELECT "ordered"."id", "side"."is_new", ARRAY[]::TEXT[] AS "path", "side"."value"
    FROM "ordered"
    CROSS JOIN LATERAL (VALUES (FALSE, "previous_snapshot"), (TRUE, "snapshot")) AS "side" ("is_new", "value")
    WHERE "action" = 'update' AND "previous_id" IS NOT NULL
    UNION ALL
    SELECT "nodes"."id", "nodes"."is_new", "nodes"."path" || "child"."key", "child"."value"
    FROM "nodes"
    CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof("nodes"."value") = 'object' THEN "nodes"."value" ELSE '{}'::JSONB END) AS "child"
),
"leaves" AS (
    SELECT "id", "is_new", "path", "value"
    FROM "nodes"
    WHERE CARDINALITY("path") > 0 AND (jsonb_typeof("value") NOT IN ('object', 'null') OR "value" = '{}'::JSONB)
),
"changes" AS (
    SELECT COALESCE("old"."id", "new"."id") AS "id", COALESCE("old"."path", "new"."path") AS "path"
    FROM (SELECT * FROM "leaves" WHERE NOT "is_new") AS "old"
    FULL JOIN (SELECT * FROM "leaves" WHERE "is_new") AS "new" ON "new"."id" = "old"."id" AND "new"."path" = "old"."path"
    WHERE "old"."value" IS DISTINCT FROM "new"."value"
),
"changed" AS (
    SELECT "id", ARRAY_AGG(DISTINCT ARRAY_TO_STRING("path"[1:"depth"], '.')) AS "paths"
    FROM "changes"
    CROSS JOIN LATERAL GENERATE_SERIES(1, CARDINALITY("path")) AS "depth"
    GROUP BY "id"
)
UPDATE "audit_event"
SET "changed_paths" = "changed"."paths"
FROM "changed"
WHERE "audit_event"."id" = "changed"."id";

ALTER TABLE "audit_event" ENABLE TRIGGER "audit_event_append_only";

COMMIT;
