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

    public function __construct(
        private readonly string $directory,
        private readonly string $blender,
        private readonly string $script,
        private readonly int $timeout = 180,
    ) {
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
    public function generate(string $slug, array $config, ?string $target = null): array
    {
        $target ??= $this->path($slug);
        $directory = dirname($target);
        if (!is_dir($directory) && !mkdir($directory, 0o775, true) && !is_dir($directory)) {
            throw new RuntimeException("Cannot create {$directory}.");
        }
        $input = tempnam(sys_get_temp_dir(), 'habi-bag-');
        $partial = $directory . '/.' . $slug . '.' . bin2hex(random_bytes(4)) . '.glb';
        try {
            file_put_contents($input, json_encode($config, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
            $result = Process::timeout($this->timeout)->run([
                $this->blender, '-b', '--factory-startup', '--python-exit-code', '1',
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
