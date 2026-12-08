<?php

declare(strict_types=1);

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Order confirmation, sent once when the order is placed. */
final class OrderPlaced extends Mailable
{
    /** @param array<string, mixed> $order OrderService::findByNumber() row with items */
    public function __construct(public readonly array $order)
    {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.placed.subject', ['number' => $this->order['order_number']]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.order-placed', with: ['order' => $this->order]);
    }
}
