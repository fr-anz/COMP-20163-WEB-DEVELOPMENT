<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Services\BagModelService;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Support\Facades\Log;
use PDO;
use Throwable;

/**
 * Builds (or removes) the generated 3D model of one product after an admin
 * saves it. Dispatched after the response, so no queue worker is needed and
 * the admin never waits for Blender. Products with a hand-made GLB in
 * public/assets/models are left alone.
 */
final class GenerateBagModel
{
    use Dispatchable;

    public function __construct(public readonly int $productId)
    {
    }

    public function handle(PDO $pdo, BagModelService $models): void
    {
        $statement = $pdo->prepare(BagModelService::PRODUCT_SELECT . ' WHERE p.id = ?');
        $statement->execute([$this->productId]);
        $row = $statement->fetch(PDO::FETCH_ASSOC);
        if (!is_array($row) || preg_match(BagModelService::SLUG, (string) $row['slug']) !== 1) {
            return;
        }
        $slug = (string) $row['slug'];
        $config = is_string($row['three_config']) ? json_decode($row['three_config'], true) : null;
        if (!is_array($config) || $config === []) {
            $models->delete($slug);

            return;
        }
        if (is_file(public_path("assets/models/{$slug}.glb"))) {
            return;
        }
        try {
            $models->generate($slug, $config, photo: $models->photo($row['image_path']));
        } catch (Throwable $failure) {
            // The storefront keeps the procedural viewer; the admin's save already succeeded.
            Log::warning('Bag model generation failed', ['slug' => $slug, 'error' => $failure->getMessage()]);
        }
    }

    /** Builds the model after the response when Blender is available here. */
    public static function afterSave(int $productId): void
    {
        if (config('habi.bag_models.auto') && app(BagModelService::class)->available()) {
            self::dispatchAfterResponse($productId);
        }
    }
}
