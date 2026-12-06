<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * A catalog version that SQLite bumps itself on every write to a table the
 * storefront shows (App\Support\CatalogCache keys its cached reads on it).
 *
 * Triggers rather than application code: the services write through raw
 * PDO from requests, console commands, seeding and migrations alike, and a
 * trigger sees every one of them. The bump also commits or rolls back with
 * the write that caused it, so a cached read can never outlive its data.
 */
return new class () extends Migration {
    public const TABLES = ['products', 'product_images', 'weavers', 'categories', 'journal_articles'];

    public function up(): void
    {
        DB::unprepared('CREATE TABLE IF NOT EXISTS catalog_state (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            version INTEGER NOT NULL
        )');
        DB::unprepared('INSERT OR IGNORE INTO catalog_state (id, version) VALUES (1, 1)');

        foreach (self::TABLES as $table) {
            foreach (['INSERT', 'UPDATE', 'DELETE'] as $event) {
                $name = 'catalog_bump_' . $table . '_' . strtolower($event);
                DB::unprepared("DROP TRIGGER IF EXISTS {$name}");
                DB::unprepared("CREATE TRIGGER {$name} AFTER {$event} ON {$table}
                    BEGIN UPDATE catalog_state SET version = version + 1 WHERE id = 1; END");
            }
        }
    }

    public function down(): void
    {
        foreach (self::TABLES as $table) {
            foreach (['insert', 'update', 'delete'] as $event) {
                DB::unprepared("DROP TRIGGER IF EXISTS catalog_bump_{$table}_{$event}");
            }
        }
        DB::unprepared('DROP TABLE IF EXISTS catalog_state');
    }
};
