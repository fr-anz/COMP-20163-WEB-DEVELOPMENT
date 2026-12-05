{{--
  Root page for every Inertia screen. The SEO tags (R26) are printed here on
  the server from the page's `meta` prop, because link previews and crawlers
  read the first HTML and do not run JavaScript. Pages without meta get the
  site defaults. React's <Head> keeps the tab title current between pages.
--}}
@php
    $props = $page['props'] ?? [];
    $meta = is_array($props['meta'] ?? null) ? $props['meta'] : [];
    $appName = config('app.name');
    $title = $meta['title'] ?? $appName . ' — ' . __('meta.tagline');
    $description = $meta['description'] ?? __('meta.description');
    $canonical = url()->current();
    $image = url($meta['image'] ?? '/assets/img/og-habi.png');
@endphp
<!doctype html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title inertia>{{ $title }}</title>
    @if (!empty($meta['noindex']))
    <meta name="robots" content="noindex">
    @endif
    <meta name="description" content="{{ $description }}">
    <meta name="theme-color" content="#ffffff">
    <link rel="canonical" href="{{ $canonical }}">
    <meta property="og:site_name" content="{{ $appName }}">
    <meta property="og:type" content="{{ $meta['ogType'] ?? 'website' }}">
    <meta property="og:title" content="{{ $title }}">
    <meta property="og:description" content="{{ $description }}">
    <meta property="og:url" content="{{ $canonical }}">
    <meta property="og:image" content="{{ $image }}">
    @if (!isset($meta['image']))
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    @endif
    <meta property="og:image:alt" content="{{ $appName }} — {{ __('meta.tagline') }}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" type="image/svg+xml" href="/assets/img/favicon.svg">
    @viteReactRefresh
    {{-- The current page's own chunk is preloaded with the app, so the first paint does not
         wait for a second round trip (pages are split per screen in app.tsx). --}}
    @vite(['resources/css/app.css', 'resources/css/habi-v3.css', 'resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
    @inertiaHead
</head>
<body class="@container bg-page">
    @inertia
</body>
</html>
