<x-mail::message>
# {{ __('mail.greeting', ['name' => $order['customer_name']]) }}

**{{ $line }}**

{{ $explanation }}

@if ($reason)
{{ __('mail.reason', ['reason' => $reason]) }}
@endif

@include('mail.partials.summary', ['order' => $order])
</x-mail::message>
