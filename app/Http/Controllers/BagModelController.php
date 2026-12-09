<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\BagModelService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** Serves generated bag models from the data directory (BagModelService). */
final class BagModelController
{
    public function __invoke(BagModelService $models, string $slug): BinaryFileResponse
    {
        $path = $models->path($slug);
        abort_unless(is_file($path), 404);

        // ProductService links with ?v={mtime}, so a rebuilt model gets a new URL.
        return response()->file($path, [
            'Content-Type' => 'model/gltf-binary',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
