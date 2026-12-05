<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Lang;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // N9: a string missing from the active language fails the test
        // instead of silently showing its key.
        Lang::handleMissingKeysUsing(static function (string $key, array $replace, ?string $locale): never {
            throw new RuntimeException(sprintf('Missing translation: %s (%s)', $key, $locale ?? 'en'));
        });
    }
}
