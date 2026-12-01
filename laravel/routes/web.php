<?php

use App\Http\Controllers\LanguageController;
use App\Support\Meta;
use App\Support\Translator;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::post('/lang', LanguageController::class);

Route::get('/', fn () => Inertia::render('Home', [
    'meta' => Meta::page(config('app.name') . ' — ' . Translator::translate('home.title'), Translator::translate('home.description'), full: true),
]));

Route::fallback(fn () => abort(404));
