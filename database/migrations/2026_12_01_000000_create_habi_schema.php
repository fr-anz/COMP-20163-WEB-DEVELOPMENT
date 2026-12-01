<?php

use App\Schema\Initializer;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Habi's tables, exactly as the Slim app created them (database/sql/*.sql
 * plus HeritageUpgrade). On an existing Slim database the tables are kept and
 * only upgraded, so the production SQLite file can be copied in unchanged.
 * Seeding is separate: `php artisan db:seed` (DatabaseSeeder).
 */
return new class () extends Migration {
    /** The rebuild needs PRAGMA foreign_keys = OFF, which is ignored inside a transaction. */
    public $withinTransaction = false;

    public function up(): void
    {
        Initializer::initialize(DB::connection()->getPdo(), database_path('sql'), static function (): void {
        });
    }

    public function down(): void
    {
        $pdo = DB::connection()->getPdo();
        $pdo->exec('PRAGMA foreign_keys = OFF');
        foreach (array_reverse(Initializer::REQUIRED_TABLES) as $table) {
            $pdo->exec('DROP TABLE IF EXISTS ' . $table);
        }
        $pdo->exec('PRAGMA foreign_keys = ON');
    }
};
