<?php

use Database\Seeders\ProductCatalog;
use Database\Seeders\SampleContent;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Databases seeded before the sample content had Filipino text show the bags'
 * descriptions and stories, and the weavers' stories, in English on the
 * Filipino storefront. This fills each Filipino field from the seed content
 * when the row still carries the seeded English text and has no Filipino text
 * yet, so an edited bag or an entered translation is never overwritten.
 */
return new class () extends Migration {
    public function up(): void
    {
        DB::transaction(function (): void {
            foreach ($this->fields() as [$table, $slug, $english, $column, $text]) {
                DB::table($table)->where('slug', $slug)->where(substr($column, 0, -4), $english)
                    ->where(fn ($query) => $query->whereNull($column)->orWhere($column, ''))
                    ->update([$column => $text, 'updated_at' => DB::raw("datetime('now')")]);
            }
        });
    }

    /** Clears the Filipino text this migration (or the seeder) wrote, where it is unchanged. */
    public function down(): void
    {
        DB::transaction(function (): void {
            foreach ($this->fields() as [$table, $slug, , $column, $text]) {
                DB::table($table)->where('slug', $slug)->where($column, $text)->update([$column => null]);
            }
        });
    }

    /** @return list<array{string, string, string, string, string}> table, slug, English, Filipino column, Filipino */
    private function fields(): array
    {
        $fields = [];
        foreach (ProductCatalog::products() as $product) {
            foreach (['description', 'story'] as $field) {
                $fields[] = ['products', $product['slug'], $product[$field], $field . '_fil', $product[$field . '_fil']];
            }
        }
        foreach (SampleContent::weavers() as $weaver) {
            $fields[] = ['weavers', $weaver['slug'], $weaver['story'], 'story_fil', $weaver['story_fil']];
        }

        return $fields;
    }
};
