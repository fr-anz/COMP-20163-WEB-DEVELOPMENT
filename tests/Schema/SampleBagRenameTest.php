<?php

declare(strict_types=1);

namespace Tests\Schema;

use Illuminate\Support\Facades\Artisan;
use PDO;
use Tests\TestSupport\IsolatedDatabaseTestCase;

/**
 * The reviewed dataset renames the sample bags and weavers
 * (2026_12_09_000000_rename_sample_bags). A database seeded with the old
 * names catches up on the next boot without losing shop changes, and a bag an
 * administrator renamed is left alone.
 */
final class SampleBagRenameTest extends IsolatedDatabaseTestCase
{
    public function testOldSampleCatalogTakesTheDatasetNames(): void
    {
        $pdo = $this->database();
        $this->migrateAndSeed();
        Artisan::call('migrate:rollback', ['--path' => 'database/migrations/2026_12_09_000000_rename_sample_bags.php', '--force' => true]);

        self::assertSame(
            ['sinag-tote' => 'Sinag Tote', 'lupa-satchel' => 'Lupa Satchel', 'tala-sling' => 'Tala Sling', 'maya-clutch' => 'Maya Clutch'],
            $pdo->query('SELECT slug, name FROM products ORDER BY id')->fetchAll(PDO::FETCH_KEY_PAIR),
        );
        $pdo->exec("UPDATE products SET price_centavos = 123400, stock = 2 WHERE slug = 'sinag-tote'");
        $pdo->exec("UPDATE products SET story_fil = 'Lumang kuwento' WHERE slug = 'maya-clutch'");
        $pdo->exec("UPDATE products SET name = 'Custom Satchel' WHERE slug = 'lupa-satchel'");

        $this->migrateAndSeed();

        self::assertSame(
            ['lakapati-buslo' => 'Lakapati Buslo', 'lupa-satchel' => 'Custom Satchel', 'tala-kalupi' => 'Tala Kalupi', 'mayari-pitaka' => 'Mayari Pitaka'],
            $pdo->query('SELECT slug, name FROM products ORDER BY id')->fetchAll(PDO::FETCH_KEY_PAIR),
        );
        $tote = $pdo->query("SELECT price_centavos, stock, dimensions FROM products WHERE slug = 'lakapati-buslo'")->fetch();
        self::assertSame([123400, 2], [(int) $tote['price_centavos'], (int) $tote['stock']], 'Shop changes survive.');
        self::assertSame(['width' => 33, 'height' => 29, 'depth' => 10], json_decode((string) $tote['dimensions'], true));

        $clutch = $pdo->query(
            "SELECT p.fiber, p.story_fil, p.community, w.slug AS weaver FROM products p
             JOIN weavers w ON w.id = p.weaver_id WHERE p.slug = 'mayari-pitaka'"
        )->fetch();
        self::assertSame(['abaca', null, 'Albay', 'lourdes-albay'], array_values($clutch));
        self::assertSame(
            'pandan',
            (string) $pdo->query("SELECT fiber FROM products WHERE slug = 'tala-kalupi'")->fetchColumn(),
        );

        self::assertSame(
            ['/assets/img/products/lakapati-buslo.webp', '/assets/img/products/lupa-satchel.webp',
                '/assets/img/products/tala-kalupi.webp', '/assets/img/products/mayari-pitaka.webp'],
            $pdo->query('SELECT path FROM product_images ORDER BY product_id')->fetchAll(PDO::FETCH_COLUMN),
        );
        self::assertSame(
            ['elena-bolinao' => 'Manang Elena Macaraeg', 'rosa-basey' => 'Aling Rosa Reyes',
                'lourdes-albay' => 'Nanay Lourdes Abella', 'maricel-luisiana' => 'Ate Maricel Dizon'],
            $pdo->query("SELECT slug, display_name FROM weavers WHERE slug != 'unassigned' ORDER BY id")
                ->fetchAll(PDO::FETCH_KEY_PAIR),
        );
        self::assertSame(
            'elena-bolinao@weavers.invalid',
            (string) $pdo->query("SELECT email FROM weavers WHERE slug = 'elena-bolinao'")->fetchColumn(),
        );
    }
}
