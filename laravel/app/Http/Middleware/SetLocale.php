<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\Translator;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Chooses the page language (R33): the visitor's choice in the session, else
 * the habi_lang cookie, else English. Admin and weaver pages are always
 * English. Sets both Habi's Translator and Laravel's app locale.
 */
final class SetLocale
{
    public const COOKIE = 'habi_lang';
    public const SESSION_KEY = 'lang';

    public function handle(Request $request, Closure $next): Response
    {
        $locale = self::isStaffPath($request->path())
            ? Translator::DEFAULT_LOCALE
            : self::resolve($request->session()->get(self::SESSION_KEY), $request->cookie(self::COOKIE));

        Translator::setCurrent(Translator::current()->withLocale($locale));
        app()->setLocale($locale);

        return $next($request);
    }

    public static function resolve(mixed $sessionChoice, mixed $cookie): string
    {
        if (Translator::isSupported($sessionChoice)) {
            return $sessionChoice;
        }

        return Translator::normalize($cookie);
    }

    private static function isStaffPath(string $path): bool
    {
        return preg_match('#^(?:admin|weaver)(?:/|$)#', rawurldecode(ltrim($path, '/'))) === 1;
    }
}
