<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\JournalService;
use App\Services\ProductService;
use App\Services\ShippingService;
use App\Support\Meta;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Home story, catalog and product pages (R1–R6, R29). */
final class StorefrontController
{
    /** Home-story material artwork id => fiber whose first bag it links to. */
    public const MATERIAL_FIBERS = [
        'fiber' => 'tikog',
        'strip' => 'buri',
        'yarn' => 'pandan',
        'loom' => 'abaca',
    ];

    /** The same fibers keyed by fiber, in catalog order. */
    public const MATERIAL_FIBERS_BY_FIBER = ['buri' => 'strip', 'pandan' => 'yarn', 'tikog' => 'fiber', 'abaca' => 'loom'];

    public function __construct(private readonly ProductService $products)
    {
    }

    public function home(JournalService $journal): Response
    {
        $listing = $this->products->list(['sort' => 'featured']);
        $materialsSeen = [];
        foreach (self::MATERIAL_FIBERS as $materialId => $fiber) {
            $first = $this->products->byFiber($fiber, 1)[0] ?? null;
            $materialsSeen[$materialId] = $first === null ? null : ['slug' => $first['slug'], 'name' => $first['name']];
        }

        return Inertia::render('Home', [
            'meta' => Meta::page(
                config('app.name') . ' - ' . __('home.title'),
                __('home.description'),
                full: true,
            ),
            'featuredProducts' => array_slice($listing['products'], 0, 4),
            'materialsSeen' => $materialsSeen,
            'total' => $listing['total'],
            // Deferred: the journal is far below the fold, so it loads after the first paint.
            'articles' => Inertia::defer(fn () => array_map(JournalController::card(...), array_slice($journal->published(), 0, 2))),
        ]);
    }

    public function products(Request $request): Response
    {
        $listing = $this->products->list([
            'q' => $request->query('q', ''),
            'category' => $request->query('category', ''),
            'fiber' => $request->query('fiber', ''),
            'region' => $request->query('region', ''),
            'sort' => $request->query('sort', ''),
            'page' => $request->query('page', 1),
            'hide_soldout' => $request->query('hide_sold_out', '') === '1',
        ]);
        $categories = $this->products->categories();

        return Inertia::render('Products', [
            'meta' => Meta::page(
                __('catalog.title'),
                __('catalog.description', ['count' => count($categories)]),
            ),
            'products' => $listing['products'],
            'total' => $listing['total'],
            'page' => $listing['page'],
            'pages' => $listing['pages'],
            'filters' => [
                'q' => $listing['q'],
                'category' => $listing['category'],
                'fiber' => $listing['fiber'],
                'region' => $listing['region'],
                'sort' => $listing['sort'],
                'hide_sold_out' => (bool) $listing['hide_soldout'],
            ],
            'categories' => array_map(
                fn (string $name) => ['value' => $name, 'label' => $this->products->categoryLabels()[$name] ?? $name],
                $categories
            ),
            'fibers' => array_keys($this->products->fibers()),
            'regions' => $this->products->regions(),
        ]);
    }

    public function product(string $slug): Response
    {
        $product = $this->products->getBySlug($slug);
        abort_if($product === null, 404);

        $shippingRates = [];
        foreach (ShippingService::regionLabels() as $region => $label) {
            $shippingRates[] = ['region' => $region, 'label' => $label, 'fee_centavos' => ShippingService::fee($region, 0)];
        }
        $primaryImage = $product['images'][0]['path'] ?? $product['image_path'];

        return Inertia::render('Product', [
            'meta' => Meta::page(
                (string) $product['name'],
                trim(strip_tags((string) $product['description'])),
                ogType: 'product',
                image: $primaryImage,
            ),
            'product' => $product,
            'primaryImage' => $primaryImage,
            'shippingRates' => $shippingRates,
            'freeShippingAbove' => ShippingService::FREE_THRESHOLD_CENTAVOS,
        ]);
    }

    /** Live stock for the product page and cart (JSON). */
    public function stock(string $slug): JsonResponse
    {
        $product = $this->products->getBySlug($slug);
        $body = $product === null
            ? ['error' => 'Product not found']
            : ['slug' => $product['slug'], 'stock' => $product['stock'], 'low_stock_threshold' => $product['low_stock_threshold']];

        return response()->json($body, $product === null ? 404 : 200, ['Cache-Control' => 'no-store'], JSON_UNESCAPED_SLASHES);
    }

    /** The procedural 3D bag configuration for the viewer (JSON, R3). */
    public function config3d(string $slug): JsonResponse
    {
        $config = $this->products->get3dConfig($slug);

        return response()->json(
            $config ?? ['error' => 'Product not found'],
            $config === null ? 404 : 200,
            ['Cache-Control' => 'no-store'],
            JSON_UNESCAPED_SLASHES
        );
    }
}
