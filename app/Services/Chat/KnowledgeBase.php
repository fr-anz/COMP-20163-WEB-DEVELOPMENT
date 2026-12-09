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
     * The storefront page at `$path` (a bag, weaver or journal article), so
     * the chatbot can tell what "this bag" means. A bag gets more detail than
     * its catalog entry: who wove it, materials, size and its story. Null for
     * any other page, and for entries that are not public.
     */
    public function page(string $path): ?Document
    {
        if (preg_match('#^/product/([^/]+)/?$#', $path, $match) === 1) {
            $product = $this->products->getBySlug(rawurldecode($match[1]));

            return $product === null ? null : $this->productDocument($product, true);
        }
        if (preg_match('#^/(weavers|journal)/([^/]+)/?$#', $path, $match) === 1) {
            $url = '/' . $match[1] . '/' . rawurlencode(rawurldecode($match[2]));
            foreach ($match[1] === 'weavers' ? $this->weaverProfiles() : $this->articles() as $document) {
                if ($document->url === $url) {
                    return $document;
                }
            }
        }

        return null;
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
                $documents[] = $this->productDocument($product, false);
            }
            if ($page >= (int) $listing['pages']) {
                break;
            }
        }

        return $documents;
    }

    /**
     * A bag's entry. `$detailed` adds what only the product page loads (the
     * weaver, materials, size and story); `$product` then comes from getBySlug().
     *
     * @param array<string, mixed> $product
     */
    private function productDocument(array $product, bool $detailed): Document
    {
        $place = implode(', ', array_filter([(string) $product['community'], (string) $product['region']]));
        $lines = [
            'Bag: ' . $product['name'],
            'Style: ' . $product['category_label'],
            'Fiber: ' . $product['fiber_label'],
            'Made in: ' . $place,
            'Technique: ' . $product['technique'],
            'Price: PHP ' . number_format(((int) $product['price_centavos']) / 100, 2),
            'Availability: ' . ((int) $product['stock'] > 0 ? 'In stock' : 'Sold out'),
        ];
        if ($detailed) {
            $weaver = $product['weaver'] ?? null;
            $lines = [
                ...$lines,
                'Woven by: ' . (is_array($weaver) ? $weaver['display_name'] : ''),
                'Materials: ' . ($product['materials'] ?? ''),
                'Size: ' . $this->size($product['dimensions'] ?? null),
            ];
        }
        $lines = array_filter($lines, static fn (string $line): bool => !str_ends_with(rtrim($line), ':'));
        $lines[] = $this->excerpt((string) $product['description']);
        if ($detailed && trim((string) ($product['story'] ?? '')) !== '') {
            $lines[] = 'Story: ' . $this->excerpt((string) $product['story']);
        }

        return new Document(
            'product-' . $product['slug'],
            'product',
            (string) $product['name'],
            implode("\n", $lines),
            '/product/' . rawurlencode((string) $product['slug']),
        );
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

    /** "30 × 22 × 10 cm (width × height × depth)", or '' when unknown. */
    private function size(mixed $dimensions): string
    {
        if (!is_array($dimensions)) {
            return '';
        }
        $sides = [];
        foreach (['width', 'height', 'depth'] as $side) {
            if ((float) ($dimensions[$side] ?? 0) > 0) {
                $sides[$side] = (float) $dimensions[$side];
            }
        }

        return $sides === [] ? '' : implode(' × ', $sides) . ' cm (' . implode(' × ', array_keys($sides)) . ')';
    }

    private function excerpt(string $text): string
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', $text));

        return mb_strlen($text) > self::EXCERPT_CHARS ? rtrim(mb_substr($text, 0, self::EXCERPT_CHARS)) . '…' : $text;
    }
}
