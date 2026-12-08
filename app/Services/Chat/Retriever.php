<?php

declare(strict_types=1);

namespace App\Services\Chat;

/**
 * Keyword retrieval (BM25) over the knowledge base. Habi's grounding text is
 * under a hundred short documents in English and Filipino, so an in-memory index
 * built per request is fast and needs no embedding service or vector store.
 */
final class Retriever
{
    private const K1 = 1.2;

    private const B = 0.75;

    /** Common English and Filipino words that carry no topic. */
    private const STOPWORDS = [
        'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for', 'from', 'have', 'how', 'i',
        'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or', 'our', 'so', 'that', 'the', 'this', 'to', 'what', 'when',
        'where', 'which', 'who', 'why', 'with', 'you', 'your', 'ako', 'ang', 'ano', 'ba', 'dito', 'ito', 'ko',
        'mga', 'na', 'ng', 'nga', 'po', 'sa', 'si', 'yung',
    ];

    /** Words visitors use that the guide spells differently, mapped to the guide's word. */
    private const SYNONYMS = [
        'tagalog' => 'filipino', 'paymaya' => 'wallet', 'ewallet' => 'wallet',
        'panregalo' => 'regalo', 'pangregalo' => 'regalo', 'tindahan' => 'store',
        'type' => 'category', 'types' => 'category', 'kind' => 'category', 'kinds' => 'category', 'klase' => 'category',
    ];

    /**
     * The best-matching documents, highest score first. Documents that share
     * no term with the query are left out.
     *
     * @param list<Document> $documents
     *
     * @return list<array{document: Document, score: float}>
     */
    public function rank(string $query, array $documents, int $limit): array
    {
        $terms = array_unique(self::tokens($query));
        if ($terms === [] || $documents === [] || $limit < 1) {
            return [];
        }

        $tokenized = array_map(static fn (Document $d): array => self::tokens($d->title . ' ' . $d->text), $documents);
        $count = count($documents);
        $averageLength = max(1.0, array_sum(array_map('count', $tokenized)) / $count);

        $frequency = [];
        foreach ($tokenized as $tokens) {
            foreach (array_unique($tokens) as $token) {
                $frequency[$token] = ($frequency[$token] ?? 0) + 1;
            }
        }

        $ranked = [];
        foreach ($tokenized as $index => $tokens) {
            $counts = array_count_values($tokens);
            $length = count($tokens);
            $score = 0.0;
            foreach ($terms as $term) {
                $tf = $counts[$term] ?? 0;
                if ($tf === 0) {
                    continue;
                }
                $df = $frequency[$term];
                $idf = log(1 + ($count - $df + 0.5) / ($df + 0.5));
                $score += $idf * ($tf * (self::K1 + 1)) / ($tf + self::K1 * (1 - self::B + self::B * $length / $averageLength));
            }
            if ($score > 0) {
                $ranked[] = ['document' => $documents[$index], 'score' => $score];
            }
        }

        usort($ranked, static fn (array $a, array $b): int => $b['score'] <=> $a['score']);

        return array_slice($ranked, 0, $limit);
    }

    /**
     * Lower-cased words without stopwords, mapped through SYNONYMS, with
     * common English endings dropped so "totes" matches "tote" and "caring"
     * matches "care": a plural "ies" (to "y") or "s", then "ing" or "ed", then
     * a final "e".
     * Documents and questions go through the same steps, so a Filipino word
     * that loses an ending still matches itself.
     *
     * @return list<string>
     */
    public static function tokens(string $text): array
    {
        $words = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $tokens = [];
        foreach ($words as $word) {
            if (mb_strlen($word) < 2 || in_array($word, self::STOPWORDS, true)) {
                continue;
            }
            $word = self::SYNONYMS[$word] ?? $word;
            if (mb_strlen($word) > 4 && str_ends_with($word, 'ies')) {
                $word = mb_substr($word, 0, -3) . 'y';
            } elseif (mb_strlen($word) > 3 && str_ends_with($word, 's') && !str_ends_with($word, 'ss')) {
                $word = mb_substr($word, 0, -1);
            }
            if (mb_strlen($word) > 5 && str_ends_with($word, 'ing')) {
                $word = mb_substr($word, 0, -3);
            } elseif (mb_strlen($word) > 4 && str_ends_with($word, 'ed')) {
                $word = mb_substr($word, 0, -2);
            }
            if (mb_strlen($word) > 3 && str_ends_with($word, 'e')) {
                $word = mb_substr($word, 0, -1);
            }
            $tokens[] = $word;
        }

        return $tokens;
    }
}
