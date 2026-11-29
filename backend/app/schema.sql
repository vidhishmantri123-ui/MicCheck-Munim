-- Munim database schema v3
-- Apply with init_db(); uses CREATE TABLE IF NOT EXISTS for idempotency.
-- Existing v2 databases upgrade in place via guarded ALTERs in db.init_db.

PRAGMA user_version = 3;

CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    created_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    type        TEXT NOT NULL CHECK(type IN ('credit', 'repayment')),
    amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
    note        TEXT,
    created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_customer
    ON transactions(customer_id, created_at);

CREATE TABLE IF NOT EXISTS expenses (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    label            TEXT NOT NULL,
    normalized_label TEXT NOT NULL,
    amount_paise     INTEGER NOT NULL CHECK(amount_paise > 0),
    kind             TEXT NOT NULL DEFAULT 'general' CHECK(kind IN ('general','stock')),
    stock_movement_id INTEGER NULL REFERENCES stock_movements(id),
    created_at       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_expenses_created_at ON expenses(created_at);

CREATE TABLE IF NOT EXISTS items (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    quantity        REAL NOT NULL DEFAULT 0,
    unit            TEXT NOT NULL DEFAULT 'unit',
    low_threshold   REAL NOT NULL DEFAULT 5,
    created_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id    INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    delta      REAL NOT NULL,
    reason     TEXT NOT NULL CHECK(reason IN ('in', 'out')),
    cost_paise INTEGER NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_item
    ON stock_movements(item_id, created_at);

CREATE TABLE IF NOT EXISTS idempotency (
    request_id    TEXT PRIMARY KEY,
    response_json TEXT NOT NULL,
    created_at    TEXT NOT NULL
);
