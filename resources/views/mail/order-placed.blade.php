<x-mail::message>
# {{ __('mail.greeting', ['name' => $order['customer_name']]) }}

{{ __('mail.placed.intro') }}

**{{ $order['order_number'] }}**

@include('mail.partials.summary', ['order' => $order])
</x-mail::message>
