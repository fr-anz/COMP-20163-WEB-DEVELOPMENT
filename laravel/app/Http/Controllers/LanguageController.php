<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Middleware\SetLocale;
use App\Support\Translator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** EN | FIL switch (R33): remembers the choice and returns to the same page. */
final class LanguageController
{
    private const COOKIE_MINUTES = 525600;
    private const MAX_RETURN_LENGTH = 2048;

    public function __invoke(Request $request): RedirectResponse
    {
        $locale = Translator::normalize($request->input('lang'));
        $request->session()->put(SetLocale::SESSION_KEY, $locale);

        return redirect(self::safeReturnPath($request->input('return')), 303)
            ->withCookie(cookie(SetLocale::COOKIE, $locale, self::COOKIE_MINUTES, '/', null, null, true, false, 'lax'));
    }

    /** Only same-site paths are followed, so the switch cannot redirect elsewhere. */
    public static function safeReturnPath(mixed $value): string
    {
        if (
            !is_string($value)
            || $value === ''
            || strlen($value) > self::MAX_RETURN_LENGTH
            || $value[0] !== '/'
            || str_starts_with($value, '//')
            || str_contains($value, '\\')
            || preg_match('/[\x00-\x20\x7F]/', $value) === 1
        ) {
            return '/';
        }
        $parts = parse_url($value);
        if ($parts === false || isset($parts['scheme']) || isset($parts['host'])) {
            return '/';
        }
        $path = rawurldecode($parts['path'] ?? '/');
        if (rtrim($path, '/') === '/lang' || str_starts_with($path, '//') || str_contains($path, '\\')) {
            return '/';
        }

        return $value;
    }
}
