<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Builds a page's `meta` prop (R26). app.blade.php prints it as the title,
 * description, robots and Open Graph tags in the server HTML.
 */
final class Meta
{
    /**
     * @param string $title Page name; " — Habi" is appended unless $full is true.
     * @return array{title: string, description: string, noindex: bool, ogType: string, image?: string}
     */
    public static function page(
        string $title,
        ?string $description = null,
        bool $noindex = false,
        string $ogType = 'website',
        ?string $image = null,
        bool $full = false,
    ): array {
        $meta = [
            'title' => $full ? $title : $title . ' — ' . config('app.name'),
            'description' => $description ?? Translator::translate('meta.description'),
            'noindex' => $noindex,
            'ogType' => $ogType,
        ];
        if ($image !== null && $image !== '') {
            $meta['image'] = $image;
        }

        return $meta;
    }

    /** A description cut to the first paragraph and 155 characters, like the Slim templates. */
    public static function lead(string $text): string
    {
        $paragraphs = preg_split("/\n\s*\n/", str_replace("\r\n", "\n", trim($text))) ?: [''];
        $lead = trim($paragraphs[0]);

        return mb_strlen($lead) > 155 ? mb_substr($lead, 0, 154) . '…' : $lead;
    }
}
