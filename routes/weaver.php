<?php

/*
 * Weaver account routes (R34–R37). The controllers are the Slim app's, run
 * through PsrAction; everything except sign-in needs an active weaver.
 */

use App\Http\Controllers\Weaver\WeaverController as Account;
use App\Http\Controllers\Weaver\WeaverProductController as Products;
use App\Http\Middleware\WeaverAuth;
use App\Http\Staff\PsrAction;
use Illuminate\Support\Facades\Route;

Route::get('/weaver/login', PsrAction::to(Account::class, 'loginForm'));
Route::post('/weaver/login', PsrAction::to(Account::class, 'login'));

Route::middleware(WeaverAuth::class)->group(function (): void {
    $routes = [
        ['POST', '/weaver/logout', Account::class, 'logout'],
        ['GET', '/weaver', Account::class, 'dashboard'],
        ['GET', '/weaver/profile', Account::class, 'profileForm'],
        ['POST', '/weaver/profile', Account::class, 'saveProfile'],
        ['GET', '/weaver/products', Products::class, 'index'],
        ['GET', '/weaver/products/new', Products::class, 'createForm'],
        ['POST', '/weaver/products', Products::class, 'create'],
        ['GET', '/weaver/products/{id}/edit', Products::class, 'editForm'],
        ['POST', '/weaver/products/{id}', Products::class, 'update'],
        ['GET', '/weaver/products/{id}/archive', Products::class, 'archiveForm'],
        ['POST', '/weaver/products/{id}/archive', Products::class, 'archive'],
        ['POST', '/weaver/products/{id}/availability', Products::class, 'availability'],
        ['POST', '/weaver/products/{id}/stock', Products::class, 'adjust'],
        ['GET', '/weaver/stock', Products::class, 'stockList'],
        ['GET', '/weaver/stock/{id}/adjust', Products::class, 'adjustForm'],
        ['GET', '/weaver/stock/{id}/review', Products::class, 'review'],
        ['GET', '/weaver/orders', Account::class, 'orders'],
        ['GET', '/weaver/orders/{number}', Account::class, 'order'],
        ['GET', '/weaver/earnings', Account::class, 'earnings'],
    ];

    foreach ($routes as [$method, $uri, $controller, $action]) {
        Route::match([$method], $uri, PsrAction::to($controller, $action))->where('id', '[0-9]+');
    }
});
