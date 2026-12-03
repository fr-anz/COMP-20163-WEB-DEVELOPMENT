<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Habi v3 replaces the four sample bags' drawn SVGs with product photos.
 * Only rows still pointing at the original drawing change, so an image an
 * administrator uploaded or chose is kept. The SVG files stay in public/.
 */
return new class () extends Migration {
    private const SLUGS = ['sinag-tote', 'maya-clutch', 'tala-sling', 'lupa-satchel'];

    public function up(): void
    {
        $this->swap('svg', 'webp');
    }

    public function down(): void
    {
        $this->swap('webp', 'svg');
    }

    private function swap(string $from, string $to): void
    {
        foreach (self::SLUGS as $slug) {
            DB::table('product_images')
                ->where('path', "/assets/img/products/{$slug}.{$from}")
                ->update(['path' => "/assets/img/products/{$slug}.{$to}"]);
        }
    }
};
