<?php

declare(strict_types=1);

namespace Tests\Conventions;

use Tests\TestCase;

/**
 * Design-system rules that used to live only in docs/DSD.md.
 */
final class StylesTest extends TestCase
{
    /**
     * The semantic color roles. New screens reuse these; adding one is a
     * design decision, so it has to be made here on purpose.
     */
    private const COLOR_TOKENS = [
        '--color-action-foreground', '--color-action-primary', '--color-action-primary-hover',
        '--color-bg-inset', '--color-bg-page', '--color-bg-raised', '--color-bg-surface',
        '--color-blue-700', '--color-border-default', '--color-border-strong', '--color-brown-900',
        '--color-cream-50', '--color-decorative-blue', '--color-decorative-green',
        '--color-decorative-rust', '--color-decorative-yellow', '--color-fiber-200',
        '--color-focus-ring', '--color-green-700', '--color-status-error', '--color-status-error-bg',
        '--color-status-info', '--color-status-info-bg', '--color-status-success',
        '--color-status-success-bg', '--color-status-warning', '--color-status-warning-bg',
        '--color-text-inverse', '--color-text-primary', '--color-text-secondary', '--color-white',
        '--color-yellow-400',
    ];

    public function testColorTokenSetIsFixed(): void
    {
        preg_match_all('/(?:^|[;{\s])(--color-[a-z0-9-]+)\s*:/m', self::css(), $matches);
        $defined = array_values(array_unique($matches[1]));
        sort($defined);

        self::assertSame(
            self::COLOR_TOKENS,
            $defined,
            'Reuse the existing --color-* roles; add a new one only as a deliberate design-system change.'
        );
    }

    public function testNoGlobalSmoothScrolling(): void
    {
        // Inertia resets scroll on navigation; smooth scrolling makes it glide.
        self::assertDoesNotMatchRegularExpression('/scroll-behavior\s*:\s*smooth/', self::css());
    }

    public function testFrontEndKeepsNothingInBrowserStorage(): void
    {
        // Card details and order data must never be kept in the browser (N4).
        $found = [];
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path('resources/js')));
        foreach ($files as $file) {
            if ($file->isFile() && preg_match('/\.(tsx?|js)$/', $file->getFilename()) === 1
                && preg_match('/\b(localStorage|sessionStorage|indexedDB)\b/', (string) file_get_contents($file->getPathname())) === 1) {
                $found[] = $file->getPathname();
            }
        }

        self::assertSame([], $found);
    }

    private static function css(): string
    {
        return implode("\n", array_map(
            fn (string $file) => (string) file_get_contents($file),
            glob(base_path('resources/css/*.css')) ?: []
        ));
    }
}
