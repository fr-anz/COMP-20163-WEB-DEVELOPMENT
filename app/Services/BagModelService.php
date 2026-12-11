<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\Process;
use RuntimeException;

/**
 * Generated 3D models for bags without a hand-made GLB.
 *
 * tools/bag-models/generate.py runs in headless Blender and turns a
 * product's three_config into a GLB with the nodes the viewer needs (see
 * docs/BLENDER-3D-HANDOFF.md §10). Generated files live in the data
 * directory (models/{slug}.glb), not in public/, so they never shadow or
 * overwrite the hand-made catalog models in public/assets/models. They are
 * served by BagModelController.
 */
final class BagModelService
{
    public const SLUG = '/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/';

    public const PRODUCT_SELECT = 'SELECT p.slug, p.three_config,
        (SELECT pi.path FROM product_images pi WHERE pi.product_id = p.id
         ORDER BY pi.is_primary DESC, pi.sort_order, pi.id LIMIT 1) AS image_path FROM products p';

    private const RASTER = '/\.(jpe?g|png|webp)\z/i';

    public function __construct(
        private readonly string $directory,
        private readonly string $blender,
        private readonly string $script,
        private readonly int $timeout = 180,
    ) {
    }

    /** Resolve a stored storefront path within its owning directory. */
    public function photo(?string $path): ?string
    {
        if ($path === null || !preg_match(self::RASTER, $path) || str_starts_with($path, '//') || strpbrk($path, ":\\\0?#") !== false
            || in_array('..', explode('/', $path), true)) {
            return null;
        }
        $relative = ltrim($path, '/');
        if (str_starts_with($relative, 'uploads/')) {
            $file = app(ImageUploadService::class)->locate(substr($relative, strlen('uploads/')));
            $root = realpath(config('habi.data_dir') . '/uploads');
            $candidate = $file['path'] ?? null;
        } else {
            $root = realpath(public_path());
            $candidate = public_path($relative);
        }
        $file = $candidate === null ? false : realpath($candidate);

        return $root !== false && $file !== false && str_starts_with($file, $root . '/') ? self::localRaster($file) : null;
    }

    /** The CLI can also name a local file outside the storefront. */
    private static function localRaster(?string $path): ?string
    {
        if ($path === null || str_contains($path, "\0") || !preg_match(self::RASTER, $path)) {
            return null;
        }
        $file = realpath($path);
        if ($file === false || !preg_match(self::RASTER, $file) || !is_file($file) || !is_readable($file)) {
            return null;
        }
        $info = @getimagesize($file);

        return $info !== false && in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)
            && max($info[0], $info[1]) <= ImageUploadService::MAX_DIMENSION ? $file : null;
    }

    /** True when Blender can be run, so models can be generated here. */
    public function available(): bool
    {
        if ($this->blender === '') {
            return false;
        }
        if (str_contains($this->blender, '/')) {
            return is_file($this->blender) && is_executable($this->blender);
        }

        return Process::run(['which', $this->blender])->successful();
    }

    /** Path of the generated model for a slug (whether or not it exists). */
    public function path(string $slug): string
    {
        if (preg_match(self::SLUG, $slug) !== 1) {
            throw new RuntimeException('Invalid product slug.');
        }

        return $this->directory . '/' . $slug . '.glb';
    }

    /** Public URL of a generated model, or null when there is none. */
    public function url(string $slug): ?string
    {
        if (preg_match(self::SLUG, $slug) !== 1) {
            return null;
        }
        $path = $this->path($slug);
        if (!is_file($path)) {
            return null;
        }

        // The version changes whenever the model is rebuilt.
        return '/models/' . $slug . '.glb?v=' . filemtime($path);
    }

    /**
     * Builds the model for one product from its three_config.
     *
     * @param array<string, mixed> $config
     * @param string|null $target Defaults to path($slug)
     *
     * @return array{triangles: int, bytes: int, path: string}
     *
     * @throws RuntimeException When Blender fails or produces no file.
     */
    public function generate(string $slug, array $config, ?string $target = null, ?string $photo = null): array
    {
        $default = $this->path($slug);
        $target ??= $default;
        $directory = dirname($target);
        foreach (array_unique([$this->directory, $directory]) as $dir) {
            if (!is_dir($dir) && !@mkdir($dir, 0o775, true) && !is_dir($dir)) {
                throw new RuntimeException("Cannot create {$dir}.");
            }
        }
        if (realpath($directory) === realpath(public_path('assets/models'))) {
            throw new RuntimeException('Use an output directory outside the hand-made model collection.');
        }
        $config['photo'] = self::localRaster($photo);
        $lock = fopen($this->directory . '/.build.lock', 'c');
        if ($lock === false) {
            throw new RuntimeException('Cannot open the bag model build lock.');
        }
        $input = tempnam(sys_get_temp_dir(), 'habi-bag-');
        $partial = $directory . '/.' . $slug . '.' . bin2hex(random_bytes(4)) . '.glb';
        try {
            if (!flock($lock, LOCK_EX)) {
                throw new RuntimeException('Cannot acquire the bag model build lock.');
            }
            file_put_contents($input, json_encode($config, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
            $result = Process::timeout($this->timeout)->run([
                $this->blender, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1',
                '--python', $this->script, '--', $input, $partial,
            ]);
            $report = self::report($result->output());
            if (!$result->successful() || $report === null || !is_file($partial)) {
                $tail = implode("\n", array_slice(explode("\n", trim($result->errorOutput() . "\n" . $result->output())), -8));
                throw new RuntimeException("Blender could not build {$slug}.glb:\n{$tail}");
            }
            // Replace in one step so the viewer never downloads a half-written file.
            if (!rename($partial, $target)) {
                throw new RuntimeException("Cannot write {$target}.");
            }

            return ['triangles' => $report['triangles'], 'bytes' => (int) filesize($target), 'path' => $target];
        } finally {
            fclose($lock);
            @unlink($input);
            @unlink($partial);
        }
    }

    /** Removes a generated model, e.g. after its product's 3D view was turned off. */
    public function delete(string $slug): void
    {
        if (preg_match(self::SLUG, $slug) === 1) {
            @unlink($this->path($slug));
        }
    }

    /** @return array{triangles: int}|null The generator's JSON summary line. */
    private static function report(string $output): ?array
    {
        foreach (array_reverse(explode("\n", $output)) as $line) {
            $data = json_decode(trim($line), true);
            if (is_array($data) && ($data['ok'] ?? false) === true && is_int($data['triangles'] ?? null)) {
                return ['triangles' => $data['triangles']];
            }
        }

        return null;
    }
}
