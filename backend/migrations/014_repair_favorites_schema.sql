-- +goose Up

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER,
    auction_id INTEGER
);

ALTER TABLE favorites
    ADD COLUMN IF NOT EXISTS user_id INTEGER,
    ADD COLUMN IF NOT EXISTS auction_id INTEGER;

-- Migrate older email-based favorites schemas when applicable.
-- +goose StatementBegin
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'favorites'
          AND column_name = 'email'
    ) THEN
        EXECUTE '
            UPDATE favorites f
            SET user_id = u.id
            FROM users u
            WHERE f.user_id IS NULL
              AND LOWER(BTRIM(f.email)) = LOWER(BTRIM(u.email))
        ';
    END IF;
END
$$;
-- +goose StatementEnd

DELETE FROM favorites
WHERE user_id IS NULL OR auction_id IS NULL;

DELETE FROM favorites a
USING favorites b
WHERE a.ctid > b.ctid
  AND a.user_id = b.user_id
  AND a.auction_id = b.auction_id;

ALTER TABLE favorites
    ALTER COLUMN user_id SET NOT NULL,
    ALTER COLUMN auction_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_favorites_user_auction
    ON favorites (user_id, auction_id);

-- +goose StatementBegin
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_favorites_user'
          AND conrelid = 'favorites'::regclass
    ) THEN
        ALTER TABLE favorites
            ADD CONSTRAINT fk_favorites_user
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_favorites_auction'
          AND conrelid = 'favorites'::regclass
    ) THEN
        ALTER TABLE favorites
            ADD CONSTRAINT fk_favorites_auction
            FOREIGN KEY (auction_id) REFERENCES auctions(id) ON DELETE CASCADE;
    END IF;
END
$$;
-- +goose StatementEnd

-- +goose Down
ALTER TABLE favorites DROP COLUMN IF EXISTS user_id;
