<?php

declare(strict_types=1);

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** A change to an order's status or payment status made by staff. */
final class OrderUpdated extends Mailable
{
    /**
     * @param array<string, mixed> $order OrderService::findByNumber() row with items
     * @param 'status'|'payment_status' $field
     */
    public function __construct(
        public readonly array $order,
        public readonly string $field,
        public readonly string $value,
        public readonly ?string $note = null,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.updated.subject', [
            'number' => $this->order['order_number'],
            'status' => __($this->field . '.' . $this->value),
        ]));
    }

    public function content(): Content
    {
        $noteKey = $this->field === 'payment_status' ? 'mail.note.payment_' . $this->value : 'mail.note.' . $this->value;

        return new Content(markdown: 'mail.order-updated', with: [
            'order' => $this->order,
            'line' => __($this->field === 'status' ? 'mail.updated.status' : 'mail.updated.payment', [
                'number' => $this->order['order_number'],
                'status' => __($this->field . '.' . $this->value),
            ]),
            'explanation' => __($noteKey),
            'reason' => $this->value === 'rejected' ? $this->note : null,
        ]);
    }
}
