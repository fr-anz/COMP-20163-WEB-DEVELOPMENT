<?php

declare(strict_types=1);

namespace Tests\Http;

use Illuminate\Support\Facades\DB;
use Tests\TestSupport\HttpTestCase;

/**
 * Full-page cache for storefront HTML (StorefrontCacheProfile): shared only
 * where no visitor's own state can show, keyed so edits, orders, deploys and
 * the language never serve a wrong copy.
 */
final class ResponseCacheTest extends HttpTestCase
{
    private const PAGE = '/product/lakapati-buslo';

    protected function setUp(): void
    {
        parent::setUp();
        config(['responsecache.debug.enabled' => true]);
    }

    public function testAnonymousHtmlLoadsShareOneCopyButEachVisitorGetsTheirOwnCookies(): void
    {
        $first = $this->get(self::PAGE)->assertOk()->assertHeader('X-Cache-Status', 'MISS');
        $this->flushSession();
        $second = $this->get(self::PAGE)->assertOk()->assertHeader('X-Cache-Status', 'HIT');

        self::assertSame($first->getContent(), $second->getContent());
        $session = config('session.cookie');
        self::assertNotNull($second->getCookie($session, false));
        self::assertNotSame($first->getCookie($session, false)?->getValue(), $second->getCookie($session, false)?->getValue());
        self::assertNotNull($second->getCookie('XSRF-TOKEN', false));
    }

    public function testAVisitorWithABagNeverGetsTheSharedCopy(): void
    {
        $this->get(self::PAGE)->assertHeader('X-Cache-Status', 'MISS');
        $this->flushSession();
        $this->get(self::PAGE)->assertHeader('X-Cache-Status', 'HIT');

        // A cached copy exists, but this visitor's page shows their bag, so it is built
        // fresh (the lookup is gated, not only the store) and never stored.
        $productId = (int) DB::table('products')->where('slug', 'lakapati-buslo')->value('id');
        $this->withSession(['cart' => [$productId => 1]])->get(self::PAGE)
            ->assertHeaderMissing('X-Cache-Status')
            ->assertInertia(fn ($page) => $page->where('cart.count', 1));
        $this->withSession(['toast' => ['key' => 'added']])->get(self::PAGE)->assertHeaderMissing('X-Cache-Status');
    }

    public function testACatalogWriteOrAnotherLanguageMissesTheOldCopy(): void
    {
        $this->get(self::PAGE)->assertHeader('X-Cache-Status', 'MISS');
        $this->flushSession();
        $this->get(self::PAGE)->assertHeader('X-Cache-Status', 'HIT');

        $this->flushSession();
        $this->withUnencryptedCookie('habi_lang', 'fil')->get(self::PAGE)
            ->assertHeader('X-Cache-Status', 'MISS')
            ->assertSee('<html lang="fil">', false);

        DB::table('products')->where('slug', 'lakapati-buslo')->update(['name' => 'Lakapati Buslo II']);
        $this->flushSession();
        $this->get(self::PAGE)->assertHeader('X-Cache-Status', 'MISS')->assertSee('Lakapati Buslo II');
    }

    public function testInertiaVisitsSearchesAndPrivatePagesAreNotCached(): void
    {
        $version = $this->get('/')->viewData('page')['version'];
        $inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => $version];
        $this->get(self::PAGE, $inertia);
        $this->get(self::PAGE, $inertia)->assertHeaderMissing('X-Cache-Status');

        $this->get('/products?q=bag');
        $this->get('/products?q=bag')->assertHeaderMissing('X-Cache-Status');

        foreach (['/cart', '/track', '/checkout'] as $path) {
            $this->get($path);
            $this->get($path)->assertHeaderMissing('X-Cache-Status');
        }
    }
}
