<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\ShippingService;
use App\Services\TrackingService;
use App\Support\LocalDate;
use App\Support\Meta;
use App\Support\Translator;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Order tracking (R16): reference + checkout email, rate limited per client
 * (TrackingService). Plain page loads keep the Slim status codes (404, 422,
 * 429 with Retry-After); Inertia visits always get 200 so the page shows.
 */
final class TrackController
{
    public function __construct(private readonly TrackingService $tracking)
    {
    }

    public function form(Request $request): Response
    {
        return $this->render($request, [], 200);
    }

    public function lookup(Request $request): Response
    {
        $reference = is_string($request->input('reference')) ? $request->input('reference') : '';
        $email = is_string($request->input('email')) ? $request->input('email') : '';
        $result = $this->tracking->lookup($reference, $email, (string) $request->ip());
        $data = ['reference' => trim($reference), 'email' => trim($email)];

        return match ($result['status']) {
            TrackingService::STATUS_FOUND => $this->render($request, $data + ['order' => self::withTimes($result['order'])], 200),
            TrackingService::STATUS_INVALID => $this->render($request, $data + ['errors' => $result['errors']], 422),
            TrackingService::STATUS_LOCKED => $this->render($request, $data + ['message' => Translator::translate(
                'track.error.locked',
                ['seconds' => $result['retry_after']]
            )], 429, ['Retry-After' => (string) $result['retry_after']]),
            default => $this->render($request, $data + ['message' => Translator::translate('track.error.not_found')], 404),
        };
    }

    /** Event times shown in Philippine time, in the active language. */
    private static function withTimes(array $order): array
    {
        foreach ($order['events'] as $index => $event) {
            $order['events'][$index]['time_label'] = LocalDate::format($event['created_at'] . ' UTC', 'date.datetime', 'Asia/Manila');
            $order['events'][$index]['time_iso'] = str_replace(' ', 'T', (string) $event['created_at']) . 'Z';
        }

        return $order;
    }

    private function render(Request $request, array $data, int $status, array $headers = []): Response
    {
        $response = Inertia::render('Track', $data + [
            'meta' => Meta::page(Translator::translate('track.heading'), Translator::translate('track.description'), noindex: true),
            'regions' => ShippingService::regionLabels(),
            'reference' => '',
            'email' => '',
            'errors' => [],
            'message' => null,
            'order' => null,
        ])->toResponse($request);

        if (!$request->header('X-Inertia')) {
            $response->setStatusCode($status);
            $response->headers->add($headers);
        }

        return $response;
    }
}
