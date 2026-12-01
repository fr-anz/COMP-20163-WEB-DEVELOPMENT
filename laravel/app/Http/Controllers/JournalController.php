<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\JournalService;
use App\Support\LocalDate;
use App\Support\Meta;
use App\Support\Translator;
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
            'meta' => Meta::page(Translator::translate('journal.heading'), Translator::translate('journal.description')),
            'articles' => array_map(self::withDate(...), $this->journal->published()),
        ]);
    }

    public function show(string $slug): Response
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
        ]);
    }

    /** Adds the publication date as shown in the active language. */
    private static function withDate(array $article): array
    {
        $article['published_label'] = LocalDate::format($article['published_on'] ?? null, 'date.long');

        return $article;
    }
}
