<?php

declare(strict_types=1);

namespace Tests\TestSupport;

use App\Database\SchemaV2Upgrade;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PDO;
use Tests\TestCase;

/**
 * Service tests: each test gets its own SQLite file as Laravel's database,
 * built by the real migration and seeder (migrateAndSeed()), and the services
 * receive that connection's PDO handle.
 */
abstract class IsolatedDatabaseTestCase extends TestCase
{
    private ?string $tempDir = null;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tempDir = sys_get_temp_dir() . '/habi-test-' . getmypid() . '-' . uniqid();
        $this->assertTrue(mkdir($this->tempDir, 0775, true), 'Failed to create test fixture directory.');
        touch($this->tempDir . '/app.sqlite');

        config([
            'database.connections.sqlite.database' => $this->tempDir . '/app.sqlite',
            'habi.admin_seed.email' => 'admin@example.test',
            'habi.admin_seed.password_hash' => password_hash('habi-demo-password', PASSWORD_DEFAULT),
            'habi.admin_seed.name' => 'Demo administrator',
        ]);
        DB::purge('sqlite');
    }

    protected function tearDown(): void
    {
        DB::disconnect('sqlite');
        if ($this->tempDir !== null) {
            foreach (glob($this->tempDir . '/*') ?: [] as $file) {
                @unlink($file);
            }
            @rmdir($this->tempDir);
        }

        parent::tearDown();
    }

    /** Runs the migrations and the demo seeder on this test's database. */
    protected function migrateAndSeed(): void
    {
        Artisan::call('migrate', ['--force' => true]);
        Artisan::call('db:seed', ['--force' => true]);
    }

    /** SQL of a schema file from an older release (tests/Fixtures/schema), to build old databases. */
    protected static function oldSchema(string $file): string
    {
        $sql = file_get_contents(habi_repo_root() . '/tests/Fixtures/schema/' . $file);
        self::assertNotFalse($sql);

        return $sql;
    }

    /** True when every Habi table exists in its current (v2) shape. */
    protected static function isCurrentSchema(PDO $pdo): bool
    {
        $tables = ['admins', 'products', 'product_images', 'orders', 'order_items', 'stock_audit', 'login_attempts',
            'weavers', 'categories', 'journal_articles', 'order_events', 'payment_proofs'];
        $statement = $pdo->prepare("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = ?");
        foreach ($tables as $table) {
            $statement->execute([$table]);
            if ((int) $statement->fetchColumn() === 0) {
                return false;
            }
        }

        return SchemaV2Upgrade::isApplied($pdo);
    }

    protected function dsn(): string
    {
        return 'sqlite:' . $this->tempDir . '/app.sqlite';
    }

    protected function database(): PDO
    {
        $pdo = DB::connection()->getPdo();
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        return $pdo;
    }

    /** A separate connection with the app's SQLite settings (for worker processes). */
    public static function connect(string $dsn): PDO
    {
        $pdo = new PDO($dsn, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA foreign_keys = ON');
        $pdo->exec('PRAGMA busy_timeout = 5000');
        $pdo->exec('PRAGMA journal_mode = WAL');

        return $pdo;
    }

    protected function insertProduct(
        string $sku,
        string $name,
        int $priceCentavos,
        int $stock,
        string $listingStatus = 'active',
    ): int {
        $pdo = $this->database();
        $pdo->prepare(
            "INSERT INTO products (sku, slug, name, weaver_id, category_id, category, price_centavos, stock,
                 listing_status)
             VALUES (?, ?, ?, (SELECT MIN(id) FROM weavers), (SELECT id FROM categories WHERE name = 'Tote'),
                 'Tote', ?, ?, ?)"
        )->execute([$sku, $sku, $name, $priceCentavos, $stock, $listingStatus]);

        return (int) $pdo->lastInsertId();
    }

    protected function clearAdminCredentials(): void
    {
        config([
            'habi.admin_seed.email' => '',
            'habi.admin_seed.password_hash' => '',
            'habi.admin_seed.name' => '',
        ]);
    }
}
