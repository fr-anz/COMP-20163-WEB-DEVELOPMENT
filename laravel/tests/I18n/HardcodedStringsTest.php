<?php

declare(strict_types=1);

namespace Tests\I18n;

use PHPUnit\Framework\TestCase;

/**
 * N9: customer-facing React code takes every word from lang/*.php through
 * t()/tn(). This heuristic flags JSX text and text attributes written as
 * literals. Admin and weaver screens are English-only and excluded.
 */
final class HardcodedStringsTest extends TestCase
{
    private const ALLOWED = ['hab', 'ı', '·', '—', '×', '₱', '/', ',', ':', '(', ')', '|', '…'];

    /** @return list<string> */
    public static function customerFiles(): array
    {
        $root = habi_repo_root() . '/resources/js';
        $files = [];
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root)) as $file) {
            $path = $file->getPathname();
            if (!$file->isFile() || $file->getExtension() !== 'tsx' || basename($path) === 'Icon.tsx') {
                continue;
            }
            if (preg_match('#/(Pages/(Admin|Weaver)|layouts/(Admin|Weaver|Staff)|components/(admin|weaver))#', $path) === 1) {
                continue;
            }
            $files[] = $path;
        }
        sort($files);

        return $files;
    }

    public function testCustomerComponentsHaveNoHardCodedText(): void
    {
        $root = habi_repo_root();
        $found = [];
        foreach (self::customerFiles() as $file) {
            foreach (self::leftovers((string) file_get_contents($file)) as $text) {
                $found[] = substr($file, strlen($root) + 1) . ': ' . $text;
            }
        }

        self::assertSame([], $found, "Hard-coded customer text (move it to lang/*.php):\n" . implode("\n", $found));
    }

    public function testTheHeuristicCatchesKnownShapes(): void
    {
        self::assertSame(
            ['Your bag', 'Close menu', 'Search'],
            self::leftovers(
                "// Comment Text\n<h1>Your bag</h1>\n<button aria-label=\"Close menu\" />\n"
                . "<input placeholder=\"Search\" />\n<p>{t('cart.title')}</p>\n<span className=\"flex gap-2\">—</span>"
            )
        );
    }

    /** @return list<string> */
    private static function leftovers(string $source): array
    {
        $source = (string) preg_replace('#/\*.*?\*/#s', '', $source);
        $source = (string) preg_replace('#^\s*//.*$#m', '', $source);
        $found = [];

        // Text between JSX tags, outside {expressions}.
        preg_match_all('/>([^<>{}]*[A-Za-z][^<>{}]*)</', $source, $texts);
        foreach ($texts[1] as $text) {
            $text = trim($text);
            if ($text !== '' && !in_array($text, self::ALLOWED, true) && preg_match('/[A-Za-z]{2,}/', $text) === 1
                && preg_match('/[=;()\'"`]|=>|&&/', $text) !== 1) {
                $found[] = $text;
            }
        }

        // Literal text attributes.
        preg_match_all('/\s(?:aria-label|title|placeholder|alt|label)="([^"]+)"/', $source, $attributes);
        foreach ($attributes[1] as $text) {
            if (preg_match('/[A-Za-z]{2,}/', $text) === 1) {
                $found[] = $text;
            }
        }

        return $found;
    }
}
