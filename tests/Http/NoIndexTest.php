<?php

declare(strict_types=1);

namespace Tests\Http;

use Tests\TestSupport\HttpTestCase;

/**
 * Session pages (bag, tracking) are not indexed; catalog pages are (R26).
 */
final class NoIndexTest extends HttpTestCase
{
    private const NOINDEX = '<meta name="robots" content="noindex">';

    public function testSessionPagesAreNotIndexed(): void
    {
        foreach (['/cart', '/track'] as $path) {
            $this->assertStringContainsString(self::NOINDEX, (string) $this->get($path)->getContent(), $path);
        }
    }

    public function testCatalogPagesAreIndexed(): void
    {
        foreach (['/', '/products', '/product/lakapati-buslo'] as $path) {
            $this->assertStringNotContainsString(self::NOINDEX, (string) $this->get($path)->getContent(), $path);
        }
    }
}
