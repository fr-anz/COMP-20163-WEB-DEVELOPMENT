<?php

declare(strict_types=1);

require dirname(__DIR__) . '/vendor/autoload.php';

/** The Laravel app directory; the ported Slim tests resolve fixtures from it. */
function habi_repo_root(): string
{
    return dirname(__DIR__);
}
