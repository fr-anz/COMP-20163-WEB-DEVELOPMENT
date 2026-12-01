{{--
  Standalone Habi error page (404, 405, 500): the shell's header and footer
  with app.css only, no database, session or scripts, so it renders even when
  the app failed to start. Never shows debug details. Words come from the
  active language (error.*, R33).
--}}
@php
    $t = \App\Support\Translator::current();
    $code = in_array($code ?? 500, [404, 405], true) ? (string) $code : '500';
    $wordmark = fn (int $size, string $color) => <<<HTML
        <span class="relative inline-flex items-baseline font-display font-bold leading-none" role="img" aria-label="Habi"
              style="font-size: {$size}px; color: var({$color}); letter-spacing: -0.035em; font-variation-settings: 'opsz' 96;">
            <span aria-hidden="true">hab</span>
            <span aria-hidden="true" class="relative">ı<img src="/assets/img/reference/wordmark-tittle.svg" alt=""
                 class="absolute left-1/2 -translate-x-1/2 max-w-none" style="width: .2em; height: .2em; top: -.02em;"></span>
        </span>
        HTML;
@endphp
<!doctype html>
<html lang="{{ $t->locale() }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $t->t('error.' . $code . '.title') }} — Habi</title>
    <meta name="description" content="{{ $t->t('error.unavailable') }}">
    <meta name="robots" content="noindex">
    <link rel="icon" type="image/svg+xml" href="/assets/img/favicon.svg">
    @vite(['resources/css/app.css'])
</head>
<body class="@container bg-page">
    <a class="skip-link" href="#main-content">{{ $t->t('shell.skip_link') }}</a>
    <header class="sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur-sm">
        <div class="mx-auto flex h-16 max-w-[1280px] items-center gap-2 px-4 @3xl:px-8">
            <a href="/" class="touch-target flex items-center gap-2 rounded-sm py-1">
                <img src="/assets/img/reference/brand-mark.svg" width="26" height="26" alt="">
                {!! $wordmark(26, '--color-text-primary') !!}
            </a>
        </div>
    </header>
    <main id="main-content" tabindex="-1">
        <div class="mx-auto max-w-[1280px] px-4 py-8 @3xl:px-8 @3xl:py-12">
            <div class="max-w-2xl">
                <h1 class="font-display text-[30px] font-bold @3xl:text-h1">{{ $t->t('error.' . $code . '.title') }}</h1>
                <p class="mt-3 text-body text-ink-2">{{ $t->t('error.' . $code . '.body') }}</p>
                <div class="mt-6 flex flex-wrap items-center gap-3">
                    <a href="/products" class="btn btn--primary">{{ $t->t('shell.browse_collection') }}</a>
                    <a href="/" class="btn btn--secondary">{{ $t->t('error.back_home') }}</a>
                </div>
            </div>
        </div>
    </main>
    <footer class="bg-brown-900 text-inverse">
        <div class="h-2.5" aria-hidden="true">
            <img src="/assets/img/reference/footer-selvedge.svg" alt="" class="block h-full w-full">
        </div>
        <div class="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-8 px-4 py-12 @3xl:px-8">
            {!! $wordmark(34, '--color-text-inverse') !!}
            <nav aria-label="{{ $t->t('shell.nav_footer') }}">
                <ul class="flex flex-wrap gap-x-6 gap-y-1 text-small">
                    <li><a href="/#craft" class="touch-link inline-block py-1.5 underline-offset-4 hover:underline">{{ $t->t('footer.weave') }}</a></li>
                    <li><a href="/products" class="touch-link inline-block py-1.5 underline-offset-4 hover:underline">{{ $t->t('nav.collection') }}</a></li>
                    <li><a href="/cart" class="touch-link inline-block py-1.5 underline-offset-4 hover:underline">{{ $t->t('shell.your_bag') }}</a></li>
                </ul>
            </nav>
        </div>
    </footer>
</body>
</html>
