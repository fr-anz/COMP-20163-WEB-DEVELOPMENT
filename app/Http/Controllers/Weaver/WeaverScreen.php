<?php

declare(strict_types=1);

namespace App\Http\Controllers\Weaver;

use App\Http\Controllers\Staff\StaffController;
use Illuminate\Http\Request;

/**
 * Weaver screens (R34–R37, N10): Pages/Weaver/*. The WeaverAuth middleware
 * puts the signed-in, active weaver on the request; every query is scoped to
 * their id, so another weaver's resources answer 404.
 */
abstract class WeaverScreen extends StaffController
{
    protected function area(): string
    {
        return 'Weaver';
    }

    protected function weaver(Request $request): array
    {
        $weaver = $request->attributes->get('weaver');

        return is_array($weaver) ? $weaver : ['id' => 0];
    }

    protected function weaverId(Request $request): int
    {
        return (int) ($this->weaver($request)['id'] ?? 0);
    }
}
