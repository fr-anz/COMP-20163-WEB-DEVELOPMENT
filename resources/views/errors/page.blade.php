{{--
  Standalone Habi error page (404, 405, 500) in the v3 look: the storefront
  header and woven footer with the stylesheets only, no database, session or
  scripts, so it renders even when the app failed to start. Never shows debug
  details. Words come from the active language (error.*, R33).
--}}
@php
    $code = in_array($code ?? 500, [404, 405], true) ? (string) $code : '500';
    $nav = [
        ['/', __('nav.discover')],
        ['/weavers', __('nav.meet_weavers')],
        ['/products', __('nav.collection')],
        ['/journal', __('nav.heritage_journal')],
        ['/track', __('nav.track')],
    ];
@endphp
<!doctype html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ __('error.' . $code . '.title') }} — Habi</title>
    <meta name="description" content="{{ __('error.unavailable') }}">
    <meta name="robots" content="noindex">
    <link rel="icon" type="image/svg+xml" href="/assets/img/favicon.svg">
    @vite(['resources/css/app.css', 'resources/css/habi-v3.css'])
</head>
<body class="@container bg-page">
    <a class="skip-link" href="#main-content">{{ __('shell.skip_link') }}</a>
    <header class="v3 v3-header v3-header--bar">
        <div class="v3-header__bar">
            <a href="/" class="v3-brand" aria-label="Habi">
                <img class="v3-brand__mark" src="/assets/img/v3/brand-mark.svg" width="38" height="38" alt="">
                <span class="v3-brand__name" aria-hidden="true">Habi</span>
            </a>
            <nav aria-label="{{ __('shell.nav_main') }}" class="v3-nav">
                <ul>
                    @foreach ($nav as [$href, $label])
                        <li><a href="{{ $href }}">{{ $label }}</a></li>
                    @endforeach
                </ul>
            </nav>
        </div>
    </header>
    <main id="main-content" tabindex="-1" class="v3 v3-page v3-error-page">
        <div class="v3-error">
            <p class="v3-error__code v3-gradient-text" aria-hidden="true">{{ $code }}</p>
            <h1 class="v3-error__title">{{ __('error.' . $code . '.title') }}</h1>
            <p class="v3-error__body">{{ __('error.' . $code . '.body') }}</p>
            <div class="v3-intro__actions" style="justify-content: center">
                <a href="/products" class="v3-pill v3-pill--sm">{{ __('shell.browse_collection') }}</a>
                <a href="/" class="v3-pill v3-pill--sm v3-pill--light">{{ __('error.back_home') }}</a>
            </div>
        </div>
    </main>
    <footer class="v3 v3-footer">
        <img class="v3-footer__weave" src="/assets/img/v3/footer-weave-band.webp" alt="" aria-hidden="true" decoding="async">
        <a href="/" class="v3-footer__plaque" aria-label="Habi">
            <img src="/assets/img/v3/brand-mark-lg.svg" width="70" height="70" alt="">
            <span aria-hidden="true">Habi</span>
        </a>
    </footer>
</body>
</html>
