<?php

namespace Database\Seeders;

use App\Seed\Seeder as HabiSeeder;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    /**
     * Seeds the demo admin, weavers, catalog and journal once. A database that
     * already has an administrator (for example a copied production file) is
     * never reseeded.
     */
    public function run(): void
    {
        if (DB::table('admins')->exists()) {
            $this->command?->info('Habi data already present; nothing seeded.');

            return;
        }

        DB::transaction(fn () => HabiSeeder::seed(DB::connection()->getPdo()));
    }
}
