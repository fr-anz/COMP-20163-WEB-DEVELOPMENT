<?php

declare(strict_types=1);

namespace Tests\TestSupport;

use Illuminate\Session\ArraySessionHandler;
use Illuminate\Session\Store;

/** In-memory Laravel sessions for service tests. */
final class Sessions
{
    public static function fresh(): Store
    {
        $store = new Store('habi_test', new ArraySessionHandler(120));
        $store->start();

        return $store;
    }
}
