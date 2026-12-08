@php
    $money = fn (int $centavos): string => '₱' . number_format($centavos / 100, $centavos % 100 === 0 ? 0 : 2);
@endphp
<x-mail::message>
# {{ $heading }}

{{ $body }}

@if ($reason)
{{ __('mail.reason', ['reason' => $reason]) }}
@endif

<table class="details" cellpadding="0" cellspacing="0" role="presentation">
<tr>
<td class="details-label">{{ __('mail.order_number') }}</td>
<td class="details-value">{{ $order['order_number'] }}</td>
</tr>
@unless ($closed)
<tr>
<td class="details-label">{{ __('mail.status') }}</td>
<td class="details-value">{{ __('status.' . $order['status']) }}</td>
</tr>
<tr>
<td class="details-label">{{ __('mail.payment') }}</td>
<td class="details-value">{{ __('payment_status.' . $order['payment_status']) }}</td>
</tr>
@endunless
</table>
@unless ($closed)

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

<x-mail::button :url="url('/track')" align="left">
{{ __('mail.track') }}
</x-mail::button>
@endunless
</x-mail::message>
