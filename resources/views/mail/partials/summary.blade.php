@php
    $money = fn (int $centavos): string => '₱' . number_format($centavos / 100, $centavos % 100 === 0 ? 0 : 2);
@endphp
<x-mail::table>
| {{ __('mail.item') }} | {{ __('mail.qty') }} | {{ __('mail.amount') }} |
|:--|:-:|--:|
@foreach ($order['items'] as $item)
| {{ $item['name_snapshot'] }} | {{ $item['qty'] }} | {{ $money((int) $item['line_total_centavos']) }} |
@endforeach
| {{ __('mail.subtotal') }} | | {{ $money((int) $order['subtotal_centavos']) }} |
| {{ __('mail.shipping') }} | | {{ $money((int) $order['shipping_fee_centavos']) }} |
| **{{ __('mail.total') }}** | | **{{ $money((int) $order['total_centavos']) }}** |
</x-mail::table>

{{ __('mail.status_line', ['status' => __('status.' . $order['status']), 'payment' => __('payment_status.' . $order['payment_status'])]) }}

<x-mail::button :url="url('/track')">
{{ __('mail.track') }}
</x-mail::button>

{{ __('mail.track_hint', ['number' => $order['order_number']]) }}

{{ __('mail.signoff') }}<br>
Habi
