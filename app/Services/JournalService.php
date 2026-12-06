<?php

declare(strict_types=1);

namespace App\Services;

use App\Support\CatalogCache;
use App\Support\Locale;
use PDO;

/**
 * Public, read-only Heritage Journal (R31): published articles only, newest
 * first. Body and sources are plain text, rendered by components/Content.tsx.
 * In Filipino, title, excerpt and body use the *_fil columns, each falling
 * back to English when empty (R33); sources are not translated.
 */
final class JournalService
{
    private const COLUMNS = 'slug, title, excerpt, body, sources, cover_path, published_at,
        COALESCE(NULLIF(title_fil, \'\'), title) AS title_fil,
        COALESCE(NULLIF(excerpt_fil, \'\'), excerpt) AS excerpt_fil,
        COALESCE(NULLIF(body_fil, \'\'), body) AS body_fil';

    private readonly string $locale;

    public function __construct(
        private readonly PDO $pdo,
        ?string $locale = null,
    ) {
        $this->locale = Locale::normalize($locale ?? Locale::current());
    }

    /** Cached through CatalogCache; @see loadPublished() */
    public function published(): array
    {
        return CatalogCache::remember("journal.published.{$this->locale}", fn () => $this->loadPublished());
    }

    /** Cached through CatalogCache; @see loadFindPublished() */
    public function findPublished(string $slug): ?array
    {
        return CatalogCache::remember("journal.slug.{$this->locale}." . md5($slug), fn () => $this->loadFindPublished($slug));
    }

    /**
     * Published articles, newest first.
     *
     * @return list<array<string, mixed>>
     */
    private function loadPublished(): array
    {
        $statement = $this->pdo->prepare(
            'SELECT ' . self::COLUMNS . " FROM journal_articles
             WHERE status = 'published'
             ORDER BY published_at DESC, id DESC"
        );
        $statement->execute();

        return array_map($this->hydrate(...), $statement->fetchAll(PDO::FETCH_ASSOC));
    }

    /**
     * One published article by slug, or null (drafts are not public).
     *
     * @return array<string, mixed>|null
     */
    private function loadFindPublished(string $slug): ?array
    {
        $statement = $this->pdo->prepare(
            'SELECT ' . self::COLUMNS . " FROM journal_articles
             WHERE slug = :slug AND status = 'published'
             LIMIT 1"
        );
        $statement->execute(['slug' => $slug]);
        $row = $statement->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $this->hydrate($row);
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return array{slug: string, title: string, excerpt: string, body: string, sources: string,
     *     cover_path: ?string, published_on: ?string}
     */
    private function hydrate(array $row): array
    {
        $publishedAt = $row['published_at'] === null ? '' : (string) $row['published_at'];
        $suffix = $this->locale === 'fil' ? '_fil' : '';

        return [
            'slug' => (string) $row['slug'],
            'title' => (string) $row['title' . $suffix],
            'excerpt' => (string) $row['excerpt' . $suffix],
            'body' => (string) $row['body' . $suffix],
            'sources' => (string) $row['sources'],
            'cover_path' => (string) $row['cover_path'] === '' ? null : (string) $row['cover_path'],
            'published_on' => preg_match('/^\d{4}-\d{2}-\d{2}/', $publishedAt) === 1
                ? substr($publishedAt, 0, 10)
                : null,
        ];
    }
}
