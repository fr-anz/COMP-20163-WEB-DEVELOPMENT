<?php

declare(strict_types=1);

namespace Tests\Services\Chat;

use App\Services\Chat\Document;
use App\Services\Chat\KnowledgeBase;
use App\Services\JournalService;
use App\Services\ProductService;
use App\Services\WeaverDirectoryService;
use Tests\TestSupport\IsolatedDatabaseTestCase;

/**
 * The chatbot's grounding (R45): the knowledge-base guide plus public catalog text,
 * read with the storefront's own visibility rules and nothing private.
 */
final class KnowledgeBaseTest extends IsolatedDatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateAndSeed();
    }

    private function knowledge(?string $guide = null, string $locale = 'en'): KnowledgeBase
    {
        $pdo = $this->database();

        return new KnowledgeBase(
            new ProductService($pdo, $locale),
            new WeaverDirectoryService($pdo, $locale),
            new JournalService($pdo, $locale),
            $guide ?? dirname(__DIR__, 3) . '/resources/chatbot/guide.md',
        );
    }

    /** @param list<Document> $documents */
    private static function ids(array $documents, string $kind): array
    {
        return array_values(array_map(
            static fn (Document $d): string => $d->id,
            array_filter($documents, static fn (Document $d): bool => $d->kind === $kind),
        ));
    }

    public function testSplitsTheGuideIntoOneDocumentPerSection(): void
    {
        $guide = $this->knowledge()->guide();

        self::assertCount(41, $guide);
        self::assertSame('About Habi and its purpose', $guide[0]->title);
        self::assertSame('guide-about-habi-and-its-purpose', $guide[0]->id);
        self::assertStringContainsString('a direct bridge between weavers and buyers', $guide[0]->text);
        self::assertStringContainsString('direktang tulay ng mga manghahabi', $guide[0]->text, 'The Filipino paragraph stays with its section.');
        self::assertStringNotContainsString('# Habi Knowledge Base', implode("\n", array_map(static fn (Document $d): string => $d->text, $guide)));
        self::assertNull($guide[0]->url);
    }

    public function testAMissingGuideLeavesTheCatalogAsGrounding(): void
    {
        $documents = $this->knowledge('/nonexistent/guide.md')->documents();

        self::assertSame([], self::ids($documents, 'guide'));
        self::assertNotSame([], self::ids($documents, 'product'));
    }

    public function testIncludesOnlyPublicCatalogEntriesWithTheirPages(): void
    {
        $pdo = $this->database();
        $pdo->exec("UPDATE products SET listing_status = 'pending_review' WHERE slug = 'mayari-pitaka'");
        $pdo->exec("UPDATE journal_articles SET status = 'draft' WHERE id = (SELECT MIN(id) FROM journal_articles)");
        $draft = (string) $pdo->query("SELECT slug FROM journal_articles WHERE status = 'draft'")->fetchColumn();

        $documents = $this->knowledge()->documents();
        $products = self::ids($documents, 'product');

        self::assertContains('product-lakapati-buslo', $products);
        self::assertNotContains('product-mayari-pitaka', $products, 'Pending listings are not public.');
        self::assertNotContains('article-' . $draft, self::ids($documents, 'article'), 'Drafts are not public.');
        self::assertNotSame([], self::ids($documents, 'weaver'));

        $sinag = array_values(array_filter($documents, static fn (Document $d): bool => $d->id === 'product-lakapati-buslo'))[0];
        self::assertSame('/product/lakapati-buslo', $sinag->url);
        self::assertMatchesRegularExpression('/Price: PHP [\d,]+\.\d{2}/', $sinag->text);
    }

    public function testNeverReadsOrderOrCustomerData(): void
    {
        $pdo = $this->database();
        $pdo->exec("INSERT INTO orders (order_number, status, payment_method, payment_status, customer_name, customer_email)
            VALUES ('HB-SECRET-1', 'pending', 'cod', 'unpaid', 'Secret Buyer', 'secret.buyer@example.test')");

        $all = implode("\n", array_map(static fn (Document $d): string => $d->title . $d->text, $this->knowledge()->documents()));

        self::assertStringNotContainsString('secret.buyer@example.test', $all);
        self::assertStringNotContainsString('HB-SECRET-1', $all);
    }

    public function testDescribesThePageTheVisitorIsOn(): void
    {
        $knowledge = $this->knowledge();
        $bag = $knowledge->page('/product/habagat-tampipi');

        self::assertNotNull($bag);
        self::assertSame('/product/habagat-tampipi', $bag->url);
        self::assertStringContainsString('Woven by: Aling Rosa Reyes', $bag->text);
        self::assertStringContainsString('Size: 30 × 22 × 10 cm', $bag->text);
        self::assertStringContainsString('Story: ', $bag->text);

        $weaver = (string) $this->database()->query('SELECT slug FROM weavers WHERE is_active = 1 ORDER BY id LIMIT 1')->fetchColumn();
        self::assertSame('weaver-' . $weaver, $knowledge->page('/weavers/' . $weaver)?->id);
        $article = (string) $this->database()->query("SELECT slug FROM journal_articles WHERE status = 'published' ORDER BY id LIMIT 1")->fetchColumn();
        self::assertSame('article-' . $article, $knowledge->page('/journal/' . $article)?->id);
    }

    public function testOtherAndHiddenPagesHaveNoPageContext(): void
    {
        $this->database()->exec("UPDATE products SET listing_status = 'pending_review' WHERE slug = 'mayari-pitaka'");
        $knowledge = $this->knowledge();

        self::assertNull($knowledge->page('/product/mayari-pitaka'), 'Pending listings are not public.');
        self::assertNull($knowledge->page('/product/no-such-bag'));
        self::assertNull($knowledge->page('/cart'));
        self::assertNull($knowledge->page('/weavers/no-such-weaver'));
        self::assertNull($knowledge->page('/admin/products'));
    }
}
