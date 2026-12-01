<?php

declare(strict_types=1);

require dirname(__DIR__) . '/vendor/autoload.php';

/** The Laravel app directory; the ported Slim tests resolve fixtures from it. */
function habi_repo_root(): string
{
    return dirname(__DIR__);
}

// N9: a translation key missing from the active catalog fails the test
// instead of silently falling back to English.
App\Support\Translator::failOnMissing(true);
