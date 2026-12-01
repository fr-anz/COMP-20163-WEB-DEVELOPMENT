<?php

use App\Database\SchemaV2Upgrade;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Habi's tables (SDD §5, §15.2). Money is integer centavos (₱1 = 100).
 *
 * Every table is created only when missing, so the same migration serves a
 * new install and a database from before this migration: on an older
 * (pre-PRD 2.0) database the missing tables are added and SchemaV2Upgrade
 * rebuilds products and orders in place, keeping every row. CHECK
 * constraints are written as SQL because the schema builder cannot express
 * them. Demo content comes from `php artisan db:seed`.
 */
return new class () extends Migration {
    /** The table rebuild needs PRAGMA foreign_keys = OFF, which is ignored inside a transaction. */
    public $withinTransaction = false;

    private const TABLES = [
        'admins', 'weavers', 'categories', 'products', 'product_images', 'orders', 'order_items',
        'order_events', 'payment_proofs', 'stock_audit', 'login_attempts', 'journal_articles',
    ];

    public function up(): void
    {
        $pdo = DB::connection()->getPdo();
        $foreignKeys = (int) $pdo->query('PRAGMA foreign_keys')->fetchColumn();
        $pdo->exec('PRAGMA foreign_keys = OFF');
        $pdo->exec('BEGIN IMMEDIATE');
        try {
            $pdo->exec(self::schema());
            SchemaV2Upgrade::apply($pdo);
            SchemaV2Upgrade::assertForeignKeys($pdo);
            $pdo->exec('COMMIT');
        } catch (Throwable $failure) {
            $pdo->exec('ROLLBACK');
            throw $failure;
        } finally {
            $pdo->exec('PRAGMA foreign_keys = ' . ($foreignKeys === 1 ? 'ON' : 'OFF'));
        }
    }

    public function down(): void
    {
        $pdo = DB::connection()->getPdo();
        $pdo->exec('PRAGMA foreign_keys = OFF');
        foreach (array_reverse(self::TABLES) as $table) {
            $pdo->exec('DROP TABLE IF EXISTS ' . $table);
        }
        $pdo->exec('PRAGMA foreign_keys = ON');
    }

    private static function schema(): string
    {
        return <<<'SQL'
            CREATE TABLE IF NOT EXISTS admins (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                name TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS weavers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                slug TEXT NOT NULL UNIQUE,
                display_name TEXT NOT NULL,
                community TEXT NOT NULL DEFAULT '',
                region TEXT NOT NULL DEFAULT '',
                fibers TEXT NOT NULL DEFAULT '',
                techniques TEXT NOT NULL DEFAULT '',
                story TEXT NOT NULL DEFAULT '',
                story_fil TEXT,
                photo_path TEXT,
                is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
                created_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL UNIQUE,
                name_fil TEXT,
                sort_order INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
            );

            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sku TEXT NOT NULL UNIQUE,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                weaver_id INTEGER NOT NULL REFERENCES weavers(id),
                category_id INTEGER NOT NULL REFERENCES categories(id),
                category TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                description_fil TEXT,
                materials TEXT NOT NULL DEFAULT '',
                place_of_make TEXT NOT NULL DEFAULT '',
                fiber TEXT NOT NULL DEFAULT 'other',
                community TEXT NOT NULL DEFAULT '',
                region TEXT NOT NULL DEFAULT '',
                technique TEXT NOT NULL DEFAULT '',
                story TEXT NOT NULL DEFAULT '',
                story_fil TEXT,
                price_centavos INTEGER NOT NULL CHECK (price_centavos >= 0),
                stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
                low_stock_threshold INTEGER NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
                dimensions TEXT NOT NULL DEFAULT '{}',
                three_config TEXT,
                listing_status TEXT NOT NULL DEFAULT 'active'
                    CHECK (listing_status IN ('pending_review', 'active', 'archived', 'deactivated')),
                is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS product_images (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
                path TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                is_primary INTEGER NOT NULL DEFAULT 1 CHECK (is_primary IN (0, 1))
            );

            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_number TEXT NOT NULL UNIQUE,
                status TEXT NOT NULL CHECK (status IN (
                    'pending', 'confirmed', 'packed', 'shipped', 'delivered', 'rejected', 'cancelled'
                )),
                payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'transfer', 'card')),
                payment_status TEXT NOT NULL CHECK (payment_status IN (
                    'unpaid', 'for_verification', 'paid', 'rejected'
                )),
                customer_name TEXT NOT NULL,
                customer_email TEXT NOT NULL,
                customer_phone TEXT NOT NULL DEFAULT '',
                shipping_address1 TEXT NOT NULL DEFAULT '',
                shipping_address2 TEXT NOT NULL DEFAULT '',
                shipping_city TEXT NOT NULL DEFAULT '',
                shipping_postal_code TEXT NOT NULL DEFAULT '',
                shipping_region TEXT NOT NULL DEFAULT '',
                shipping_fee_centavos INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee_centavos >= 0),
                subtotal_centavos INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_centavos >= 0),
                total_centavos INTEGER NOT NULL DEFAULT 0 CHECK (total_centavos >= 0),
                payment_last4 TEXT,
                payment_brand TEXT,
                payment_result TEXT,
                rejection_reason TEXT,
                idempotency_key TEXT UNIQUE,
                status_changed_at TEXT NOT NULL DEFAULT (datetime('now')),
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
                product_id INTEGER NOT NULL REFERENCES products(id),
                name_snapshot TEXT NOT NULL,
                price_centavos INTEGER NOT NULL CHECK (price_centavos >= 0),
                qty INTEGER NOT NULL CHECK (qty > 0),
                line_total_centavos INTEGER NOT NULL CHECK (line_total_centavos >= 0),
                weaver_id INTEGER REFERENCES weavers(id),
                weaver_name_snapshot TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);

            CREATE TABLE IF NOT EXISTS order_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
                field TEXT NOT NULL CHECK (field IN ('status', 'payment_status')),
                old_value TEXT,
                new_value TEXT NOT NULL,
                actor_role TEXT NOT NULL CHECK (actor_role IN ('customer', 'admin', 'system')),
                actor_id INTEGER,
                note TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE INDEX IF NOT EXISTS idx_order_events_order_created ON order_events (order_id, created_at);

            CREATE TABLE IF NOT EXISTS payment_proofs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
                path TEXT NOT NULL,
                sender_reference TEXT NOT NULL DEFAULT '',
                uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
                reviewed_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                reviewed_at TEXT,
                review_note TEXT
            );

            CREATE TABLE IF NOT EXISTS stock_audit (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
                admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                old_stock INTEGER NOT NULL,
                new_stock INTEGER NOT NULL,
                reason TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                weaver_id INTEGER REFERENCES weavers(id) ON DELETE SET NULL
            );

            -- Sign-in throttle (SDD §10, R19): failed attempts per hashed
            -- email+IP key; five failures lock the key for 60 seconds.
            CREATE TABLE IF NOT EXISTS login_attempts (
                throttle_key TEXT PRIMARY KEY,
                failures INTEGER NOT NULL DEFAULT 0 CHECK (failures >= 0),
                locked_until INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS journal_articles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                title_fil TEXT,
                excerpt TEXT NOT NULL DEFAULT '',
                excerpt_fil TEXT,
                body TEXT NOT NULL DEFAULT '',
                body_fil TEXT,
                sources TEXT NOT NULL DEFAULT '',
                cover_path TEXT,
                status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
                published_at TEXT,
                updated_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            SQL;
    }
};
