<?php

declare(strict_types=1);

namespace Tests\Schema;

use Database\Seeders\MissingAdminCredentialsException;
use Illuminate\Support\Facades\Artisan;
use Tests\TestSupport\IsolatedDatabaseTestCase;

/**
 * Seeding an empty database without valid administrator settings must fail
 * cleanly: nothing is inserted (the seeder writes in one transaction), and a
 * correctly configured retry succeeds without manual cleanup.
 */
final class RollbackMissingCredentialsTest extends IsolatedDatabaseTestCase
{
    private function seedDemo(): void
    {
        Artisan::call('db:seed', ['--force' => true]);
    }

    private function contentRows(): int
    {
        $pdo = $this->database();
        $count = 0;
        foreach (['admins', 'weavers', 'products', 'product_images', 'journal_articles'] as $table) {
            $count += (int) $pdo->query('SELECT COUNT(*) FROM ' . $table)->fetchColumn();
        }

        return $count;
    }

    public function testEmptyDatabaseWithoutAdminCredentialsSeedsNothing(): void
    {
        Artisan::call('migrate', ['--force' => true]);
        $this->clearAdminCredentials();

        try {
            $this->seedDemo();
            self::fail('Expected MissingAdminCredentialsException without admin settings.');
        } catch (MissingAdminCredentialsException) {
            // Expected.
        }

        self::assertSame(0, $this->contentRows(), 'A refused seed must not leave partial content.');
    }

    public function testPlaintextPasswordInsteadOfHashIsRejected(): void
    {
        Artisan::call('migrate', ['--force' => true]);
        config(['habi.admin_seed.password_hash' => 'super-secret-plaintext-password']);

        try {
            $this->seedDemo();
            self::fail('Expected MissingAdminCredentialsException for a plaintext password.');
        } catch (MissingAdminCredentialsException) {
            // Expected.
        }

        self::assertSame(0, $this->contentRows());
    }

    public function testRetryWithValidCredentialsSucceedsAfterARefusedSeed(): void
    {
        Artisan::call('migrate', ['--force' => true]);
        $this->clearAdminCredentials();
        try {
            $this->seedDemo();
            self::fail('Expected MissingAdminCredentialsException.');
        } catch (MissingAdminCredentialsException) {
            // Expected.
        }

        config([
            'habi.admin_seed.email' => 'admin@example.test',
            'habi.admin_seed.password_hash' => password_hash('habi-demo-password', PASSWORD_DEFAULT),
            'habi.admin_seed.name' => 'Demo administrator',
        ]);
        $this->seedDemo();

        self::assertSame(4, (int) $this->database()->query('SELECT COUNT(*) FROM products')->fetchColumn());
        self::assertSame(1, (int) $this->database()->query('SELECT COUNT(*) FROM admins')->fetchColumn());
    }
}
