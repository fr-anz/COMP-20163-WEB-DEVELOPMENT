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
            new Document('care', 'guide', 'How do I take care of a handwoven bag?', 'Keep your bag in a cool, dry place away from moisture.'),
            new Document('fibers', 'guide', 'What materials are used in the bags?', 'Buri, pandan and tikog reed grass.'),
            new Document('lakapati', 'product', 'Lakapati Buslo', 'Bag: Lakapati Buslo. Style: Tote. Fiber: buri. Price: PHP 1,850.00', '/product/lakapati-buslo'),
            new Document('fil', 'guide', 'Anong mga materyales ang gamit sa paghabi?', 'Buri, pandan, at tikog.'),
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

        self::assertSame('lakapati', $ranked[0]['document']->id);
    }

    public function testWordEndingsAndSynonymsMatchTheGuidesWording(): void
    {
        $documents = [
            new Document('care', 'guide', 'Caring for your bag, including when it gets wet', 'Keep the bag in a cool, dry place.'),
            new Document('language', 'guide', 'Switching language', 'Use the EN | FIL toggle to read the website in English or Filipino.'),
            new Document('paying', 'guide', 'Paying for an order', 'Checkout offers cash on delivery, GCash e-wallet or bank transfer, and card.'),
            new Document('gift', 'guide', 'Choosing a bag as a gift', 'Kung panregalo, isipin kung ano ang laging dala ng pagbibigyan.'),
            new Document('bag', 'product', 'Lakapati Buslo', 'A buri bag for the market.'),
            new Document('finding', 'guide', 'Finding bags on the website', 'The categories are totes, satchels, slings and clutches.'),
        ];
        $retriever = new Retriever();

        self::assertSame('care', $retriever->rank('How do I take care of a handwoven bag?', $documents, 1)[0]['document']->id);
        self::assertSame('language', $retriever->rank('Can I view this site in Tagalog?', $documents, 1)[0]['document']->id);
        self::assertSame('paying', $retriever->rank('Do you take GCash?', $documents, 1)[0]['document']->id);
        self::assertSame('gift', $retriever->rank('Anong bag ang bagay pang-regalo?', $documents, 1)[0]['document']->id);
        self::assertSame('finding', $retriever->rank('What types of bags do you sell?', $documents, 1)[0]['document']->id);
        self::assertSame(Retriever::tokens('category'), Retriever::tokens('categories'));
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
