<?php

declare(strict_types=1);

namespace App\Services;

use App\Mail\OrderPlaced;
use App\Mail\OrderUpdated;
use App\Support\Locale;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Customer emails for an order (QA 1), in the language the order was placed
 * in. Called only after the change is committed; a mail failure is reported
 * and never undoes or blocks the order.
 */
final class OrderMailer
{
    /** @param array<string, mixed> $order */
    public function placed(array $order): void
    {
        $this->send($order, new OrderPlaced($order));
    }

    /** @param array<string, mixed> $order */
    public function updated(array $order, string $field, string $value, ?string $note): void
    {
        $this->send($order, new OrderUpdated($order, $field, $value, $note));
    }

    /** @param array<string, mixed> $order */
    private function send(array $order, Mailable $mail): void
    {
        try {
            Mail::to((string) $order['customer_email'], (string) $order['customer_name'])
                ->locale(Locale::normalize($order['locale'] ?? null))
                ->send($mail);
        } catch (Throwable $failure) {
            report($failure);
        }
    }
}
