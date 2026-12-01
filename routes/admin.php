<?php

/*
 * Admin routes (R17–R23, PRD 2.0 admin). The controllers are the Slim app's,
 * run through PsrAction; everything except sign-in needs AdminAuth.
 */

use App\Http\Controllers\Admin\AdminCategoryController as Categories;
use App\Http\Controllers\Admin\AdminController as Admin;
use App\Http\Controllers\Admin\AdminCustomerController as Customers;
use App\Http\Controllers\Admin\AdminJournalController as Journal;
use App\Http\Controllers\Admin\AdminOrderController as Orders;
use App\Http\Controllers\Admin\AdminProductController as Products;
use App\Http\Controllers\Admin\AdminWeaverController as Weavers;
use App\Http\Middleware\AdminAuth;
use App\Http\Staff\PsrAction;
use Illuminate\Support\Facades\Route;

Route::get('/admin/login', PsrAction::to(Admin::class, 'loginForm'));
Route::post('/admin/login', PsrAction::to(Admin::class, 'login'));

Route::middleware(AdminAuth::class)->group(function (): void {
    $routes = [
        ['POST', '/admin/logout', Admin::class, 'logout'],
        ['GET', '/admin', Admin::class, 'dashboard'],
        ['GET', '/admin/audit', Admin::class, 'audit'],

        ['GET', '/admin/products', Products::class, 'index'],
        ['GET', '/admin/products/new', Products::class, 'createForm'],
        ['POST', '/admin/products', Products::class, 'create'],
        ['GET', '/admin/products/{id}/edit', Products::class, 'editForm'],
        ['POST', '/admin/products/{id}', Products::class, 'update'],
        ['GET', '/admin/products/{id}/archive', Products::class, 'archiveForm'],
        ['POST', '/admin/products/{id}/archive', Products::class, 'archive'],
        ['POST', '/admin/products/{id}/restore', Products::class, 'restore'],
        ['POST', '/admin/products/{id}/stock', Products::class, 'adjust'],
        ['POST', '/admin/products/{id}/approve', Products::class, 'approve'],
        ['GET', '/admin/products/{id}/deactivate', Products::class, 'deactivateForm'],
        ['POST', '/admin/products/{id}/deactivate', Products::class, 'deactivate'],
        ['GET', '/admin/inventory', Products::class, 'inventory'],
        ['GET', '/admin/inventory/{id}/adjust', Products::class, 'adjustForm'],
        ['GET', '/admin/inventory/{id}/review', Products::class, 'review'],

        ['GET', '/admin/orders', Orders::class, 'index'],
        ['GET', '/admin/orders/{number}', Orders::class, 'show'],
        ['GET', '/admin/orders/{number}/cancel', Orders::class, 'cancelForm'],
        ['POST', '/admin/orders/{number}/status', Orders::class, 'updateStatus'],
        ['POST', '/admin/orders/{number}/cancel', Orders::class, 'cancel'],
        ['GET', '/admin/orders/{number}/reject', Orders::class, 'rejectForm'],
        ['POST', '/admin/orders/{number}/reject', Orders::class, 'reject'],
        ['GET', '/admin/orders/{number}/refuse', Orders::class, 'refuseForm'],
        ['POST', '/admin/orders/{number}/payment', Orders::class, 'payment'],
        ['GET', '/admin/orders/{number}/proof', Orders::class, 'proof'],

        ['GET', '/admin/weavers', Weavers::class, 'index'],
        ['GET', '/admin/weavers/new', Weavers::class, 'createForm'],
        ['POST', '/admin/weavers', Weavers::class, 'create'],
        ['GET', '/admin/weavers/{id}/edit', Weavers::class, 'editForm'],
        ['POST', '/admin/weavers/{id}', Weavers::class, 'update'],
        ['GET', '/admin/weavers/{id}/password', Weavers::class, 'passwordForm'],
        ['POST', '/admin/weavers/{id}/password', Weavers::class, 'setPassword'],
        ['GET', '/admin/weavers/{id}/deactivate', Weavers::class, 'deactivateForm'],
        ['POST', '/admin/weavers/{id}/deactivate', Weavers::class, 'deactivate'],
        ['POST', '/admin/weavers/{id}/reactivate', Weavers::class, 'reactivate'],

        ['GET', '/admin/categories', Categories::class, 'index'],
        ['GET', '/admin/categories/new', Categories::class, 'createForm'],
        ['POST', '/admin/categories', Categories::class, 'create'],
        ['GET', '/admin/categories/{id}/edit', Categories::class, 'editForm'],
        ['POST', '/admin/categories/{id}', Categories::class, 'update'],
        ['POST', '/admin/categories/{id}/deactivate', Categories::class, 'deactivate'],
        ['POST', '/admin/categories/{id}/reactivate', Categories::class, 'reactivate'],

        ['GET', '/admin/customers', Customers::class, 'index'],
        ['GET', '/admin/customers/{key}', Customers::class, 'show'],

        ['GET', '/admin/journal', Journal::class, 'index'],
        ['GET', '/admin/journal/new', Journal::class, 'createForm'],
        ['POST', '/admin/journal', Journal::class, 'create'],
        ['GET', '/admin/journal/{id}/edit', Journal::class, 'editForm'],
        ['POST', '/admin/journal/{id}', Journal::class, 'update'],
        ['POST', '/admin/journal/{id}/publish', Journal::class, 'publish'],
        ['POST', '/admin/journal/{id}/unpublish', Journal::class, 'unpublish'],
    ];

    foreach ($routes as [$method, $uri, $controller, $action]) {
        Route::match([$method], $uri, PsrAction::to($controller, $action))
            ->where(['id' => '[0-9]+', 'key' => '[a-f0-9]{64}']);
    }
});
