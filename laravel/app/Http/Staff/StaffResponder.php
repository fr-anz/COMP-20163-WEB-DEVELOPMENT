<?php

declare(strict_types=1);

namespace App\Http\Staff;

use App\Services\ShippingService;
use App\Support\SessionStore;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Symfony\Component\HttpFoundation\Response;

/**
 * Shared view helper for the admin and weaver screens, with the Slim
 * responders' API: render a page, redirect, one-shot flash, and form feedback
 * (values + errors) carried across the redirect after a failed submit.
 * Screens are Inertia pages under Pages/Admin or Pages/Weaver.
 */
abstract class StaffResponder
{
    public function __construct(protected readonly SessionStore $session)
    {
    }

    /** "Admin" or "Weaver": the page folder and the session key prefix. */
    abstract protected function area(): string;

    /** @return array<string, mixed> props every screen of this area receives */
    abstract protected function shared(): array;

    /** @return array<string, string> extra response headers */
    protected function headers(): array
    {
        return ['X-Robots-Tag' => 'noindex, nofollow'];
    }

    /**
     * Renders Pages/<Area>/<Template>. The PSR response carries the status the
     * Slim controller chose (422 feedback, 429 lockout); Inertia visits get 200.
     */
    public function render(ResponseInterface $response, string $template, array $data = []): Response
    {
        $key = strtolower($this->area()) . '_flash';
        $flash = $this->session->get($key);
        $this->session->unset($key);

        $page = $this->area() . '/' . Str::studly($template);
        $props = array_merge([
            // Staff screens are never indexed; React sets the tab title.
            'meta' => ['title' => 'Habi ' . strtolower($this->area()), 'description' => 'Habi staff area.', 'noindex' => true, 'ogType' => 'website'],
            'flash' => is_array($flash) ? $flash : null,
            'errors' => [],
            'regions' => ShippingService::REGIONS,
        ], $this->shared(), $data);

        $result = Inertia::render($page, $props)->toResponse(request());
        if (!request()->header('X-Inertia')) {
            $result->setStatusCode($response->getStatusCode());
        }
        $result->headers->add($this->headers());

        return $result;
    }

    public function redirect(ResponseInterface $response, string $path): Response
    {
        return redirect($path, 303)->withHeaders($this->headers());
    }

    public function flash(string $type, string $message): void
    {
        $this->session->set(strtolower($this->area()) . '_flash', ['type' => $type, 'message' => $message]);
    }

    public function feedback(string $form, array $values, array $errors, ?string $message = null): void
    {
        $this->session->set(strtolower($this->area()) . '_feedback', [
            'form' => $form,
            'values' => $values,
            'errors' => $errors,
            'message' => $message,
        ]);
    }

    public function takeFeedback(string $form): ?array
    {
        $key = strtolower($this->area()) . '_feedback';
        $feedback = $this->session->get($key);
        $this->session->unset($key);
        if (!is_array($feedback) || ($feedback['form'] ?? null) !== $form) {
            return null;
        }

        return [
            'values' => is_array($feedback['values'] ?? null) ? $feedback['values'] : [],
            'errors' => is_array($feedback['errors'] ?? null) ? $feedback['errors'] : [],
            'message' => is_string($feedback['message'] ?? null) ? $feedback['message'] : null,
        ];
    }

    public static function body(ServerRequestInterface $request): array
    {
        $parsed = $request->getParsedBody();

        return is_array($parsed) ? $parsed : [];
    }
}
