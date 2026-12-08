<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Support\Catalog;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Page;
use PDO;
use Tests\TestSupport\HttpTestCase;

/**
 * Storefront pages (R1–R6, R26, R29–R31): the right Inertia page with the
 * right data, the server SEO tags, and 404s for hidden content.
 */
final class StorefrontPagesTest extends HttpTestCase
{
    private function pdo(): PDO
    {
        $pdo = DB::connection()->getPdo();
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        return $pdo;
    }

    public function testNotFoundPageKeepsTheStorefrontHeaderAndWovenFooter(): void
    {
        $this->get('/no-such-page')->assertNotFound()
            ->assertSee('v3-header', false)
            ->assertSee('<img class="v3-footer__weave" src="/assets/img/v3/footer-weave-band.webp"', false)
            ->assertSee('v3-error-page', false);
    }

    public function testHomeShowsFeaturedBagsMaterialsJournalAndTotal(): void
    {
        $this->get('/')->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Home')
            ->has('featuredProducts', 4)
            ->where('total', 4)
            // The journal cards are deferred: absent from the first response, then loaded.
            ->missing('articles')
            ->loadDeferredProps(fn (Page $reload) => $reload
                ->has('articles', 2)
                ->missing('articles.0.body')
                ->missing('articles.0.sources'))
            ->has('materialsSeen.strip.slug')
            ->where('meta.title', fn (string $title) => str_starts_with($title, 'Habi - ')));
    }

    public function testWeaverListAndProfileShowOnlyActivePublicWeavers(): void
    {
        $pdo = $this->pdo();
        $placeholder = Catalog::placeholderWeaverId($pdo);
        $weaver = $pdo->query(
            "SELECT w.slug, w.display_name, p.name AS bag FROM weavers w
             JOIN products p ON p.weaver_id = w.id WHERE w.is_active = 1 ORDER BY w.id LIMIT 1"
        )->fetch();
        $pdo->prepare('UPDATE weavers SET story = ? WHERE slug = ?')
            ->execute(["First <b>part</b>.\n\nSecond part.", $weaver['slug']]);

        $list = $this->get('/weavers');
        $list->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Weavers')
            ->where('meta.title', 'Meet the weavers - Habi')
            ->where('weavers', fn ($weavers) => collect($weavers)->pluck('slug')->contains($weaver['slug'])
                && !collect($weavers)->pluck('slug')->contains(Catalog::PLACEHOLDER_WEAVER_SLUG)));
        self::assertStringContainsString('<title inertia>Meet the weavers - Habi</title>', $list->getContent());
        self::assertStringNotContainsString('<meta name="robots"', $list->getContent());

        $profile = $this->get('/weavers/' . $weaver['slug']);
        $profile->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Weaver')
            ->where('weaver.story', "First <b>part</b>.\n\nSecond part.")
            ->where('products', fn ($products) => collect($products)->pluck('name')->contains($weaver['bag'])));
        $html = $profile->getContent();
        self::assertStringContainsString('<meta property="og:type" content="profile">', $html);
        self::assertStringContainsString('<meta name="description" content="First &lt;b&gt;part&lt;/b&gt;.">', $html);

        $pdo->prepare('UPDATE weavers SET is_active = 1 WHERE id = ?')->execute([$placeholder]);
        $this->get('/weavers/' . Catalog::PLACEHOLDER_WEAVER_SLUG)->assertNotFound();
        $this->get('/weavers/missing')->assertNotFound();
        $pdo->prepare('UPDATE weavers SET is_active = 0 WHERE slug = ?')->execute([$weaver['slug']]);
        $this->get('/weavers/' . $weaver['slug'])->assertNotFound();
    }

    public function testJournalListsPublishedArticlesAndRendersBodyAndSources(): void
    {
        $pdo = $this->pdo();
        $pdo->exec('DELETE FROM journal_articles');
        $insert = $pdo->prepare(
            'INSERT INTO journal_articles (slug, title, excerpt, body, sources, status, published_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([
            'on-buri', 'On buri', 'Palm strips.', "Para one.\n\nPara two.",
            "Org. Title. Pub, 2020. https://example.org/a\nOther. Book. Press, 2019.",
            'published', '2026-02-03 10:00:00',
        ]);
        $insert->execute(['hidden', 'Hidden draft', '', 'Body', '', 'draft', null]);

        $this->get('/journal')->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Journal')
            ->has('articles', 1)
            ->where('articles.0.slug', 'on-buri')
            ->where('articles.0.published_on', '2026-02-03')
            ->where('articles.0.published_label', '3 February 2026')
            ->missing('articles.0.body')
            ->missing('articles.0.sources'));

        $article = $this->get('/journal/on-buri');
        $article->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Article')
            ->where('article.body', "Para one.\n\nPara two.")
            ->where('article.sources', "Org. Title. Pub, 2020. https://example.org/a\nOther. Book. Press, 2019.")
            ->missing('featuredProduct')
            ->loadDeferredProps(fn (Page $reload) => $reload->has('featuredProduct')));
        $html = $article->getContent();
        self::assertStringContainsString('<title inertia>On buri - Habi</title>', $html);
        self::assertStringContainsString('<meta name="description" content="Palm strips.">', $html);
        self::assertStringContainsString('<meta property="og:type" content="article">', $html);

        $this->get('/journal/hidden')->assertNotFound();
    }

    public function testFilipinoDatesAndStrings(): void
    {
        $this->withUnencryptedCookie('habi_lang', 'fil')->get('/journal')->assertOk()
            ->assertInertia(fn (Page $page) => $page
                ->where('locale', 'fil')
                ->where('translations', fn ($strings) => $strings['nav.collection'] === 'Koleksiyon'));
    }

    public function testTranslationsAreSentOncePerLanguage(): void
    {
        // The first (HTML) visit carries the strings and the key the client remembers them by.
        $page = $this->get('/journal')->assertOk()->viewData('page');
        $key = array_key_first($page['onceProps']);
        self::assertStringStartsWith('translations.en.', $key);
        self::assertSame('Collection', $page['props']['translations']['nav.collection']);

        // Later visits from a client holding that key skip the strings...
        $headers = ['X-Inertia' => 'true', 'X-Inertia-Version' => $page['version'], 'X-Inertia-Except-Once-Props' => $key];
        $next = $this->get('/products', $headers)->assertOk();
        self::assertArrayNotHasKey('translations', $next->json('props'));

        // ...until the language changes: the Filipino set has its own key, so it is sent.
        $fil = $this->withUnencryptedCookie('habi_lang', 'fil')->get('/products', $headers)->assertOk();
        self::assertSame('Koleksiyon', $fil->json('props')['translations']['nav.collection']);
    }

    public function testProductPageShowsStoryShippingAndThreeDOnlyWithAConfig(): void
    {
        $pdo = $this->pdo();
        $weaver = $pdo->query(
            "SELECT w.slug, w.display_name FROM weavers w JOIN products p ON p.weaver_id = w.id
             WHERE p.slug = 'tala-kalupi'"
        )->fetch();
        $pdo->prepare(
            "UPDATE products SET fiber = 'abaca', community = 'Virac', region = 'Bicol Region',
                 technique = 'Loom weaving', story = ? WHERE slug = 'tala-kalupi'"
        )->execute(["Story one.\n\nStory two."]);

        $response = $this->get('/product/tala-kalupi');
        $response->assertOk()->assertInertia(fn (Page $page) => $page
            ->component('Product')
            ->where('product.weaver.slug', $weaver['slug'])
            ->where('product.community', 'Virac')
            ->where('product.region', 'Bicol Region')
            ->where('product.fiber', 'abaca')
            ->where('product.technique', 'Loom weaving')
            ->where('product.has_3d', true)
            ->where('freeShippingAbove', 500000)
            ->where('shippingRates', fn ($rates) => collect($rates)->pluck('fee_centavos')->all() === [12000, 18000, 22000, 25000]
                && collect($rates)->pluck('label')->all() === ['Metro Manila', 'Luzon', 'Visayas', 'Mindanao']));
        self::assertStringContainsString('<meta property="og:type" content="product">', $response->getContent());

        $this->getJson('/api/product/tala-kalupi/3d')->assertOk()->assertHeader('Cache-Control', 'no-store, private');

        $placeholder = Catalog::placeholderWeaverId($pdo);
        $pdo->prepare('UPDATE products SET weaver_id = ?, three_config = NULL WHERE slug = ?')
            ->execute([$placeholder, 'tala-kalupi']);
        $this->get('/product/tala-kalupi')->assertOk()->assertInertia(fn (Page $page) => $page
            ->where('product.weaver', null)
            ->where('product.has_3d', false));
        $this->getJson('/api/product/tala-kalupi/3d')->assertNotFound();
        $this->get('/product/missing')->assertNotFound();
    }

    public function testStockEndpoint(): void
    {
        $this->getJson('/api/product/lakapati-buslo/stock')->assertOk()
            ->assertJson(['slug' => 'lakapati-buslo', 'stock' => 12, 'low_stock_threshold' => 3]);
        $this->getJson('/api/product/missing/stock')->assertNotFound()->assertJson(['error' => 'Product not found']);
    }

    public function testCatalogFiltersByMaterialAndRegionWithPages(): void
    {
        $pdo = $this->pdo();
        $pdo->exec("UPDATE products SET fiber = 'buri', region = 'Bicol Region' WHERE slug = 'lakapati-buslo'");
        $insert = $pdo->prepare(
            "INSERT INTO products (sku, slug, name, weaver_id, category_id, category, fiber, region,
                 price_centavos, stock)
             VALUES (?, ?, ?, (SELECT MIN(id) FROM weavers), (SELECT id FROM categories WHERE name = 'Tote'),
                 'Tote', 'buri', 'Bicol Region', 100000, 3)"
        );
        for ($n = 1; $n <= 8; $n++) {
            $insert->execute(["F-$n", "fixture-$n", "Fixture $n"]);
        }

        $this->get('/products?fiber=buri&region=Bicol+Region&hide_sold_out=1')->assertOk()
            ->assertInertia(fn (Page $page) => $page
                ->component('Products')
                ->where('total', 9)
                ->where('pages', 2)
                ->where('filters.fiber', 'buri')
                ->where('filters.region', 'Bicol Region')
                ->where('filters.hide_sold_out', true)
                ->where('fibers', ['buri', 'pandan', 'tikog', 'abaca']));
    }
}
