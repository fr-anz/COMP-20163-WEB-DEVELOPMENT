<?php

declare(strict_types=1);

namespace Tests\Schema;

use Database\Seeders\ProductCatalog;
use Database\Seeders\SampleContent;
use Illuminate\Support\Facades\Artisan;
use PDO;
use Tests\TestSupport\IsolatedDatabaseTestCase;

/**
 * 2026_12_11_000000_translate_sample_bags fills the Filipino description and
 * story of sample bags and weavers on databases seeded before they existed,
 * leaving a field alone when its English text was edited or a Filipino text
 * was already entered.
 */
final class SampleFilipinoContentTest extends IsolatedDatabaseTestCase
{
    private const MIGRATION = 'database/migrations/2026_12_11_000000_translate_sample_bags.php';

    public function testExistingSampleRowsGetTheirFilipinoText(): void
    {
        $pdo = $this->database();
        $this->migrateAndSeed();
        Artisan::call('migrate:rollback', ['--path' => self::MIGRATION, '--force' => true]);

        self::assertSame(
            [0],
            array_values(array_unique(array_map('intval', $pdo->query(
                'SELECT description_fil IS NOT NULL OR story_fil IS NOT NULL FROM products'
            )->fetchAll(PDO::FETCH_COLUMN)))),
            'Rolling back clears the seeded Filipino text.'
        );
        $pdo->exec("UPDATE products SET description = 'Edited by the shop.' WHERE slug = 'lakapati-buslo'");
        $pdo->exec("UPDATE products SET story_fil = 'Sariling kuwento.' WHERE slug = 'tala-kalupi'");
        $pdo->exec("UPDATE weavers SET story_fil = '' WHERE slug = 'rosa-basey'");

        Artisan::call('migrate', ['--force' => true]);

        $products = array_column(ProductCatalog::products(), null, 'slug');
        $rows = $pdo->query('SELECT slug, description_fil, story_fil FROM products')->fetchAll(PDO::FETCH_UNIQUE | PDO::FETCH_ASSOC);
        self::assertNull($rows['lakapati-buslo']['description_fil'], 'An edited English description is not translated.');
        self::assertSame($products['lakapati-buslo']['story_fil'], $rows['lakapati-buslo']['story_fil']);
        self::assertSame('Sariling kuwento.', $rows['tala-kalupi']['story_fil'], 'An entered translation stays.');
        self::assertSame($products['tala-kalupi']['description_fil'], $rows['tala-kalupi']['description_fil']);
        self::assertSame($products['habagat-tampipi']['description_fil'], $rows['habagat-tampipi']['description_fil']);

        $weavers = array_column(SampleContent::weavers(), 'story_fil', 'slug');
        self::assertSame(
            $weavers,
            $pdo->query("SELECT slug, story_fil FROM weavers WHERE slug != 'unassigned' ORDER BY id")
                ->fetchAll(PDO::FETCH_KEY_PAIR),
        );
    }
}
