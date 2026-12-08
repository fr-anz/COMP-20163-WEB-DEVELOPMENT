<?php

declare(strict_types=1);

namespace Tests\Services;

use App\Services\ProductService;
use App\Support\Catalog;
use Tests\TestSupport\IsolatedDatabaseTestCase;

final class ProductServiceTest extends IsolatedDatabaseTestCase
{
    private ProductService $products;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateAndSeed();
        $this->products = new ProductService($this->database());
    }

    public function testFeaturedIsTheDefaultSortInDeterministicIdOrderWithEightPerPage(): void
    {
        $this->addFixtureBags(6);

        $first = $this->products->list();
        $last = $this->products->list(['page' => 2]);

        self::assertSame(10, $first['total']);
        self::assertSame(2, $first['pages']);
        self::assertSame(8, $first['per_page']);
        self::assertSame('featured', $first['sort']);
        self::assertSame(
            [
                'lakapati-buslo', 'habagat-tampipi', 'tala-kalupi', 'mayari-pitaka',
                'fixture-1', 'fixture-2', 'fixture-3', 'fixture-4',
            ],
            array_column($first['products'], 'slug')
        );
        self::assertSame(
            ['fixture-5', 'fixture-6'],
            array_column($last['products'], 'slug')
        );
        self::assertSame(
            $last['products'],
            $this->products->list(['sort' => 'featured', 'page' => 2])['products']
        );
    }

    public function testNewestSortUsesCreationDate(): void
    {
        $this->database()->prepare('UPDATE products SET created_at = ? WHERE slug = ?')
            ->execute(['2099-01-01 00:00:00', 'lakapati-buslo']);

        $result = $this->products->list(['sort' => 'newest']);

        self::assertSame('newest', $result['sort']);
        self::assertSame(
            ['lakapati-buslo', 'mayari-pitaka', 'tala-kalupi', 'habagat-tampipi'],
            array_column($result['products'], 'slug')
        );
    }

    public function testSearchAndCategoryCombineIncludingMaterialDescriptions(): void
    {
        $result = $this->products->list(['q' => 'lining']);
        self::assertEqualsCanonicalizing(
            ['lakapati-buslo', 'habagat-tampipi', 'tala-kalupi'],
            array_column($result['products'], 'slug')
        );

        $result = $this->products->list(['q' => 'lining', 'category' => 'Satchel']);
        self::assertSame(1, $result['total']);
        self::assertSame(['habagat-tampipi'], array_column($result['products'], 'slug'));

        $result = $this->products->list(['q' => 'MARKET']);
        self::assertSame(['lakapati-buslo'], array_column($result['products'], 'slug'));
        self::assertSame(['Clutch', 'Satchel', 'Sling', 'Tote'], $this->products->categories());
    }

    public function testBothPriceSortsRemainOrderedAcrossPages(): void
    {
        $this->addFixtureBags(6);
        $ascending = [
            'mayari-pitaka', 'tala-kalupi', 'lakapati-buslo', 'fixture-1', 'fixture-2',
            'fixture-3', 'fixture-4', 'fixture-5', 'fixture-6', 'habagat-tampipi',
        ];

        foreach (['price_asc' => $ascending, 'price_desc' => array_reverse($ascending)] as $sort => $expected) {
            $first = $this->products->list(['sort' => $sort]);
            $second = $this->products->list(['sort' => $sort, 'page' => 2]);
            self::assertSame(
                $expected,
                array_column(array_merge($first['products'], $second['products']), 'slug')
            );
        }
    }

    public function testHideSoldOutFlagExcludesSoldOutStockFromListingAndCount(): void
    {
        $this->addFixtureBags(6);
        $this->database()->prepare('UPDATE products SET stock = 0 WHERE slug = ?')->execute(['mayari-pitaka']);

        $default = $this->products->list();
        self::assertSame(10, $default['total']);
        self::assertFalse($default['hide_soldout']);
        self::assertContains('mayari-pitaka', array_column($default['products'], 'slug'));

        $hidden = $this->products->list(['hide_soldout' => true]);
        self::assertSame(9, $hidden['total']);
        self::assertTrue($hidden['hide_soldout']);
        self::assertNotContains('mayari-pitaka', array_column(array_merge(
            $hidden['products'],
            $this->products->list(['hide_soldout' => true, 'page' => 2])['products']
        ), 'slug'));
        self::assertSame(
            ['fixture-6'],
            array_column($this->products->list(['hide_soldout' => true, 'page' => 2])['products'], 'slug')
        );

        $combined = $this->products->list(['category' => 'Clutch', 'hide_soldout' => true]);
        self::assertSame([], array_column($combined['products'], 'slug'));
        $combined = $this->products->list(['category' => 'Clutch']);
        self::assertSame(['mayari-pitaka'], array_column($combined['products'], 'slug'));
    }

    public function testInactiveProductsAreHiddenButSoldOutProductsStayBrowsable(): void
    {
        $this->database()
            ->prepare("UPDATE products SET listing_status = 'archived' WHERE slug = ?")
            ->execute(['mayari-pitaka']);
        $this->database()->prepare('UPDATE products SET stock = 0 WHERE slug = ?')->execute(['tala-kalupi']);

        $result = $this->products->list();
        self::assertSame(['lakapati-buslo', 'habagat-tampipi', 'tala-kalupi'], array_column($result['products'], 'slug'));
        self::assertSame([], $this->products->list(['category' => 'Clutch'])['products']);
        self::assertSame(0, $this->products->getBySlug('tala-kalupi')['stock']);
        self::assertNull($this->products->getBySlug('mayari-pitaka'));
        self::assertNull($this->products->getBySlug('missing-bag'));
    }

    public function testNoResultsReturnAnEmptyPageAndSearchTreatsWildcardsAsText(): void
    {
        foreach (['no-such-bag', '%', '_'] as $query) {
            $result = $this->products->list(['q' => $query, 'page' => 2]);
            self::assertSame([], $result['products']);
            self::assertSame(0, $result['total']);
            self::assertSame(1, $result['page']);
            self::assertSame(1, $result['pages']);
        }
    }

    public function testByFiberReturnsActiveProductsOfThatFiberInIdOrderUpToTheLimit(): void
    {
        $this->addFixtureBags(2);
        $this->setFiber(
            ['lakapati-buslo' => 'buri', 'fixture-1' => 'buri', 'fixture-2' => 'buri', 'tala-kalupi' => 'pandan']
        );

        self::assertSame(
            ['lakapati-buslo', 'fixture-1', 'fixture-2'],
            array_column($this->products->byFiber('buri'), 'slug')
        );
        self::assertSame(['lakapati-buslo'], array_column($this->products->byFiber('buri', 1), 'slug'));

        $this->database()
            ->prepare("UPDATE products SET listing_status = 'pending_review' WHERE slug = ?")
            ->execute(['lakapati-buslo']);
        self::assertSame(['fixture-1'], array_column($this->products->byFiber('buri', 1), 'slug'));
        self::assertSame(['tala-kalupi'], array_column($this->products->byFiber('pandan'), 'slug'));
        self::assertSame([], $this->products->byFiber('not-a-fiber'));
    }

    public function testFiberAndRegionFiltersAreAllowlistedAndCombineWithTheOtherFilters(): void
    {
        $this->addFixtureBags(9);
        $this->setFiber(
            ['lakapati-buslo' => 'buri', 'habagat-tampipi' => 'tikog', 'tala-kalupi' => 'pandan', 'mayari-pitaka' => 'abaca']
        );
        $this->database()
            ->exec("UPDATE products SET fiber = 'buri', region = 'Bicol Region' WHERE slug LIKE 'fixture-%'");
        $region = $this->database()->prepare('UPDATE products SET region = ? WHERE slug = ?');
        $region->execute(['Bicol Region', 'lakapati-buslo']);
        $region->execute(['Central Visayas', 'mayari-pitaka']);
        $region->execute(['', 'habagat-tampipi']);
        $this->database()->prepare('UPDATE products SET stock = 0 WHERE slug = ?')->execute(['fixture-9']);

        $buri = $this->products->list(['fiber' => 'buri']);
        self::assertSame('buri', $buri['fiber']);
        self::assertSame(10, $buri['total']);
        self::assertSame(2, $buri['pages']);

        $combined = $this->products->list([
            'fiber' => 'buri', 'region' => 'Bicol Region', 'hide_soldout' => true, 'sort' => 'price_desc', 'page' => 2,
        ]);
        self::assertSame(9, $combined['total']);
        self::assertSame(2, $combined['page']);
        self::assertSame('Bicol Region', $combined['region']);
        self::assertSame(['lakapati-buslo'], array_column($combined['products'], 'slug'));

        $visayas = $this->products->list(['region' => 'Central Visayas']);
        self::assertSame(['mayari-pitaka'], array_column($visayas['products'], 'slug'));
        self::assertSame([], $this->products->list(['region' => 'Central Visayas', 'category' => 'Tote'])['products']);
        $pandan = $this->products->list(['fiber' => 'pandan', 'q' => 'sling']);
        self::assertSame(['tala-kalupi'], array_column($pandan['products'], 'slug'));

        // Unknown or malformed values are ignored, never passed to SQL as filters.
        foreach (['leather', "buri' OR 1=1 --", ['buri']] as $bad) {
            $result = $this->products->list(['fiber' => $bad, 'region' => $bad]);
            self::assertSame('', $result['fiber']);
            self::assertSame('', $result['region']);
            self::assertSame(13, $result['total']);
        }

        // Options list only what active products carry; empty regions are skipped.
        $this->database()
            ->prepare("UPDATE products SET listing_status = 'archived' WHERE slug = ?")
            ->execute(['tala-kalupi']);
        self::assertSame(['buri' => 'Buri', 'tikog' => 'Tikog', 'abaca' => 'Abaca'], $this->products->fibers());
        self::assertSame(['Bicol Region', 'Central Visayas'], $this->products->regions());
        self::assertSame('', $this->products->list(['fiber' => 'pandan'])['fiber']);
    }

    public function testDetailCarriesTheStoryAndOnlyAnActivePublicWeaver(): void
    {
        $this->database()->prepare(
            "UPDATE products SET fiber = 'abaca', community = 'Virac', region = 'Bicol Region',
                 technique = 'Loom weaving', story = ? WHERE slug = 'tala-kalupi'"
        )->execute(["First paragraph.\n\nSecond paragraph."]);

        $product = $this->products->getBySlug('tala-kalupi');
        self::assertSame('abaca', $product['fiber']);
        self::assertSame('Abaca', $product['fiber_label']);
        self::assertSame('Virac', $product['community']);
        self::assertSame('Bicol Region', $product['region']);
        self::assertSame('Loom weaving', $product['technique']);
        self::assertSame("First paragraph.\n\nSecond paragraph.", $product['story']);
        self::assertTrue($product['has_3d']);
        self::assertIsArray($product['weaver']);
        $weaverSlug = $product['weaver']['slug'];
        self::assertNotSame(Catalog::PLACEHOLDER_WEAVER_SLUG, $weaverSlug);
        self::assertNotSame('', $product['weaver']['display_name']);
        self::assertTrue(is_int($product['weaver']['id']));
        self::assertTrue(array_key_exists('photo_path', $product['weaver']));

        // A deactivated weaver's bag leaves the storefront entirely.
        $this->database()->prepare('UPDATE weavers SET is_active = 0 WHERE slug = ?')->execute([$weaverSlug]);
        self::assertNull($this->products->getBySlug('tala-kalupi'));
        $this->database()->prepare('UPDATE weavers SET is_active = 1 WHERE slug = ?')->execute([$weaverSlug]);

        $placeholder = Catalog::placeholderWeaverId($this->database());
        $this->database()->prepare('UPDATE weavers SET is_active = 1 WHERE id = ?')->execute([$placeholder]);
        $this->database()->prepare('UPDATE products SET weaver_id = ? WHERE slug = ?')
            ->execute([$placeholder, 'tala-kalupi']);
        self::assertNull($this->products->getBySlug('tala-kalupi')['weaver']);
    }

    public function testProductsWithoutAThreeDConfigHaveNoConfigAndNoViewerFlag(): void
    {
        foreach (["NULL", "''", "'   '"] as $value) {
            $this->database()->exec("UPDATE products SET three_config = $value WHERE slug = 'mayari-pitaka'");
            self::assertNull($this->products->get3dConfig('mayari-pitaka'));
            self::assertFalse($this->products->getBySlug('mayari-pitaka')['has_3d']);
        }
        self::assertTrue($this->products->getBySlug('lakapati-buslo')['has_3d']);
        self::assertIsArray($this->products->get3dConfig('lakapati-buslo'));
    }

    public function testByWeaverListsOnlyThatWeaversActiveProducts(): void
    {
        $weaverId = (int) $this->database()->query("SELECT weaver_id FROM products WHERE slug = 'lakapati-buslo'")
            ->fetchColumn();
        $other = (int) $this->database()->query("SELECT weaver_id FROM products WHERE slug = 'mayari-pitaka'")
            ->fetchColumn();
        self::assertNotSame($weaverId, $other);
        $this->addFixtureBags(2);
        $this->database()->prepare("UPDATE products SET weaver_id = ? WHERE slug LIKE 'fixture-%'")
            ->execute([$weaverId]);
        $status = $this->database()->prepare('UPDATE products SET listing_status = ? WHERE slug = ?');
        $status->execute(['pending_review', 'fixture-1']);

        self::assertSame(['lakapati-buslo', 'fixture-2'], array_column($this->products->byWeaver($weaverId), 'slug'));
        $status->execute(['deactivated', 'fixture-2']);
        self::assertSame(['lakapati-buslo'], array_column($this->products->byWeaver($weaverId), 'slug'));
    }

    public function testInspectionConfigRemainsAvailableWhenSoldOutButNotInactive(): void
    {
        $config = $this->products->get3dConfig('mayari-pitaka');
        self::assertIsArray($config);
        self::assertSame('/assets/models/mayari-pitaka.glb', $config['model']);
        $this->database()->prepare('UPDATE products SET stock = 0 WHERE slug = ?')->execute(['mayari-pitaka']);
        self::assertSame($config, $this->products->get3dConfig('mayari-pitaka'));
        $this->database()
            ->prepare("UPDATE products SET listing_status = 'archived' WHERE slug = ?")
            ->execute(['mayari-pitaka']);
        self::assertNull($this->products->get3dConfig('mayari-pitaka'));
        self::assertNull($this->products->get3dConfig('missing-bag'));
    }

    public function testDetailGalleryUsesPrimaryThenSortOrderWithoutMixingProducts(): void
    {
        $product = $this->products->getBySlug('lakapati-buslo');
        $insert = $this->database()->prepare(
            'INSERT INTO product_images (product_id, path, sort_order, is_primary) VALUES (?, ?, ?, ?)'
        );
        $insert->execute([$product['id'], '/side.svg', 2, 0]);
        $insert->execute([$product['id'], '/back.svg', 1, 0]);

        self::assertSame(
            [
                ['path' => $product['image_path']],
                ['path' => '/back.svg'],
                ['path' => '/side.svg'],
            ],
            $this->products->getBySlug('lakapati-buslo')['images']
        );
    }

    /** @param array<string, string> $fibers slug => fiber */
    private function setFiber(array $fibers): void
    {
        $update = $this->database()->prepare('UPDATE products SET fiber = ? WHERE slug = ?');
        foreach ($fibers as $slug => $fiber) {
            $update->execute([$fiber, $slug]);
        }
    }

    /** Extra active Tote rows priced ₱2,010…, so listings span more than one page. */
    private function addFixtureBags(int $count, string $materials = ''): void
    {
        $insert = $this->database()->prepare(
            'INSERT INTO products (sku, slug, name, weaver_id, category_id, category, materials, price_centavos, stock)'
            . " VALUES (?, ?, ?, (SELECT MIN(id) FROM weavers), (SELECT id FROM categories WHERE name = 'Tote'),"
            . " 'Tote', ?, ?, 5)"
        );
        for ($n = 1; $n <= $count; $n++) {
            $insert->execute(["FIX-$n", "fixture-$n", "Fixture $n", $materials, 200000 + $n * 1000]);
        }
    }
}
