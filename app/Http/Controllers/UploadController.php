<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\ImageUploadService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** Serves administrator-uploaded images from the data directory. */
final class UploadController
{
    public function __invoke(ImageUploadService $uploads, string $name): BinaryFileResponse
    {
        $file = $uploads->locate($name);
        abort_if($file === null, 404);

        return response()->file($file['path'], ['Content-Type' => $file['mime']]);
    }
}
