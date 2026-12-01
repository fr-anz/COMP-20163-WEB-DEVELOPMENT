<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\ProductService;
use App\Services\WeaverDirectoryService;
use App\Support\Meta;
use App\Support\Translator;
use Inertia\Inertia;
use Inertia\Response;

/** Public weaver directory and profiles (R30). */
final class WeaversController
{
    public function __construct(
        private readonly WeaverDirectoryService $weavers,
        private readonly ProductService $products,
    ) {
    }

    public function index(): Response
    {
        return Inertia::render('Weavers', [
            'meta' => Meta::page(Translator::translate('weavers.heading'), Translator::translate('weavers.description')),
            'weavers' => $this->weavers->listActive(),
            'fiberArt' => array_flip(StorefrontController::MATERIAL_FIBERS),
        ]);
    }

    public function show(string $slug): Response
    {
        $weaver = $this->weavers->findActiveBySlug($slug);
        abort_if($weaver === null, 404);

        $title = $weaver['display_name'] . ($weaver['community'] !== '' ? ', ' . $weaver['community'] : '');

        return Inertia::render('Weaver', [
            'meta' => Meta::page(
                $title,
                trim((string) $weaver['story']) !== '' ? Meta::lead((string) $weaver['story']) : null,
                ogType: 'profile',
            ),
            'weaver' => $weaver,
            'products' => $this->products->byWeaver($weaver['id']),
            'fiberArt' => array_flip(StorefrontController::MATERIAL_FIBERS),
        ]);
    }
}
