<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Every /admin screen except the sign-in needs a signed-in administrator (R19). */
final class AdminAuth
{
    public function handle(Request $request, Closure $next): Response
    {
        $id = $request->session()->get('admin_id');
        if (is_int($id) && $id > 0) {
            return $next($request);
        }

        return redirect('/admin/login', 303);
    }
}
