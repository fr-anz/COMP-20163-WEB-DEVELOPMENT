<?php

namespace Tests;

use App\Support\Translator;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // The active language is static (one per request in production);
        // start every test in English.
        Translator::reset();
    }
}
