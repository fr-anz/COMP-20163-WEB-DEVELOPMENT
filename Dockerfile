# Habi production image (SDD §12, N6): Laravel served by Octane on RoadRunner
# (the app stays loaded between requests), with the React assets built in a
# separate Node stage.

FROM node:24-alpine AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY vite.config.ts tsconfig.json ./
COPY resources ./resources
COPY public ./public
RUN npm run build

FROM php:8.5-cli
# Composer needs unzip; pdo_sqlite, mbstring and fileinfo are already in the
# official image. RoadRunner's PHP worker needs sockets; Octane's start command
# needs pcntl (signal handling).
RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/* \
    && docker-php-ext-install sockets pcntl \
    && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

# RoadRunner, the server Octane runs on: a pinned release, checked against the
# SHA-256 digest GitHub reports for the asset (x86-64, as on the GCE VM and Render).
ARG RR_VERSION=3.0.1
ARG RR_SHA256=a6156d34a08cfdfba4934e737ed3208b11c6eab666def5c81f1b640ef43568e7
RUN curl -fsSL -o /tmp/rr.tgz "https://github.com/roadrunner-server/roadrunner/releases/download/v${RR_VERSION}/roadrunner-${RR_VERSION}-linux-amd64.tar.gz" \
    && echo "${RR_SHA256}  /tmp/rr.tgz" | sha256sum -c - \
    && tar -xzf /tmp/rr.tgz -C /tmp \
    && mv "/tmp/roadrunner-${RR_VERSION}-linux-amd64/rr" /usr/local/bin/rr \
    && rm -rf /tmp/rr.tgz "/tmp/roadrunner-${RR_VERSION}-linux-amd64"

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /app

# Dependencies first so code changes reuse the cached vendor layer.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist --no-scripts --no-autoloader

COPY . .
COPY --from=assets /app/public/build ./public/build
RUN composer dump-autoload --no-dev --optimize --no-interaction \
    && php artisan package:discover --ansi \
    && mkdir -p data storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chmod -R ug+rw storage bootstrap/cache

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    SESSION_DRIVER=database \
    CACHE_STORE=database \
    HABI_DATA_DIR=/app/data \
    PORT=8080 \
    OCTANE_SERVER=roadrunner \
    OCTANE_WORKERS=4

EXPOSE 8080
CMD ["docker/entrypoint.sh"]
