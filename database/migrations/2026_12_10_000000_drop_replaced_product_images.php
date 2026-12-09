<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Replacing a product photo used to keep the old photo as a non-primary
 * image, so the product page gallery still showed it. Every product has one
 * photo (the admin and weaver forms only ever replace it), so a non-primary
 * row next to a primary one is a photo someone already replaced.
 */
return new class () extends Migration {
    public function up(): void
    {
        DB::unprepared(
            'DELETE FROM product_images
             WHERE is_primary = 0
               AND product_id IN (SELECT product_id FROM product_images WHERE is_primary = 1)'
        );
    }

    public function down(): void
    {
    }
};
