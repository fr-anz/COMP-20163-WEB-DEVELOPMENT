<?php

declare(strict_types=1);

namespace App\Support;

/**
 * The languages the storefront offers (R33). Strings live in lang/en.json and
 * lang/fil.json (flat `area.name` keys, `:name` placeholders, `key.one` /
 * `key.other` plural pairs); English is the default. Staff screens are
 * English only.
 */
final class Locale
{
    public const DEFAULT = 'en';

    public const SUPPORTED = ['en', 'fil'];

    public static function isSupported(mixed $locale): bool
    {
        return is_string($locale) && in_array($locale, self::SUPPORTED, true);
    }

    public static function normalize(mixed $locale): string
    {
        return self::isSupported($locale) ? $locale : self::DEFAULT;
    }

    /** The active language. */
    public static function current(): string
    {
        return self::normalize(app()->getLocale());
    }

    /**
     * Every string of the active language, English filling any gap: what the
     * React pages read through t().
     *
     * @return array<string, string>
     */
    public static function strings(): array
    {
        $loader = app('translator')->getLoader();
        $english = $loader->load(self::DEFAULT, '*', '*');
        $current = self::current();

        return $current === self::DEFAULT ? $english : array_merge($english, $loader->load($current, '*', '*'));
    }

    /** `key.one` or `key.other` by count, with :count filled in. */
    public static function plural(string $key, int $count, array $params = []): string
    {
        return __($key . ($count === 1 ? '.one' : '.other'), ['count' => $count] + $params);
    }
}
