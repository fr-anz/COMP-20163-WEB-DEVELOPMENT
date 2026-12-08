<?php

declare(strict_types=1);

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** A change to an order's status or payment status made by staff. */
final class OrderUpdated extends Mailable
{
    /** @var string */
    public $theme = 'habi';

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
        $key = $this->field === 'payment_status' ? 'payment_' . $this->value : $this->value;

        return new Content(markdown: 'mail.order', with: [
            'order' => $this->order,
            'heading' => __('mail.heading.' . $key),
            'body' => __('mail.body.' . $key, ['name' => $this->order['customer_name']]),
            'reason' => $this->value === 'rejected' ? $this->note : null,
            'closed' => $this->field === 'status' && in_array($this->value, ['rejected', 'cancelled'], true),
        ]);
    }
}
