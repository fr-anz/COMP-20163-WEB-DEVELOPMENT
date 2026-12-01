<?php

namespace App\Providers;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use PDO;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // The services ported from the Slim app take a PDO handle. They share
        // Laravel's SQLite connection and expect rows as associative arrays.
        $this->app->bind(PDO::class, function (): PDO {
            $pdo = DB::connection()->getPdo();
            $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

            return $pdo;
        });
    }

    public function boot(): void
    {
        //
    }
}
