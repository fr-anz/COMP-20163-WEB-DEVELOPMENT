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
            'cartCount' => fn () => $this->isStaff($request) ? 0 : (int) (app(CartService::class)->cart()['count'] ?? 0),
            'flash' => [
                'message' => fn () => $request->session()->get('message'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }

    private function isStaff(Request $request): bool
    {
        return $request->is('admin', 'admin/*', 'weaver', 'weaver/*');
    }
}
