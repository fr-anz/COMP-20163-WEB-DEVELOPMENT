<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\WeaverService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Every /weaver screen except sign-in needs an active weaver (R34, N10). A
 * deactivated weaver is signed out on their next request.
 */
final class WeaverAuth
{
    public function __construct(private readonly WeaverService $weavers)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        $session = $request->session();
        $id = $session->get('weaver_id');
        $weaver = is_int($id) && $id > 0 ? $this->weavers->findActive($id) : null;
        if ($weaver !== null) {
            $request->attributes->set('weaver', $weaver);

            return $next($request);
        }
        if ($id !== null) {
            $session->forget(['weaver_id', 'weaver_email']);
        }

        return redirect('/weaver/login', 303);
    }
}
