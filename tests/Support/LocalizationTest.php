<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Support\Locale;
use RuntimeException;
use Tests\TestCase;

/**
 * Languages (R33, N9) on Laravel's localization: flat `area.name` keys in
 * lang/en.json and lang/fil.json, `:name` placeholders, `.one`/`.other`
 * plural pairs, English as default, and missing keys failing in tests.
 */
final class LocalizationTest extends TestCase
{
    public function testTranslatesWithNamedPlaceholders(): void
    {
        self::assertSame('Lakapati Buslo is sold out and cannot be added to your bag.', __('cart.error.sold_out', ['name' => 'Lakapati Buslo']));
        app()->setLocale('fil');
        self::assertStringContainsString('Lakapati Buslo', __('cart.error.sold_out', ['name' => 'Lakapati Buslo']));
        self::assertNotSame(__('cart.error.sold_out', ['name' => 'X'], 'en'), __('cart.error.sold_out', ['name' => 'X']));
    }

    public function testUnknownLocalesFallBackToEnglish(): void
    {
        self::assertSame('en', Locale::normalize('xx'));
        self::assertSame('en', Locale::normalize(['fil']));
        self::assertSame('fil', Locale::normalize('fil'));
    }

    public function testPluralChoosesOneOrOther(): void
    {
        self::assertSame('1 item', Locale::plural('shell.items', 1));
        self::assertSame('3 items', Locale::plural('shell.items', 3));
    }

    public function testFilipinoCountsLinkTheNumberToTheNoun(): void
    {
        app()->setLocale('fil');
        self::assertSame('1 bayong', Locale::plural('catalog.count', 1));
        self::assertSame('4 na bayong', Locale::plural('catalog.count', 4));
        self::assertSame('3 na item', Locale::plural('shell.items', 3));
        self::assertSame('Checkout bag, 2 na item', Locale::plural('shell.bag_count', 2));
        self::assertSame('Checkout bag, 2 na item', __('cart.bag_count_other', ['count' => 2]));
        self::assertStringStartsWith('5 na manlilikha,', Locale::plural('weavers.hands_lead', 5));
        self::assertStringContainsString('sa 6 na kategorya', __('catalog.description', ['count' => 6]));
    }

    public function testStringsForTheBrowserFollowTheActiveLanguage(): void
    {
        self::assertSame('Collection', Locale::strings()['nav.collection']);
        app()->setLocale('fil');
        self::assertSame('Koleksiyon', Locale::strings()['nav.collection']);
    }

    public function testMissingKeyFailsInTests(): void
    {
        $this->expectException(RuntimeException::class);
        __('no.such.key');
    }
}
