<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Demo content (N7): the first administrator from ADMIN_SEED_*, four sample
 * weavers, one native-fiber bag per category with its illustration, and the
 * sourced Heritage Journal articles. Runs only on a database without an
 * administrator, so it never overwrites a shop; everything is written in one
 * transaction.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (DB::table('admins')->exists()) {
            $this->command?->info('Habi data already present; nothing seeded.');

            return;
        }

        $admin = self::adminFromConfig();
        DB::transaction(function () use ($admin): void {
            DB::table('admins')->insert($admin);
            $weavers = $this->seedWeavers();
            $this->seedProducts($weavers);
            $this->seedArticles();
        });
    }

    /**
     * The first administrator from config/habi.php (ADMIN_SEED_*). Refuses
     * to seed without both values or with a plaintext password.
     *
     * @return array{email: string, password_hash: string, name: string}
     */
    public static function adminFromConfig(): array
    {
        $email = trim((string) config('habi.admin_seed.email', ''));
        $hash = trim((string) config('habi.admin_seed.password_hash', ''));
        $name = trim((string) config('habi.admin_seed.name', ''));

        if ($email === '' || $hash === '') {
            throw new MissingAdminCredentialsException(
                'ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD_HASH must both be set to seed an empty database.'
            );
        }
        if (password_get_info($hash)['algoName'] === 'unknown') {
            throw new MissingAdminCredentialsException(
                'ADMIN_SEED_PASSWORD_HASH must be a PHP password_hash() value, not a plaintext password.'
            );
        }

        return ['email' => $email, 'password_hash' => $hash, 'name' => $name !== '' ? $name : 'Demo administrator'];
    }

    /** @return array<string, array{id: int, community: string, region: string}> keyed by slug */
    private function seedWeavers(): array
    {
        $weavers = [];
        foreach (SampleContent::weavers() as $weaver) {
            $id = DB::table('weavers')->insertGetId($weaver + ['password_hash' => '!', 'is_active' => 1]);
            $weavers[$weaver['slug']] = ['id' => $id, 'community' => $weaver['community'], 'region' => $weaver['region']];
        }

        return $weavers;
    }

    /** @param array<string, array{id: int, community: string, region: string}> $weavers */
    private function seedProducts(array $weavers): void
    {
        foreach (ProductCatalog::products() as $product) {
            $weaver = $weavers[$product['weaver']];
            $id = DB::table('products')->insertGetId([
                'sku' => $product['sku'],
                'slug' => $product['slug'],
                'name' => $product['name'],
                'weaver_id' => $weaver['id'],
                'category_id' => DB::table('categories')->where('name', $product['category'])->value('id'),
                'category' => $product['category'],
                'description' => $product['description'],
                'description_fil' => $product['description_fil'],
                'materials' => $product['materials'],
                'place_of_make' => $product['place_of_make'],
                'fiber' => $product['fiber'],
                'community' => $weaver['community'],
                'region' => $weaver['region'],
                'technique' => $product['technique'],
                'story' => $product['story'],
                'story_fil' => $product['story_fil'],
                'price_centavos' => $product['price_centavos'],
                'stock' => $product['stock'],
                'low_stock_threshold' => $product['low_stock_threshold'],
                'dimensions' => json_encode($product['dimensions'], JSON_UNESCAPED_SLASHES),
                'three_config' => json_encode($product['three_config'], JSON_UNESCAPED_SLASHES),
                'listing_status' => 'active',
            ]);
            DB::table('product_images')->insert([
                'product_id' => $id,
                'path' => '/assets/img/products/' . $product['slug'] . '.webp',
                'sort_order' => 0,
                'is_primary' => 1,
            ]);
        }
    }

    private function seedArticles(): void
    {
        foreach (SampleContent::articles() as $article) {
            DB::table('journal_articles')->insert($article + [
                'status' => 'published',
                'published_at' => DB::raw("datetime('now')"),
            ]);
        }
    }
}
