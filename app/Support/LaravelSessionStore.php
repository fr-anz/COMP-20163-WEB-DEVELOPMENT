<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Contracts\Session\Session;

/**
 * SessionStore backed by Laravel's session, so the ported services (cart,
 * checkout) keep their session keys while Laravel stores and secures them.
 */
final class LaravelSessionStore extends SessionStore
{
    public function __construct(private readonly Session $laravelSession)
    {
        $unused = [];
        parent::__construct($unused);
    }

    public function get(string $key, mixed $default = null): mixed
    {
        return $this->laravelSession->get($key, $default);
    }

    public function set(string $key, mixed $value): void
    {
        $this->laravelSession->put($key, $value);
    }

    public function unset(string $key): void
    {
        $this->laravelSession->forget($key);
    }
}
