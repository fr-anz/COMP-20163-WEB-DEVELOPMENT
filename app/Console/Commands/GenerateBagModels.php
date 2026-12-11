<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\BagModelService;
use Illuminate\Console\Command;
use PDO;
use RuntimeException;

/**
 * Builds generated 3D models from products' three_config with headless
 * Blender (docs/BLENDER-3D-HANDOFF.md §10).
 *
 *   php artisan bags:model woven-market-tote   # one or more slugs
 *   php artisan bags:model --missing           # every 3D product without a model
 *   php artisan bags:model --all               # rebuild every generated model
 *   php artisan bags:model x --out=/tmp/x.glb  # write elsewhere, e.g. to review
 *
 * Products with a hand-made GLB in public/assets/models are skipped: the
 * storefront always prefers that file.
 */
final class GenerateBagModels extends Command
{
    protected $signature = 'bags:model
        {slugs?* : Product slugs to build}
        {--missing : Every product with a 3D view and no model yet}
        {--all : Every product with a 3D view and no hand-made model}
        {--photo= : Local reference image (one slug only)}
        {--out= : Write the GLB to this path instead (one slug only)}';

    protected $description = 'Generate 3D bag models from product three_config with Blender';

    public function handle(PDO $pdo, BagModelService $models): int
    {
        if (!$models->available()) {
            $this->error('Blender was not found. Set HABI_BLENDER to the Blender executable (Blender 4.5 LTS).');

            return self::FAILURE;
        }
        $slugs = array_values(array_unique(array_map('strval', (array) $this->argument('slugs'))));
        $all = (bool) $this->option('all');
        $missing = (bool) $this->option('missing');
        if (($slugs === []) === !($all || $missing) || ($all && $missing)) {
            $this->error('Name product slugs, or pass --missing or --all.');

            return self::INVALID;
        }
        $out = $this->option('out') ?: null;
        if (is_string($out) && $out !== '' && count($slugs) !== 1) {
            $this->error('--out needs exactly one slug.');

            return self::INVALID;
        }

        $override = $this->option('photo');
        if ($override !== null && count($slugs) !== 1) {
            $this->error('--photo needs exactly one slug.');

            return self::INVALID;
        }

        $rows = array_column($pdo->query(
            BagModelService::PRODUCT_SELECT . " WHERE p.three_config IS NOT NULL AND TRIM(p.three_config) <> '' ORDER BY p.id"
        )->fetchAll(PDO::FETCH_ASSOC), null, 'slug');
        foreach ($slugs as $slug) {
            if (!isset($rows[$slug])) {
                $this->error("No product with a 3D view has the slug {$slug}.");

                return self::FAILURE;
            }
        }

        $failed = 0;
        $built = 0;
        foreach ($slugs === [] ? array_keys($rows) : $slugs as $slug) {
            $slug = (string) $slug;
            if (preg_match(BagModelService::SLUG, $slug) !== 1) {
                continue;
            }
            if (is_file(public_path("assets/models/{$slug}.glb")) && !is_string($out)) {
                if ($slugs !== []) {
                    $this->line("{$slug}: has a hand-made model in public/assets/models, skipped.");
                }
                continue;
            }
            if ($missing && is_file($models->path($slug))) {
                continue;
            }
            $config = json_decode((string) $rows[$slug]['three_config'], true);
            if (!is_array($config)) {
                $this->warn("{$slug}: three_config is not valid JSON, skipped.");
                continue;
            }
            try {
                $photo = is_string($override) ? $override : $models->photo($rows[$slug]['image_path']);
                $result = $models->generate($slug, $config, is_string($out) && $out !== '' ? $out : null, $photo);
                $built++;
                $this->info(sprintf(
                    '%s: %s triangles, %.2f MB → %s',
                    $slug,
                    number_format($result['triangles']),
                    $result['bytes'] / 1_000_000,
                    $result['path'],
                ));
            } catch (RuntimeException $failure) {
                $failed++;
                $this->error($failure->getMessage());
            }
        }

        if ($built === 0 && $failed === 0) {
            $this->line('Nothing to build: every product with a 3D view already has a model.');
        }

        return $failed === 0 ? self::SUCCESS : self::FAILURE;
    }
}
