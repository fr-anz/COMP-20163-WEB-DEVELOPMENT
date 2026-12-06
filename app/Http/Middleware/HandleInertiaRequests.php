<?php

namespace App\Http\Middleware;

use App\Services\CartService;
use App\Services\ShippingService;
use App\Support\Locale;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;
use Inertia\OnceProp;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Props every page receives: the active language and its strings, the
     * bag for the header and drawer, and one-time notices. Staff screens
     * (admin, weaver) also get their notice, the signed-in email, the
     * shipping region names and noindex SEO defaults.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'appName' => config('app.name'),
            'locale' => Locale::current(),
            // About 24 KB, so the client keeps it after the first page and later visits (and
            // prefetches) skip it. The key carries the locale and a hash of the strings, so a
            // language switch or an edited string is fetched again; anything else is reused.
            'translations' => $this->translations(),
            // The authoritative bag (lines, count, subtotal, stock notices) for
            // the header badge and the cart drawer; null on staff screens.
            'cart' => fn () => $this->isStaff($request) ? null : app(CartService::class)->cart(),
            // Whether the shop chatbot is offered (R45); never on staff screens.
            'chatEnabled' => !$this->isStaff($request) && (bool) config('habi.chat.enabled'),
            // One-time confirmation or error after a cart change.
            'toast' => fn () => $request->session()->get('toast'),
            ...($this->isStaff($request) ? $this->staff($request) : []),
        ];
    }

    private function translations(): OnceProp
    {
        $strings = Locale::strings();

        return Inertia::once(fn () => $strings)->as('translations.' . Locale::current() . '.' . hash('xxh3', serialize($strings)));
    }

    /** @return array<string, mixed> */
    private function staff(Request $request): array
    {
        $weaver = $request->is('weaver', 'weaver/*');

        return [
            'meta' => [
                'title' => config('app.name') . ($weaver ? ' weaver' : ' admin'),
                'description' => 'Habi staff area.',
                'noindex' => true,
                'ogType' => 'website',
            ],
            'flash' => fn () => $request->session()->get('flash'),
            'regions' => ShippingService::REGIONS,
            $weaver ? 'staffEmail' : 'adminEmail' => (string) $request->session()->get($weaver ? 'weaver_email' : 'admin_email', ''),
        ];
    }

    private function isStaff(Request $request): bool
    {
        return $request->is('admin', 'admin/*', 'weaver', 'weaver/*');
    }
}
