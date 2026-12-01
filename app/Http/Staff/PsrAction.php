<?php

declare(strict_types=1);

namespace App\Http\Staff;

use Closure;
use Illuminate\Http\Request;
use Nyholm\Psr7\Factory\Psr17Factory;
use Psr\Http\Message\ResponseInterface;
use Symfony\Bridge\PsrHttpMessage\Factory\HttpFoundationFactory;
use Symfony\Bridge\PsrHttpMessage\Factory\PsrHttpFactory;
use Symfony\Component\HttpFoundation\Response;

/**
 * Runs an admin or weaver controller ported from the Slim app. Those
 * controllers keep their original (request, response, args) methods, so their
 * behaviour is unchanged; this adapter hands them a PSR-7 request built from
 * Laravel's (form or JSON body, query, uploaded files, the signed-in weaver)
 * and turns whatever they return into a Laravel response.
 */
final class PsrAction
{
    /** @param class-string $controller */
    public static function to(string $controller, string $method): Closure
    {
        return static function (Request $request) use ($controller, $method): Response {
            $factory = new Psr17Factory();
            $psr = (new PsrHttpFactory($factory, $factory, $factory, $factory))->createRequest($request)
                ->withParsedBody($request->isJson() ? $request->json()->all() : $request->request->all());
            if ($request->attributes->has('weaver')) {
                $psr = $psr->withAttribute('weaver', $request->attributes->get('weaver'));
            }
            $args = array_map(static fn ($value): string => (string) $value, $request->route()?->parameters() ?? []);

            $result = app($controller)->{$method}($psr, $factory->createResponse(), $args);

            return $result instanceof ResponseInterface ? (new HttpFoundationFactory())->createResponse($result) : $result;
        };
    }
}
