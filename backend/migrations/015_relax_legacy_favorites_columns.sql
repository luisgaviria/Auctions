-- +goose Up
-- Older deployments may have copied auction columns into favorites.
-- The current application writes only user_id and auction_id, so legacy
-- columns must not require values on a new favorite insert.
-- +goose StatementBegin
DO $$
DECLARE
    legacy_column RECORD;
BEGIN
    FOR legacy_column IN
        SELECT c.column_name
        FROM information_schema.columns AS c
        WHERE c.table_schema = current_schema()
          AND c.table_name = 'favorites'
          AND c.is_nullable = 'NO'
          AND c.is_identity = 'NO'
          AND c.column_name NOT IN ('user_id', 'auction_id')
          AND NOT EXISTS (
              SELECT 1
              FROM information_schema.table_constraints AS tc
              JOIN information_schema.key_column_usage AS kcu
                ON kcu.constraint_schema = tc.constraint_schema
               AND kcu.constraint_name = tc.constraint_name
               AND kcu.table_schema = tc.table_schema
               AND kcu.table_name = tc.table_name
              WHERE tc.table_schema = c.table_schema
                AND tc.table_name = c.table_name
                AND tc.constraint_type = 'PRIMARY KEY'
                AND kcu.column_name = c.column_name
          )
    LOOP
        EXECUTE format(
            'ALTER TABLE %I.%I ALTER COLUMN %I DROP NOT NULL',
            current_schema(),
            'favorites',
            legacy_column.column_name
        );
    END LOOP;
END
$$;
-- +goose StatementEnd
