<?php

declare(strict_types=1);

namespace Tests\Schema;

use Illuminate\Support\Facades\Artisan;
use PDO;
use Tests\TestSupport\IsolatedDatabaseTestCase;

/**
 * 2026_12_10_000000_drop_replaced_product_images removes the photos left
 * behind by the old "replace photo" (kept as non-primary rows) and keeps each
 * product's current photo.
 */
final class ReplacedProductImagesTest extends IsolatedDatabaseTestCase
{
    public function testReplacedPhotosAreRemovedAndCurrentOnesKept(): void
    {
        $pdo = $this->database();
        $this->migrateAndSeed();
        $migration = 'database/migrations/2026_12_10_000000_drop_replaced_product_images.php';
        Artisan::call('migrate:rollback', ['--path' => $migration, '--force' => true]);

        $id = (int) $pdo->query('SELECT id FROM products ORDER BY id LIMIT 1')->fetchColumn();
        $current = (string) $pdo->query("SELECT path FROM product_images WHERE product_id = {$id} AND is_primary = 1")->fetchColumn();
        $pdo->exec("INSERT INTO product_images (product_id, path, sort_order, is_primary) VALUES ({$id}, '/uploads/replaced.png', 1, 0)");

        Artisan::call('migrate', ['--path' => $migration, '--force' => true]);

        self::assertSame(
            [$current],
            $pdo->query("SELECT path FROM product_images WHERE product_id = {$id}")->fetchAll(PDO::FETCH_COLUMN),
        );
    }
}
