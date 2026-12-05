<?php

declare(strict_types=1);

namespace App\Http\Controllers\Staff;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\MessageBag;
use Illuminate\Support\Str;
use Illuminate\Support\ViewErrorBag;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Base for the admin and weaver screens (English only, never indexed).
 *
 * Screens are Inertia pages under Pages/Admin or Pages/Weaver. Success and
 * error notices are flashed as `flash`; a failed form redirects back with
 * Laravel's error bag and old input, tagged with the form it belongs to so
 * another screen never shows them.
 */
abstract class StaffController
{
    /** "Admin" or "Weaver": the page folder. */
    abstract protected function area(): string;

    /** Renders Pages/<Area>/<Name> with the given props. */
    protected function page(string $name, array $props = []): Response
    {
        return Inertia::render($this->area() . '/' . Str::studly($name), $props)->toResponse(request());
    }

    protected function redirect(string $path): RedirectResponse
    {
        return redirect($path, 303);
    }

    /** A one-time notice on the next screen ('success' or 'error'). */
    protected function flash(string $type, string $message): void
    {
        session()->flash('flash', ['type' => $type, 'message' => $message]);
    }

    /**
     * Keeps a failed form's values and field errors for the next request.
     *
     * @param array<string, mixed>  $values never includes passwords
     * @param array<string, string> $errors field => message
     */
    protected function feedback(string $form, array $values, array $errors, ?string $message = null): void
    {
        session()->flash('errors', (new ViewErrorBag())->put('default', new MessageBag($errors)));
        session()->flashInput($values);
        session()->flash('feedback', ['form' => $form, 'message' => $message]);
    }

    /**
     * The values, errors and message of a failed submit of this form, or
     * null when the last redirect was not for it.
     *
     * @return array{values: array<string, mixed>, errors: array<string, string>, message: ?string}|null
     */
    protected function takeFeedback(string $form): ?array
    {
        $feedback = session('feedback');
        if (!is_array($feedback) || ($feedback['form'] ?? null) !== $form) {
            return null;
        }
        $bag = session('errors');
        $errors = [];
        if ($bag instanceof ViewErrorBag) {
            foreach ($bag->getBag('default')->messages() as $field => $messages) {
                $errors[$field] = $messages[0];
            }
        }

        return [
            'values' => session()->getOldInput(),
            'errors' => $errors,
            'message' => is_string($feedback['message'] ?? null) ? $feedback['message'] : null,
        ];
    }

    /** The submitted form fields (form posts and Inertia's JSON alike). */
    protected static function body(Request $request): array
    {
        return $request->post();
    }
}
