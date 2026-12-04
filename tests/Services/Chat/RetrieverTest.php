<?php

declare(strict_types=1);

namespace Tests\Services\Chat;

use App\Services\Chat\Document;
use App\Services\Chat\Retriever;
use PHPUnit\Framework\TestCase;

final class RetrieverTest extends TestCase
{
    /** @return list<Document> */
    private static function documents(): array
    {
        return [
            new Document('care', 'faq', 'How do I take care of a handwoven bag?', 'Keep your bag in a cool, dry place away from moisture.'),
            new Document('fibers', 'faq', 'What materials are used in the bags?', 'Buri, pandan and tikog reed grass.'),
            new Document('sinag', 'product', 'Sinag Tote', 'Bag: Sinag Tote. Fiber: buri. Price: PHP 1,850.00', '/product/sinag-tote'),
            new Document('fil', 'faq', 'Anong mga materyales ang gamit sa paghabi?', 'Buri, pandan, at tikog.'),
        ];
    }

    public function testRanksTheMostRelevantDocumentFirst(): void
    {
        $ranked = (new Retriever())->rank('How should I care for my bag?', self::documents(), 3);

        self::assertSame('care', $ranked[0]['document']->id);
    }

    public function testPluralsMatchSingularsAndProductNames(): void
    {
        $ranked = (new Retriever())->rank('Do you sell totes?', self::documents(), 3);

        self::assertSame('sinag', $ranked[0]['document']->id);
    }

    public function testMatchesFilipinoQuestions(): void
    {
        $ranked = (new Retriever())->rank('Ano ang materyales ng bag?', self::documents(), 2);

        self::assertSame('fil', $ranked[0]['document']->id);
    }

    public function testLeavesOutUnrelatedDocumentsAndHonoursTheLimit(): void
    {
        $retriever = new Retriever();

        self::assertSame([], $retriever->rank('What is the weather today?', self::documents(), 3));
        self::assertSame([], $retriever->rank('the and of', self::documents(), 3), 'Stopwords alone match nothing.');
        self::assertCount(1, $retriever->rank('buri', self::documents(), 1));
    }
}
