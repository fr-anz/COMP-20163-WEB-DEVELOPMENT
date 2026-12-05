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

    /*
     * Shop chatbot (R45) on Google Gemini. On only when a Gemini API key is
     * set and HABI_CHAT_ENABLED is not false. Answers are grounded in the
     * curated question-and-answer sheet (`knowledge`) and the public catalog.
     */
    'chat' => [
        'enabled' => (bool) env('HABI_CHAT_ENABLED', true) && (string) env('GEMINI_API_KEY', '') !== '',
        'model' => env('HABI_CHAT_MODEL', 'gemini-3.5-flash-lite'),
        // Output budget; on Gemini, thinking tokens count against it too.
        'max_tokens' => (int) env('HABI_CHAT_MAX_TOKENS', 2048),
        // Gemini thinkingConfig.thinkingLevel (MINIMAL, LOW, MEDIUM, HIGH);
        // empty leaves the model's default.
        'thinking_level' => (string) env('HABI_CHAT_THINKING', 'LOW'),
        // Seconds before the request to the model is abandoned; each chat
        // request holds one PHP server worker until then.
        'timeout' => (float) env('HABI_CHAT_TIMEOUT', 20),
        // Questions per minute: per visitor session, and for the whole site.
        'per_visitor_per_minute' => (int) env('HABI_CHAT_PER_VISITOR', 6),
        'site_per_minute' => (int) env('HABI_CHAT_SITE_PER_MINUTE', 30),
        'knowledge' => resource_path('chatbot/knowledge.csv'),
    ],
];
