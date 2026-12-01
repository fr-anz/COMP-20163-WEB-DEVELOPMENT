<?php

declare(strict_types=1);

namespace Tests\TestSupport;

use Illuminate\Http\UploadedFile;

/** Uploaded files for service tests, backed by real temporary files. */
final class Uploads
{
    public static function make(string $bytes, string $clientName, string $clientMime = 'image/png', int $error = UPLOAD_ERR_OK): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'habi-upload-');
        file_put_contents($path, $bytes);

        return new UploadedFile($path, $clientName, $clientMime, $error, true);
    }
}
