#!/bin/sh
# Habi container start (SDD §12, N6). The data volume (/app/data) holds the
# SQLite database, administrator uploads, payment proofs and the app key.
set -eu

data_dir=${HABI_DATA_DIR:-/app/data}
mkdir -p "$data_dir"
export HABI_DATA_DIR="$data_dir"
export DB_DATABASE="${DB_DATABASE:-$data_dir/app.sqlite}"

# Laravel encrypts sessions and cookies with APP_KEY. Without one in the
# environment, a key is generated once and kept on the volume.
if [ -z "${APP_KEY:-}" ]; then
    if [ ! -s "$data_dir/app.key" ]; then
        php -r 'echo "base64:", base64_encode(random_bytes(32));' > "$data_dir/app.key"
        chmod 600 "$data_dir/app.key"
    fi
    APP_KEY=$(cat "$data_dir/app.key")
    export APP_KEY
fi

# A database from the Slim app has no Laravel `migrations` table yet. Before
# the first migration upgrades it in place, keep a consistent copy of it.
if [ -s "$DB_DATABASE" ]; then
    php -r '
        $db = new PDO("sqlite:" . getenv("DB_DATABASE"));
        $fresh = $db->query("SELECT COUNT(*) FROM sqlite_master WHERE type = \x27table\x27 AND name = \x27migrations\x27")->fetchColumn() == 0;
        if ($fresh) {
            $copy = getenv("DB_DATABASE") . ".pre-laravel-" . gmdate("Ymd-His");
            $db->exec("VACUUM INTO " . $db->quote($copy));
            fwrite(STDERR, "entrypoint: backed up the existing database to $copy\n");
        }
    '
else
    touch "$DB_DATABASE"
fi

php artisan migrate --force --no-interaction
# Seeds the demo administrator, weavers, catalog and journal only when the
# database has no administrator yet (never on an existing store).
php artisan db:seed --force --no-interaction
php artisan config:cache --no-interaction >/dev/null
php artisan view:cache --no-interaction >/dev/null

# PHP's built-in server with Laravel's router script, as in development.
cd public
exec php -S "0.0.0.0:${PORT:-8080}" ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php
