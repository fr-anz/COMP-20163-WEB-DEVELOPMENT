<?php

declare(strict_types=1);

namespace App\Http\Controllers\Weaver;

use App\Http\Staff\ErrorPage;
use App\Http\Staff\StaffResponder;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/** Weaver screens (R34–R37, N10): never indexed, own resources only. */
final class WeaverResponder extends StaffResponder
{
    protected function area(): string
    {
        return 'Weaver';
    }

    protected function shared(): array
    {
        return ['staffEmail' => (string) $this->session->get('weaver_email', '')];
    }

    /** Missing and other weavers' resources look the same (N10). */
    public function notFound(ResponseInterface $response): ResponseInterface
    {
        $response->getBody()->write(ErrorPage::page(404));

        return $response->withStatus(404)->withHeader('Content-Type', 'text/html; charset=UTF-8')
            ->withHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    /** The signed-in weaver, set by the WeaverAuth middleware. */
    public static function weaver(ServerRequestInterface $request): array
    {
        $weaver = $request->getAttribute('weaver');

        return is_array($weaver) ? $weaver : ['id' => 0];
    }

    public static function weaverId(ServerRequestInterface $request): int
    {
        return (int) (self::weaver($request)['id'] ?? 0);
    }
}
