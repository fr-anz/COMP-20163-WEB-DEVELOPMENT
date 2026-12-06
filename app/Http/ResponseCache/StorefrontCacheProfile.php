<?php

declare(strict_types=1);

namespace App\Http\ResponseCache;

use App\Support\CatalogCache;
use App\Support\Locale;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Spatie\ResponseCache\CacheProfiles\BaseCacheProfile;
use Symfony\Component\HttpFoundation\Response;

/**
 * Which storefront pages may be served from the full-page cache.
 *
 * Only a first, full HTML load of a public page (the CacheResponse
 * middleware is on those routes only, and Spatie already skips Inertia
 * requests) by a visitor whose session would not show in it: an empty bag,
 * no bag notice, toast or form errors. The page carries the shared bag, so
 * anything else is built fresh. The middleware sits inside the web group,
 * so each visitor still gets their own session and XSRF cookies; Spatie
 * strips Set-Cookie from what it stores.
 *
 * The key adds the language, the catalog version (bumped by SQLite on any
 * catalog write, stock included) and the build version, so an edit, an
 * order or a deploy makes older copies unreachable.
 */
final class StorefrontCacheProfile extends BaseCacheProfile
{
    /** Catalog filters; anything else (a search, junk) is not cached, so keys stay bounded. */
    private const QUERY = ['category', 'fiber', 'region', 'sort', 'page', 'hide_soldout'];

    /** Session values that would show in the page. */
    private const SESSION = ['cart', 'cart_notices', 'cart_message', 'toast', 'errors'];

    /**
     * Spatie consults shouldCacheRequest() only before storing; serving a cached copy
     * depends on enabled() alone. Both must apply the same rule, or a visitor with a
     * full bag would be served the shared empty-bag page.
     */
    public function enabled(Request $request): bool
    {
        return parent::enabled($request) && $this->shouldCacheRequest($request);
    }

    public function shouldCacheRequest(Request $request): bool
    {
        if (!$request->isMethod('GET') || $this->isRunningInConsole()) {
            return false;
        }
        // Any Inertia header (a visit, a partial or deferred reload, a prefetch) asks for a
        // response shaped by that header, never the shared full page.
        foreach (array_keys($request->headers->all()) as $header) {
            if (str_starts_with($header, 'x-inertia')) {
                return false;
            }
        }
        if (array_diff(array_keys($request->query()), self::QUERY) !== []) {
            return false;
        }
        $session = $request->hasSession() ? $request->session() : null;
        if ($session === null) {
            return false;
        }
        foreach (self::SESSION as $key) {
            if (!empty($session->get($key))) {
                return false;
            }
        }

        return $session->get('_flash.new', []) === [];
    }

    public function shouldCacheResponse(Response $response): bool
    {
        return $response->getStatusCode() === 200
            && str_starts_with((string) $response->headers->get('Content-Type'), 'text/html');
    }

    public function useCacheNameSuffix(Request $request): string
    {
        return implode('.', [Locale::current(), CatalogCache::version() ?? 'none', (string) Inertia::getVersion()]);
    }
}
