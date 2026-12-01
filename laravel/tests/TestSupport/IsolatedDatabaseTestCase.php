<?php

declare(strict_types=1);

namespace Tests\TestSupport;

use PDO;
use Tests\TestCase;

/**
 * Service tests from the Slim app: each test gets its own SQLite file and a
 * plain PDO handle (the ported services take PDO), with the demo admin
 * credentials in config so Initializer can seed.
 */
abstract class IsolatedDatabaseTestCase extends TestCase
{
    private ?string $tempDir = null;
    private ?PDO $pdo = null;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tempDir = sys_get_temp_dir() . '/habi-test-' . getmypid() . '-' . uniqid();
        $this->assertTrue(mkdir($this->tempDir, 0775, true), 'Failed to create test fixture directory.');

        config([
            'habi.admin_seed.email' => 'admin@example.test',
            'habi.admin_seed.password_hash' => password_hash('habi-demo-password', PASSWORD_DEFAULT),
            'habi.admin_seed.name' => 'Demo administrator',
        ]);
    }

    protected function tearDown(): void
    {
        $this->pdo = null;

        if ($this->tempDir !== null) {
            foreach (['app.sqlite', 'app.sqlite-wal', 'app.sqlite-shm'] as $file) {
                if (is_file($this->tempDir . '/' . $file)) {
                    @unlink($this->tempDir . '/' . $file);
                }
            }
            @rmdir($this->tempDir);
        }

        parent::tearDown();
    }

    protected function dsn(): string
    {
        return 'sqlite:' . $this->tempDir . '/app.sqlite';
    }

    protected function database(): PDO
    {
        return $this->pdo ??= self::connect($this->dsn());
    }

    /** The same connection settings as the Slim app's Database class. */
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

    protected function migrationsDir(): string
    {
        return habi_repo_root() . '/database/sql';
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
