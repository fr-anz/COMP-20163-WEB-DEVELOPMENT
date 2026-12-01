<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\CartService;
use App\Support\Meta;
use App\Support\Translator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Session cart (R7–R11). Every mutation goes through CartService, which
 * clamps to live stock, and answers with a redirect back plus a toast; the
 * page then re-renders from the authoritative cart shared to every page.
 */
final class CartController
{
    private const REGIONS = ['metro_manila', 'luzon', 'visayas', 'mindanao'];

    public function __construct(private readonly CartService $cart)
    {
    }

    public function show(Request $request): Response
    {
        $region = $request->query('region');

        return Inertia::render('Cart', [
            'meta' => Meta::page(Translator::translate('shell.your_bag'), Translator::translate('cart.description'), noindex: true),
            'message' => $this->cart->consumeMessage(),
            'region' => is_string($region) && in_array($region, self::REGIONS, true) ? $region : '',
        ]);
    }

    public function add(Request $request): RedirectResponse
    {
        return $this->mutate($request, 'add');
    }

    public function update(Request $request): RedirectResponse
    {
        return $this->mutate($request, 'update');
    }

    public function remove(Request $request): RedirectResponse
    {
        return $this->mutate($request, 'remove');
    }

    private function mutate(Request $request, string $action): RedirectResponse
    {
        $productId = CartService::parseId($request->input('product_id'));
        if ($productId === null) {
            return self::toast(Translator::translate('cart.error.unknown_product'), true);
        }

        $quantity = null;
        if ($action !== 'remove') {
            $quantity = CartService::parseQuantity($request->input('quantity'));
            if ($quantity === null) {
                return self::toast(Translator::translate('cart.error.quantity_invalid'), true);
            }
        }

        $result = match ($action) {
            'add' => $this->cart->add($productId, (int) $quantity),
            'update' => $this->cart->update($productId, (int) $quantity),
            default => $this->cart->remove($productId),
        };

        if (!$result['ok']) {
            return self::toast((string) ($result['error'] ?? Translator::translate('cart.error.generic')), true);
        }

        return self::toast((string) $result['message'], false);
    }

    /** Back to the page the shopper was on, with a one-time toast. */
    private static function toast(string $text, bool $error): RedirectResponse
    {
        return back(303, [], '/cart')->with('toast', ['id' => bin2hex(random_bytes(6)), 'text' => $text, 'error' => $error]);
    }
}
