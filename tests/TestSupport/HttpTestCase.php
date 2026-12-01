<?php

declare(strict_types=1);

namespace Tests\TestSupport;

use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

/**
 * Feature tests through Laravel's HTTP kernel, on a fresh in-memory database
 * migrated and seeded with the demo catalog for every test.
 */
abstract class HttpTestCase extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'habi.admin_seed.email' => 'admin@example.test',
            'habi.admin_seed.password_hash' => password_hash('habi-demo-password', PASSWORD_DEFAULT),
            'habi.admin_seed.name' => 'Demo administrator',
        ]);
        $this->seed();
        $this->withoutVite();
    }
}
