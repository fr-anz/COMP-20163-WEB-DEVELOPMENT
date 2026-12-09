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

# Blender for generated 3D bag models (BagModelService, docs/BLENDER-3D-HANDOFF.md
# §10): the pinned LTS build, checked against blender.org's SHA-256, plus the X11
# and GL libraries its binary links even in background mode. Its own layer, before
# the app code, so deploys reuse it. HABI_BAG_MODELS_AUTO=false in the env file
# stops builds on save (e.g. on a VM with under ~1.5 GB of RAM).
ARG BLENDER_VERSION=4.5.17
ARG BLENDER_SHA256=b7d09d1aa7c346fed1e56390e815dbf1589d47324734fbad9e2007fe75ca0b8d
RUN apt-get update \
    && apt-get install -y --no-install-recommends xz-utils libx11-6 libxrender1 libxfixes3 libxi6 \
        libxkbcommon0 libxext6 libsm6 libice6 libgl1 \
    && rm -rf /var/lib/apt/lists/* \
    && curl -fsSL -o /tmp/blender.tar.xz \
        "https://download.blender.org/release/Blender${BLENDER_VERSION%.*}/blender-${BLENDER_VERSION}-linux-x64.tar.xz" \
    && echo "${BLENDER_SHA256}  /tmp/blender.tar.xz" | sha256sum -c - \
    && mkdir /opt/blender \
    && tar -xJf /tmp/blender.tar.xz -C /opt/blender --strip-components=1 \
    && rm /tmp/blender.tar.xz
ENV HABI_BLENDER=/opt/blender/blender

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
