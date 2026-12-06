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
    $component = $page['component'];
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
    @if ($component === 'Home' && !\Illuminate\Support\Facades\Vite::isRunningHot())
    {{-- The page renders in the browser, so its images are only found once the app script has
         run. The faint checker behind the page is the home page's largest paint; starting it
         with the HTML cut that paint from ~1.9 s to ~1.5 s on a 4G phone. Preloading the fonts
         or the hero bag as well was measured and only delayed the first paint. Built assets
         only: under the Vite dev server the CSS arrives later and the preload would sit unused. --}}
    <link rel="preload" as="image" href="/assets/img/v3/bayong-checker.webp">
    @endif
    @viteReactRefresh
    {{-- The current page's own chunk is preloaded with the app, so the first paint does not
         wait for a second round trip (pages are split per screen in app.tsx). --}}
    @vite(['resources/css/app.css', 'resources/css/habi-v3.css', 'resources/js/app.tsx', "resources/js/Pages/{$component}.tsx"])
    @inertiaHead
</head>
<body class="@container bg-page">
    @inertia
</body>
</html>
