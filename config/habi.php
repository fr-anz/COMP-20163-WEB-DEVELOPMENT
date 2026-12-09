<?php

$chatProvider = env('HABI_CHAT_PROVIDER', 'groq') === 'gemini' ? 'gemini' : 'groq';

return [
    /*
     * Writable data directory: administrator uploads (uploads/) and payment
     * proofs (proofs/). In production this is the mounted volume that also
     * holds the SQLite file.
     */
    'data_dir' => env('HABI_DATA_DIR', base_path('data')),

    /*
     * Generated 3D models (BagModelService, docs/BLENDER-3D-HANDOFF.md §10).
     * HABI_BLENDER is the Blender executable: a name on PATH or a full path.
     * When it can run, saving a product with a 3D view and no hand-made GLB
     * builds data_dir/models/{slug}.glb after the response; set
     * HABI_BAG_MODELS_AUTO=false to build only with `php artisan bags:model`.
     */
    'bag_models' => [
        'blender' => (string) env('HABI_BLENDER', 'blender'),
        'auto' => (bool) env('HABI_BAG_MODELS_AUTO', true),
        'timeout' => (int) env('HABI_BAG_MODELS_TIMEOUT', 180),
    ],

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
        ['method' => 'ewallet', 'provider' => 'GCash', 'account_name' => 'Habi Crafts', 'account_number' => '0900 000 0000'],
    ],

    /*
     * Shop chatbot (R45) on GroqCloud (HABI_CHAT_PROVIDER=groq, the default)
     * or Google Gemini (gemini). On only when that provider's API key is set
     * and HABI_CHAT_ENABLED is not false. Answers are grounded in the reviewed
     * knowledge-base guide (`guide`) and the public catalog.
     */
    'chat' => [
        'provider' => $chatProvider,
        'enabled' => (bool) env('HABI_CHAT_ENABLED', true)
            && (string) env($chatProvider === 'groq' ? 'GROQ_API_KEY' : 'GEMINI_API_KEY', '') !== '',
        'model' => (string) env('HABI_CHAT_MODEL', $chatProvider === 'groq' ? 'openai/gpt-oss-120b' : 'gemini-3.5-flash-lite'),
        // Output budget; reasoning (thinking) tokens count against it too.
        'max_tokens' => (int) env('HABI_CHAT_MAX_TOKENS', 2048),
        // Groq reasoning_effort (low, medium, high) or Gemini
        // thinkingConfig.thinkingLevel (MINIMAL, LOW, MEDIUM, HIGH). Empty
        // leaves the model's default; on Groq, use empty for models without
        // reasoning (e.g. Llama), which reject the parameter.
        'thinking_level' => (string) env('HABI_CHAT_THINKING', 'LOW'),
        // Seconds before the request to the model is abandoned; each chat
        // request holds one PHP server worker until then.
        'timeout' => (float) env('HABI_CHAT_TIMEOUT', 20),
        // Questions per minute: per visitor session, and for the whole site.
        'per_visitor_per_minute' => (int) env('HABI_CHAT_PER_VISITOR', 6),
        'site_per_minute' => (int) env('HABI_CHAT_SITE_PER_MINUTE', 30),
        'guide' => resource_path('chatbot/guide.md'),
    ],
];
