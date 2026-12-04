<?php

declare(strict_types=1);

namespace App\Services\Chat;

use RuntimeException;

/** The model could not answer (network, timeout, rate limit, refusal). */
final class ChatUnavailableException extends RuntimeException
{
}
