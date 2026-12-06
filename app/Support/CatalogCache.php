<?php

declare(strict_types=1);

namespace App\Support;

use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use PDOException;

/**
 * Cached storefront reads (products, categories, weavers, journal).
 *
 * Every key carries the catalog version from the `catalog_state` table,
 * which SQLite triggers bump on any write to those tables (see the
 * track_catalog_changes migration). A write therefore makes every older
 * key unreachable at once, whichever code path made it; callers add the
 * locale to keys whose result is translated. Abandoned entries expire
 * after TTL seconds.
 */
final class CatalogCache
{
    public const TTL = 600;

    /**
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public static function remember(string $key, Closure $callback): mixed
    {
        $version = self::version();
        if ($version === null) {
            return $callback();
        }

        return Cache::remember("catalog.{$version}.{$key}", self::TTL, $callback);
    }

    /**
     * Deletes expired rows from the database cache store. That store only drops an
     * expired row when its key is read again, and keys from an older catalog version
     * never are: without this, every catalog change (each order changes stock) would
     * leave a set of dead page copies in SQLite for good. Runs after a share of
     * responses (AppServiceProvider), never while a visitor waits.
     */
    public static function pruneExpired(): int
    {
        $stores = array_unique([(string) config('cache.default'), (string) config('responsecache.cache.store')]);
        $deleted = 0;
        foreach ($stores as $store) {
            if (config("cache.stores.{$store}.driver") !== 'database') {
                continue;
            }
            try {
                $deleted += DB::table((string) config("cache.stores.{$store}.table", 'cache'))
                    ->where('expiration', '<=', time())
                    ->delete();
            } catch (QueryException) {
                // No cache table yet (a fresh database before migrating): nothing to prune.
            }
        }

        return $deleted;
    }

    /** The current catalog version, or null (no caching) before the migration has run. */
    public static function version(): ?int
    {
        try {
            $version = DB::connection()->getPdo()->query('SELECT version FROM catalog_state WHERE id = 1')->fetchColumn();
        } catch (PDOException) {
            return null;
        }

        return $version === false ? null : (int) $version;
    }
}
