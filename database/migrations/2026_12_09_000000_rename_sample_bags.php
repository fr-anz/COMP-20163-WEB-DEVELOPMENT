<?php

use Database\Seeders\ProductCatalog;
use Database\Seeders\SampleContent;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The reviewed dataset (docs/additions/habi_dataset_base_updated.md) renames
 * the four sample bags and their weavers and gives the bags new sizes; the
 * clutch is now abaca and the sling pandan, so those two change weavers.
 *
 * Existing databases get the current seed content for rows that are still
 * sample data: a weaver with its seeded slug and display name, and a product
 * with its seeded slug and name that belongs to one of those weavers. Rows an
 * administrator renamed are left alone, and price, stock and listing status
 * never change. The Filipino story and description of a changed row are
 * cleared so they cannot describe the previous bag or weaver; English shows
 * until a translation is entered. Photos and 3D models follow the new slugs.
 */
return new class () extends Migration {
    /** Seeded weaver slug => [seeded display name, new slug]. */
    private const WEAVERS = [
        'nena-quezon' => ['Nena', 'elena-bolinao'],
        'rosa-basey' => ['Rosa', 'rosa-basey'],
        'lorna-catanduanes' => ['Lorna', 'lourdes-albay'],
        'carmen-luisiana' => ['Carmen', 'maricel-luisiana'],
    ];

    /** Seeded product slug => [seeded name, new slug]. */
    private const PRODUCTS = [
        'sinag-tote' => ['Sinag Tote', 'lakapati-buslo'],
        'lupa-satchel' => ['Lupa Satchel', 'habagat-tampipi'],
        'tala-sling' => ['Tala Sling', 'tala-kalupi'],
        'maya-clutch' => ['Maya Clutch', 'mayari-pitaka'],
    ];

    /** Fiber each product had before, for down(). */
    private const OLD_FIBERS = ['tala-sling' => 'abaca', 'maya-clutch' => 'pandan'];

    public function up(): void
    {
        $weavers = array_column(SampleContent::weavers(), null, 'slug');
        $products = array_column(ProductCatalog::products(), null, 'slug');

        DB::transaction(function () use ($weavers, $products): void {
            /** @var array<string, int> $ids new weaver slug => id */
            $ids = [];
            foreach (self::WEAVERS as $old => [$name, $new]) {
                $row = DB::table('weavers')->where('slug', $old)->where('display_name', $name)->first(['id', 'email']);
                if ($row === null || ($new !== $old && DB::table('weavers')->where('slug', $new)->exists())) {
                    continue;
                }
                $ids[$new] = (int) $row->id;
                $weaver = $weavers[$new];
                DB::table('weavers')->where('id', $row->id)->update([
                    'slug' => $new,
                    'email' => $row->email === "{$old}@weavers.invalid" ? $weaver['email'] : $row->email,
                    'display_name' => $weaver['display_name'],
                    'community' => $weaver['community'],
                    'region' => $weaver['region'],
                    'fibers' => $weaver['fibers'],
                    'techniques' => $weaver['techniques'],
                    'story' => $weaver['story'],
                    'story_fil' => null,
                    'updated_at' => DB::raw("datetime('now')"),
                ]);
            }

            foreach (self::PRODUCTS as $old => [$name, $new]) {
                $product = $products[$new];
                $weaverId = $ids[$product['weaver']] ?? null;
                $row = DB::table('products')->where('slug', $old)->where('name', $name)
                    ->whereIn('weaver_id', array_values($ids))->first(['id']);
                if ($row === null || $weaverId === null || DB::table('products')->where('slug', $new)->exists()) {
                    continue;
                }
                $weaver = $weavers[$product['weaver']];
                DB::table('products')->where('id', $row->id)->update([
                    'slug' => $new,
                    'name' => $product['name'],
                    'weaver_id' => $weaverId,
                    'fiber' => $product['fiber'],
                    'materials' => $product['materials'],
                    'technique' => $product['technique'],
                    'description' => $product['description'],
                    'description_fil' => null,
                    'story' => $product['story'],
                    'story_fil' => null,
                    'community' => $weaver['community'],
                    'region' => $weaver['region'],
                    'dimensions' => json_encode($product['dimensions'], JSON_UNESCAPED_SLASHES),
                    'three_config' => json_encode($product['three_config'], JSON_UNESCAPED_SLASHES),
                    'updated_at' => DB::raw("datetime('now')"),
                ]);
                $this->moveImages((int) $row->id, $old, $new);
            }
        });
    }

    /**
     * Restores the old slugs, names, weaver assignments, fibers and image
     * paths so links, assets and filters work again. Stories and sizes keep
     * the new text.
     */
    public function down(): void
    {
        $products = array_column(ProductCatalog::products(), null, 'slug');
        $weavers = array_column(SampleContent::weavers(), null, 'slug');

        DB::transaction(function () use ($products, $weavers): void {
            $owners = ['sinag-tote' => 'nena-quezon', 'lupa-satchel' => 'rosa-basey',
                'tala-sling' => 'lorna-catanduanes', 'maya-clutch' => 'carmen-luisiana'];
            $ids = [];
            foreach (self::WEAVERS as $old => [$name, $new]) {
                $row = DB::table('weavers')->where('slug', $new)
                    ->where('display_name', $weavers[$new]['display_name'])->first(['id', 'email']);
                if ($row === null) {
                    continue;
                }
                $ids[$old] = (int) $row->id;
                DB::table('weavers')->where('id', $row->id)->update([
                    'slug' => $old,
                    'display_name' => $name,
                    'email' => $row->email === $weavers[$new]['email'] ? "{$old}@weavers.invalid" : $row->email,
                ]);
            }
            foreach (self::PRODUCTS as $old => [$name, $new]) {
                $row = DB::table('products')->where('slug', $new)->where('name', $products[$new]['name'])->first(['id']);
                if ($row === null || !isset($ids[$owners[$old]])) {
                    continue;
                }
                DB::table('products')->where('id', $row->id)->update([
                    'slug' => $old,
                    'name' => $name,
                    'weaver_id' => $ids[$owners[$old]],
                    'fiber' => self::OLD_FIBERS[$old] ?? $products[$new]['fiber'],
                ]);
                $this->moveImages((int) $row->id, $new, $old);
            }
        });
    }

    private function moveImages(int $productId, string $from, string $to): void
    {
        foreach (['webp', 'svg'] as $extension) {
            DB::table('product_images')->where('product_id', $productId)
                ->where('path', "/assets/img/products/{$from}.{$extension}")
                ->update(['path' => "/assets/img/products/{$to}.{$extension}"]);
        }
    }
};
