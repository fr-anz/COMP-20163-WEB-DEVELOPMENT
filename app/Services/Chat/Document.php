<?php

declare(strict_types=1);

namespace App\Services\Chat;

/**
 * One piece of grounding text the chatbot may answer from: a row of the
 * curated question-and-answer sheet, or a public catalog entry (product,
 * weaver, journal article). `url` is the storefront page a reply can link to.
 */
final class Document
{
    public function __construct(
        public readonly string $id,
        public readonly string $kind,
        public readonly string $title,
        public readonly string $text,
        public readonly ?string $url = null,
    ) {
    }
}
