<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\JournalService;
use App\Services\ProductService;
use App\Support\LocalDate;
use App\Support\Meta;
use Inertia\Inertia;
use Inertia\Response;

/** Heritage Journal: published articles only (R31). */
final class JournalController
{
    public function __construct(private readonly JournalService $journal)
    {
    }

    public function index(): Response
    {
        return Inertia::render('Journal', [
            'meta' => Meta::page(__('journal.heading'), __('journal.description')),
            'articles' => array_map(self::card(...), $this->journal->published()),
        ]);
    }

    public function show(string $slug, ProductService $products): Response
    {
        $article = $this->journal->findPublished($slug);
        abort_if($article === null, 404);

        return Inertia::render('Article', [
            'meta' => Meta::page(
                (string) $article['title'],
                trim((string) $article['excerpt']) !== '' ? (string) $article['excerpt'] : Meta::lead((string) $article['body']),
                ogType: 'article',
            ),
            'article' => self::withDate($article),
            // Deferred: it sits below the story and needs a scan of the article text.
            'featuredProduct' => Inertia::defer(fn () => self::featuredProduct($article, $products)),
        ]);
    }

    /**
     * "Featured in this story": the first bag made of a fiber the article
     * names (title first, then body), or null when it names none.
     */
    private static function featuredProduct(array $article, ProductService $products): ?array
    {
        foreach ([(string) $article['title'], (string) $article['body']] as $text) {
            foreach (array_keys(StorefrontController::MATERIAL_FIBERS_BY_FIBER) as $fiber) {
                if (stripos($text, $fiber) !== false) {
                    $first = $products->byFiber($fiber, 1)[0] ?? null;
                    if ($first !== null) {
                        return $first;
                    }
                }
            }
        }

        return null;
    }

    /**
     * What an article card shows (journal index, home): no body or sources, which
     * are about 4 KB per article and only the article page needs.
     */
    public static function card(array $article): array
    {
        return self::withDate(array_intersect_key($article, array_flip(['slug', 'title', 'excerpt', 'cover_path', 'published_on'])));
    }

    /** Adds the publication date as shown in the active language. */
    public static function withDate(array $article): array
    {
        $article['published_label'] = LocalDate::format($article['published_on'] ?? null, 'date.long');

        return $article;
    }
}
