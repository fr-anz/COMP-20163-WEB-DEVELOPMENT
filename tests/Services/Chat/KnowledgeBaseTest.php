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
 * The chatbot's grounding (R45): the curated sheet plus public catalog text,
 * read with the storefront's own visibility rules and nothing private.
 */
final class KnowledgeBaseTest extends IsolatedDatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateAndSeed();
    }

    private function knowledge(?string $faq = null, string $locale = 'en'): KnowledgeBase
    {
        $pdo = $this->database();

        return new KnowledgeBase(
            new ProductService($pdo, $locale),
            new WeaverDirectoryService($pdo, $locale),
            new JournalService($pdo, $locale),
            $faq ?? dirname(__DIR__, 3) . '/resources/chatbot/knowledge.csv',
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

    public function testLoadsEveryRowOfTheCuratedSheet(): void
    {
        $faq = $this->knowledge()->faq();

        self::assertCount(23, $faq);
        self::assertSame('Hello', $faq[0]->title);
        self::assertStringContainsString('A: Our bags are handcrafted from authentic native Philippine fibers', $faq[10]->text);
        self::assertNull($faq[0]->url);
    }

    public function testAMissingSheetLeavesTheCatalogAsGrounding(): void
    {
        $documents = $this->knowledge('/nonexistent/knowledge.csv')->documents();

        self::assertSame([], self::ids($documents, 'faq'));
        self::assertNotSame([], self::ids($documents, 'product'));
    }

    public function testIncludesOnlyPublicCatalogEntriesWithTheirPages(): void
    {
        $pdo = $this->database();
        $pdo->exec("UPDATE products SET listing_status = 'pending_review' WHERE slug = 'maya-clutch'");
        $pdo->exec("UPDATE journal_articles SET status = 'draft' WHERE id = (SELECT MIN(id) FROM journal_articles)");
        $draft = (string) $pdo->query("SELECT slug FROM journal_articles WHERE status = 'draft'")->fetchColumn();

        $documents = $this->knowledge()->documents();
        $products = self::ids($documents, 'product');

        self::assertContains('product-sinag-tote', $products);
        self::assertNotContains('product-maya-clutch', $products, 'Pending listings are not public.');
        self::assertNotContains('article-' . $draft, self::ids($documents, 'article'), 'Drafts are not public.');
        self::assertNotSame([], self::ids($documents, 'weaver'));

        $sinag = array_values(array_filter($documents, static fn (Document $d): bool => $d->id === 'product-sinag-tote'))[0];
        self::assertSame('/product/sinag-tote', $sinag->url);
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
}
