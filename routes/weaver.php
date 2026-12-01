<?php

/*
 * Weaver account routes (R34–R37). Everything except sign-in needs an
 * active weaver; every response is marked noindex.
 */

use App\Http\Controllers\Weaver\WeaverController;
use App\Http\Controllers\Weaver\WeaverProductController;
use App\Http\Middleware\NoIndex;
use App\Http\Middleware\WeaverAuth;
use Illuminate\Support\Facades\Route;

Route::middleware(NoIndex::class)->prefix('weaver')->group(function (): void {
    Route::get('/login', [WeaverController::class, 'loginForm']);
    Route::post('/login', [WeaverController::class, 'login']);

    Route::middleware(WeaverAuth::class)->group(function (): void {
        Route::controller(WeaverController::class)->group(function (): void {
            Route::post('/logout', 'logout');
            Route::get('/', 'dashboard');
            Route::get('/profile', 'profileForm');
            Route::post('/profile', 'saveProfile');
            Route::get('/orders', 'orders');
            Route::get('/orders/{number}', 'order');
            Route::get('/earnings', 'earnings');
        });

        Route::controller(WeaverProductController::class)->group(function (): void {
            Route::get('/products', 'index');
            Route::get('/products/new', 'createForm');
            Route::post('/products', 'create');
            Route::get('/products/{id}/edit', 'editForm');
            Route::post('/products/{id}', 'update');
            Route::get('/products/{id}/archive', 'archiveForm');
            Route::post('/products/{id}/archive', 'archive');
            Route::post('/products/{id}/availability', 'availability');
            Route::post('/products/{id}/stock', 'adjust');
            Route::get('/stock', 'stockList');
            Route::get('/stock/{id}/adjust', 'adjustForm');
            Route::get('/stock/{id}/review', 'review');
        });
    });
});
