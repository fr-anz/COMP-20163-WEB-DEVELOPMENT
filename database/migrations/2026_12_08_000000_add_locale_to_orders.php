<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The language an order was placed in, so the emails sent later (from an
 * admin request, in English) still reach the customer in their language.
 */
return new class () extends Migration {
    public function up(): void
    {
        $columns = array_column(DB::select('PRAGMA table_info(orders)'), 'name');
        if (!in_array('locale', $columns, true)) {
            DB::unprepared("ALTER TABLE orders ADD COLUMN locale TEXT NOT NULL DEFAULT 'en'");
        }
    }

    public function down(): void
    {
        DB::unprepared('ALTER TABLE orders DROP COLUMN locale');
    }
};
