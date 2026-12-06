<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Services\ProductService;
use App\Support\CatalogCache;
use Illuminate\Support\Facades\Cache;
use Tests\TestSupport\IsolatedDatabaseTestCase;

final class CatalogCacheTest extends IsolatedDatabaseTestCase
{
    private const TABLES = ['products', 'product_images', 'weavers', 'categories', 'journal_articles'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateAndSeed();
    }

    public function testReadsAreCachedUntilAnyWriteToTheCatalog(): void
    {
        $products = new ProductService($this->database(), 'en');
        $slug = $products->list()['products'][0]['slug'];
        $name = $products->getBySlug($slug)['name'];

        // A second read is served from the cache, under the current version.
        $version = $this->version();
        self::assertTrue(Cache::has("catalog.{$version}.products.slug.en." . md5($slug)));
        self::assertSame($name, $products->getBySlug($slug)['name']);

        // A write through raw SQL (as the services, console and seeding do) bumps the
        // version in the same statement, so the next read sees it.
        $this->database()->prepare('UPDATE products SET name = ? WHERE slug = ?')->execute(['Renamed', $slug]);
        self::assertGreaterThan($version, $this->version());
        self::assertSame('Renamed', $products->getBySlug($slug)['name']);
    }

    public function testARolledBackWriteDoesNotChangeTheVersion(): void
    {
        $version = $this->version();
        $pdo = $this->database();
        $pdo->beginTransaction();
        $pdo->exec("UPDATE weavers SET display_name = display_name || '!'");
        $pdo->rollBack();

        self::assertSame($version, $this->version());
    }

    public function testEveryCatalogTableKeepsItsTriggers(): void
    {
        // A table rebuild (CREATE new, copy, DROP old, RENAME) silently drops triggers;
        // a migration that rebuilds one of these tables must create its triggers again.
        $triggers = $this->database()->query(
            "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'catalog_bump_%' ORDER BY name"
        )->fetchAll(\PDO::FETCH_COLUMN);

        $expected = [];
        foreach (self::TABLES as $table) {
            foreach (['delete', 'insert', 'update'] as $event) {
                $expected[] = "catalog_bump_{$table}_{$event}";
            }
        }
        sort($expected);

        self::assertSame($expected, $triggers);
    }

    public function testPruningDeletesOnlyExpiredDatabaseCacheRows(): void
    {
        config(['cache.default' => 'database', 'responsecache.cache.store' => 'database']);
        $this->database()->exec("INSERT INTO cache (key, value, expiration) VALUES
            ('old', 'x', " . (time() - 5) . "), ('live', 'x', " . (time() + 600) . ')');

        self::assertSame(1, CatalogCache::pruneExpired());
        self::assertSame(['live'], $this->database()->query('SELECT key FROM cache')->fetchAll(\PDO::FETCH_COLUMN));
    }

    private function version(): int
    {
        return (int) $this->database()->query('SELECT version FROM catalog_state WHERE id = 1')->fetchColumn();
    }
}
