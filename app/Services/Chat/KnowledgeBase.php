<?php

declare(strict_types=1);

namespace App\Services\Chat;

use App\Services\JournalService;
use App\Services\ProductService;
use App\Services\WeaverDirectoryService;

/**
 * Everything the chatbot may answer from, in the visitor's language:
 *
 * - the reviewed knowledge base (resources/chatbot/guide.md, a copy of
 *   docs/additions/habi_dataset_base_updated.md), one document per "## "
 *   section with its English and Filipino paragraphs, and
 * - the public catalog, read through the storefront services so the same
 *   visibility rules apply: active products of active weavers, active weaver
 *   profiles and published journal articles.
 *
 * Orders, customers, payments and staff data are never read.
 */
final class KnowledgeBase
{
    /** Catalog pages read at most (ProductService lists 8 products a page). */
    private const MAX_PRODUCT_PAGES = 25;

    /** Characters kept from long stories and article bodies. */
    private const EXCERPT_CHARS = 700;

    public function __construct(
        private readonly ProductService $products,
        private readonly WeaverDirectoryService $weavers,
        private readonly JournalService $journal,
        private readonly string $guidePath,
    ) {
    }

    /** @return list<Document> */
    public function documents(): array
    {
        return [...$this->guide(), ...$this->catalog(), ...$this->weaverProfiles(), ...$this->articles()];
    }

    /**
     * The guide's "## " sections; text before the first one (the title) is
     * dropped. A missing or unreadable file yields no sections rather than an
     * error, so the catalog alone still grounds the bot.
     *
     * @return list<Document>
     */
    public function guide(): array
    {
        $markdown = is_readable($this->guidePath) ? (string) file_get_contents($this->guidePath) : '';
        $documents = [];
        foreach (array_slice(preg_split('/^## /m', $markdown) ?: [], 1) as $section) {
            [$title, $body] = array_pad(explode("\n", $section, 2), 2, '');
            $title = trim($title);
            $body = trim($body);
            if ($title === '' || $body === '') {
                continue;
            }
            $slug = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower($title)), '-');
            $documents[] = new Document('guide-' . $slug, 'guide', $title, "{$title}\n{$body}");
        }

        return $documents;
    }

    /** @return list<Document> */
    private function catalog(): array
    {
        $documents = [];
        for ($page = 1; $page <= self::MAX_PRODUCT_PAGES; $page++) {
            $listing = $this->products->list(['page' => $page]);
            foreach ($listing['products'] as $product) {
                $price = 'PHP ' . number_format(((int) $product['price_centavos']) / 100, 2);
                $availability = (int) $product['stock'] > 0 ? 'In stock' : 'Sold out';
                $place = implode(', ', array_filter([(string) $product['community'], (string) $product['region']]));
                $documents[] = new Document(
                    'product-' . $product['slug'],
                    'product',
                    (string) $product['name'],
                    sprintf(
                        "Bag: %s\nStyle: %s\nFiber: %s\nMade in: %s\nTechnique: %s\nPrice: %s\nAvailability: %s\n%s",
                        $product['name'],
                        $product['category_label'],
                        $product['fiber_label'],
                        $place,
                        $product['technique'],
                        $price,
                        $availability,
                        $this->excerpt((string) $product['description']),
                    ),
                    '/product/' . rawurlencode((string) $product['slug']),
                );
            }
            if ($page >= (int) $listing['pages']) {
                break;
            }
        }

        return $documents;
    }

    /** @return list<Document> */
    private function weaverProfiles(): array
    {
        return array_map(fn (array $weaver): Document => new Document(
            'weaver-' . $weaver['slug'],
            'weaver',
            $weaver['display_name'],
            sprintf(
                "Weaver: %s\nCommunity: %s\nFibers: %s\nTechniques: %s\n%s",
                $weaver['display_name'],
                implode(', ', array_filter([$weaver['community'], $weaver['region']])),
                $weaver['fibers'],
                $weaver['techniques'],
                $this->excerpt($weaver['story']),
            ),
            '/weavers/' . rawurlencode($weaver['slug']),
        ), $this->weavers->listActive());
    }

    /** @return list<Document> */
    private function articles(): array
    {
        return array_map(fn (array $article): Document => new Document(
            'article-' . $article['slug'],
            'article',
            (string) $article['title'],
            sprintf(
                "Heritage Journal article: %s\n%s\n%s",
                $article['title'],
                $article['excerpt'],
                $this->excerpt((string) $article['body']),
            ),
            '/journal/' . rawurlencode((string) $article['slug']),
        ), $this->journal->published());
    }

    private function excerpt(string $text): string
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', $text));

        return mb_strlen($text) > self::EXCERPT_CHARS ? rtrim(mb_substr($text, 0, self::EXCERPT_CHARS)) . '…' : $text;
    }
}
