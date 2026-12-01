<?php

namespace App\Http\Middleware;

use App\Services\CartService;
use App\Support\Translator;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Props every page receives: the active language and its strings, the
     * cart count for the header bag, and one-shot flash messages.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $translator = Translator::current();

        return [
            ...parent::share($request),
            'appName' => config('app.name'),
            'locale' => $translator->locale(),
            'translations' => $translator->catalog(),
            // The authoritative bag (lines, count, subtotal, stock notices) for
            // the header badge and the cart drawer; null on staff screens.
            'cart' => fn () => $this->isStaff($request) ? null : app(CartService::class)->cart(),
            // One-time confirmation or error after a cart change.
            'toast' => fn () => $request->session()->get('toast'),
        ];
    }

    private function isStaff(Request $request): bool
    {
        return $request->is('admin', 'admin/*', 'weaver', 'weaver/*');
    }
}
