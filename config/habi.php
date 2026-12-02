<?php

return [
    /*
     * Writable data directory: administrator uploads (uploads/) and payment
     * proofs (proofs/). In production this is the mounted volume that also
     * holds the SQLite file.
     */
    'data_dir' => env('HABI_DATA_DIR', base_path('data')),

    /*
     * First administrator, created by `php artisan db:seed` on an empty
     * database. The password must be a password_hash() value, never plaintext.
     */
    'admin_seed' => [
        'email' => env('ADMIN_SEED_EMAIL', ''),
        'password_hash' => env('ADMIN_SEED_PASSWORD_HASH', ''),
        'name' => env('ADMIN_SEED_NAME', 'Demo administrator'),
    ],

    /*
     * Sample accounts shown on the transfer payment step (simulated; no
     * money moves). Shown as is in every language.
     */
    'transfer_accounts' => [
        ['method' => 'bank', 'provider' => 'Banco Habi', 'account_name' => 'Habi Crafts', 'account_number' => '0000-0000-0000'],
        ['method' => 'ewallet', 'provider' => 'HabiPay', 'account_name' => 'Habi Crafts', 'account_number' => '0900 000 0000'],
    ],
];
