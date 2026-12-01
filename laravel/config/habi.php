<?php

return [
    /*
     * First administrator, created by `php artisan db:seed` on an empty
     * database. The password must be a password_hash() value, never plaintext.
     */
    'admin_seed' => [
        'email' => env('ADMIN_SEED_EMAIL', ''),
        'password_hash' => env('ADMIN_SEED_PASSWORD_HASH', ''),
        'name' => env('ADMIN_SEED_NAME', 'Demo administrator'),
    ],
];
