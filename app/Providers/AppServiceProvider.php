<?php

namespace App\Providers;

use App\Services\AdminProductService;
use App\Services\BagModelService;
use App\Services\Chat\ChatModel;
use App\Services\Chat\GeminiChatModel;
use App\Services\Chat\GroqChatModel;
use App\Services\Chat\KnowledgeBase;
use App\Services\ImageUploadService;
use App\Services\JournalService;
use App\Services\OrderMailer;
use App\Services\OrderService;
use App\Services\PaymentProofService;
use App\Services\ProductService;
use App\Services\WeaverDirectoryService;
use App\Support\CatalogCache;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Session\Session;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Lottery;
use Illuminate\Support\ServiceProvider;
use PDO;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // The business services query SQLite through PDO. They share Laravel's
        // connection and read rows as associative arrays.
        $this->app->bind(PDO::class, function (): PDO {
            $pdo = DB::connection()->getPdo();
            $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

            return $pdo;
        });

        // Services that keep state in the visitor's session (cart, checkout) receive Laravel's session store.
        $this->app->bind(Session::class, fn ($app) => $app['session.store']);

        // Files outside public/: administrator uploads and payment proofs live
        // in the data directory (a mounted volume in production).
        $this->app->bind(ImageUploadService::class, fn () => new ImageUploadService(config('habi.data_dir') . '/uploads'));
        $this->app->bind(PaymentProofService::class, fn () => new PaymentProofService(config('habi.data_dir') . '/proofs'));
        $this->app->bind(AdminProductService::class, fn ($app) => new AdminProductService($app[PDO::class], public_path()));
        $this->app->bind(BagModelService::class, fn () => new BagModelService(
            config('habi.data_dir') . '/models',
            (string) config('habi.bag_models.blender'),
            base_path('tools/bag-models/generate.py'),
            (int) config('habi.bag_models.timeout'),
        ));
        $this->app->bind(OrderService::class, fn ($app) => new OrderService($app[PDO::class], $app[PaymentProofService::class], $app[OrderMailer::class]));

        // Shop chatbot (R45): grounding from the guide and catalog, replies from Groq or Gemini.
        $this->app->bind(KnowledgeBase::class, fn ($app) => new KnowledgeBase(
            $app->make(ProductService::class),
            $app->make(WeaverDirectoryService::class),
            $app->make(JournalService::class),
            (string) config('habi.chat.guide'),
        ));
        $this->app->bind(ChatModel::class, function ($app): ChatModel {
            $model = config('habi.chat.provider') === 'gemini' ? GeminiChatModel::class : GroqChatModel::class;

            return new $model(
                $app->make(HttpFactory::class),
                (string) config(config('habi.chat.provider') === 'gemini' ? 'services.gemini.key' : 'services.groq.key'),
                (string) config('habi.chat.model'),
                (int) config('habi.chat.max_tokens'),
                (float) config('habi.chat.timeout'),
                (string) config('habi.chat.thinking_level'),
            );
        });
    }

    public function boot(): void
    {
        // Clear expired cache rows now and then, after the response has gone out
        // (see CatalogCache::pruneExpired).
        $this->app->terminating(static function (): void {
            Lottery::odds(1, 50)->winner(static fn () => CatalogCache::pruneExpired())->choose();
        });

        // Numeric ids in every route ({id} in admin and weaver URLs).
        Route::pattern('id', '[0-9]+');

        // Chatbot questions: a per-visitor limit, plus a site-wide cap so chat
        // can never take every server worker at once. A visitor is their
        // session when the browser sent its cookie (so people sharing one
        // network are counted apart), otherwise their IP address.
        RateLimiter::for('chat', fn (Request $request): array => [
            Limit::perMinute((int) config('habi.chat.per_visitor_per_minute'))->by('chat:' . (
                $request->hasSession() && $request->cookies->has((string) config('session.cookie'))
                    ? 'session:' . $request->session()->getId()
                    : 'ip:' . $request->ip()
            )),
            Limit::perMinute((int) config('habi.chat.site_per_minute'))->by('chat:site'),
        ]);

        // Behind Caddy the app sees plain HTTP from the proxy. In production
        // the canonical and Open Graph URLs use APP_URL (https://…) instead.
        $root = (string) config('app.url');
        if ($this->app->isProduction() && $root !== '' && $root !== 'http://localhost') {
            URL::forceRootUrl($root);
            URL::forceScheme((string) parse_url($root, PHP_URL_SCHEME));
        }
    }
}
