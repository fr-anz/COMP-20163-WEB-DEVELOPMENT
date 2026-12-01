<?php

namespace App\Providers;

use App\Services\AdminProductService;
use App\Services\ImageUploadService;
use App\Services\PaymentProofService;
use App\Support\LaravelSessionStore;
use App\Support\SessionStore;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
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

        $this->app->bind(\Psr\Http\Message\StreamFactoryInterface::class, \Nyholm\Psr7\Factory\Psr17Factory::class);
        $this->app->bind(SessionStore::class, fn ($app) => new LaravelSessionStore($app['session.store']));

        // Files outside public/: administrator uploads and payment proofs live
        // in the data directory (a mounted volume in production).
        $this->app->bind(ImageUploadService::class, fn () => new ImageUploadService(config('habi.data_dir') . '/uploads'));
        $this->app->bind(PaymentProofService::class, fn () => new PaymentProofService(config('habi.data_dir') . '/proofs'));
        $this->app->bind(AdminProductService::class, fn ($app) => new AdminProductService($app[PDO::class], public_path()));
    }

    public function boot(): void
    {
        // Behind Caddy the app sees plain HTTP from the proxy. In production
        // the canonical and Open Graph URLs use APP_URL (https://…) instead.
        $root = (string) config('app.url');
        if ($this->app->isProduction() && $root !== '' && $root !== 'http://localhost') {
            URL::forceRootUrl($root);
            URL::forceScheme((string) parse_url($root, PHP_URL_SCHEME));
        }
    }
}
