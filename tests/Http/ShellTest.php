<?php

declare(strict_types=1);

namespace Tests\Http;

use App\Http\Controllers\LanguageController;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestSupport\HttpTestCase;

/**
 * The storefront shell (R26, R33): server-rendered SEO tags, the EN | FIL
 * switch and its language resolution, and the standalone error pages.
 */
final class ShellTest extends HttpTestCase
{
    public function testHomeHtmlCarriesSeoTagsAndEnglishByDefault(): void
    {
        $response = $this->get('/');

        $response->assertOk();
        $html = $response->getContent();
        self::assertStringContainsString('<html lang="en">', $html);
        self::assertStringContainsString('<meta name="description" content="', $html);
        self::assertStringContainsString('<meta property="og:title" content="Habi - ', $html);
        self::assertStringContainsString('<link rel="canonical" href="' . url('/') . '">', $html);
        self::assertStringContainsString('/assets/img/og-habi.png', $html);
        self::assertStringNotContainsString('<meta name="robots"', $html);
    }

    public function testSwitchStoresTheChoiceInSessionAndCookieAndRedirectsBack(): void
    {
        $response = $this->post('/lang', ['lang' => 'fil', 'return' => '/products?fiber=buri']);

        $response->assertStatus(303)->assertRedirect('/products?fiber=buri');
        $response->assertSessionHas('lang', 'fil');
        $cookie = $response->getCookie('habi_lang', false);
        self::assertNotNull($cookie);
        self::assertSame('fil', $cookie->getValue());
        self::assertTrue($cookie->isHttpOnly());
        self::assertSame('lax', strtolower((string) $cookie->getSameSite()));

        $this->get('/')->assertSee('<html lang="fil">', false);
    }

    public function testUnknownLanguageFallsBackToEnglish(): void
    {
        $this->post('/lang', ['lang' => 'xx', 'return' => '/'])->assertSessionHas('lang', 'en');
    }

    public function testCookieSelectsFilipinoWhenTheSessionHasNoChoice(): void
    {
        $this->withUnencryptedCookie('habi_lang', 'fil')->get('/')->assertSee('<html lang="fil">', false);
    }

    public function testSessionWinsOverTheCookie(): void
    {
        $this->withSession(['lang' => 'en'])->withUnencryptedCookie('habi_lang', 'fil')
            ->get('/')->assertSee('<html lang="en">', false);
    }

    public function testInvalidCookieFallsBackToEnglish(): void
    {
        $this->withUnencryptedCookie('habi_lang', 'de')->get('/')->assertSee('<html lang="en">', false);
    }

    /** @return array<string, array{mixed}> */
    public static function unsafeReturns(): array
    {
        return [
            'absolute URL' => ['https://evil.example/'],
            'protocol-relative' => ['//evil.example/path'],
            'backslash host' => ['/\\evil.example'],
            'encoded backslash kept literal' => ['/\\\\evil.example'],
            'scheme without slashes' => ['javascript:alert(1)'],
            'relative path' => ['products'],
            'header injection' => ["/cart\r\nSet-Cookie: x=1"],
            'tab' => ["/\t/evil.example"],
            'array' => [['/cart']],
            'missing' => [null],
            'switch itself' => ['/lang'],
            'too long' => ['/' . str_repeat('a', 2100)],
        ];
    }

    #[DataProvider('unsafeReturns')]
    public function testUnsafeReturnPathsRedirectHome(mixed $return): void
    {
        self::assertSame('/', LanguageController::safeReturnPath($return));
    }

    public function testMissingPageRendersTheHabiErrorPage(): void
    {
        $response = $this->get('/no-such-page');

        $response->assertNotFound();
        $response->assertSee('Page not found');
        $response->assertSee('<meta name="robots" content="noindex">', false);
        $response->assertSee('/products', false);
    }

    public function testErrorPageFollowsTheChosenLanguage(): void
    {
        $this->withUnencryptedCookie('habi_lang', 'fil')->get('/no-such-page')
            ->assertNotFound()->assertSee('<html lang="fil">', false);
    }

    public function testWrongMethodIs405(): void
    {
        $this->put('/lang')->assertStatus(405)->assertSee('Method not allowed');
    }

    public function testServerErrorHidesDetails(): void
    {
        config(['app.debug' => false]);
        \Illuminate\Support\Facades\Route::get('/boom', fn () => throw new \RuntimeException('secret detail'));

        $response = $this->get('/boom');

        $response->assertStatus(500)->assertSee('Something went wrong')->assertDontSee('secret detail');
    }
}
