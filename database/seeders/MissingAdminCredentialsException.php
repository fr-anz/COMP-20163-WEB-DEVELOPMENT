<?php

declare(strict_types=1);

namespace Database\Seeders;

use RuntimeException;

/**
 * Thrown when the demo seeder cannot create the first administrator because
 * ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD_HASH are missing or invalid. Never
 * carries credential values.
 */
final class MissingAdminCredentialsException extends RuntimeException
{
}
