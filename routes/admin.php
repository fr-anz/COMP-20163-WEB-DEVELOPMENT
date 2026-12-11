<?php

/*
 * Admin routes (R17–R23 and the PRD 2.0 admin). Everything except sign-in
 * needs a signed-in administrator; every response is marked noindex.
 */

use App\Http\Controllers\Admin\AdminCategoryController;
use App\Http\Controllers\Admin\AdminController;
use App\Http\Controllers\Admin\AdminCustomerController;
use App\Http\Controllers\Admin\AdminJournalController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminProductController;
use App\Http\Controllers\Admin\AdminWeaverController;
use App\Http\Middleware\AdminAuth;
use App\Http\Middleware\NoIndex;
use Illuminate\Support\Facades\Route;

Route::middleware(NoIndex::class)->prefix('admin')->group(function (): void {
    Route::get('/login', [AdminController::class, 'loginForm']);
    Route::post('/login', [AdminController::class, 'login']);

    Route::middleware(AdminAuth::class)->group(function (): void {
        Route::post('/logout', [AdminController::class, 'logout']);
        Route::get('/', [AdminController::class, 'dashboard']);
        Route::get('/audit', [AdminController::class, 'audit']);

        Route::controller(AdminProductController::class)->group(function (): void {
            Route::get('/products', 'index');
            Route::get('/products/new', 'createForm');
            Route::post('/products', 'create');
            Route::get('/products/{id}/edit', 'editForm');
            Route::post('/products/{id}', 'update');
            Route::get('/products/{id}/archive', 'archiveForm');
            Route::post('/products/{id}/archive', 'archive');
            Route::post('/products/{id}/restore', 'restore');
            Route::get('/products/{id}/delete', 'deleteForm');
            Route::post('/products/{id}/delete', 'delete');
            Route::post('/products/{id}/stock', 'adjust');
            Route::post('/products/{id}/approve', 'approve');
            Route::get('/products/{id}/deactivate', 'deactivateForm');
            Route::post('/products/{id}/deactivate', 'deactivate');
            Route::get('/inventory', 'inventory');
            Route::get('/inventory/{id}/adjust', 'adjustForm');
            Route::get('/inventory/{id}/review', 'review');
        });

        Route::controller(AdminOrderController::class)->group(function (): void {
            Route::get('/orders', 'index');
            Route::get('/orders/{number}', 'show');
            Route::get('/orders/{number}/cancel', 'cancelForm');
            Route::post('/orders/{number}/status', 'updateStatus');
            Route::post('/orders/{number}/cancel', 'cancel');
            Route::get('/orders/{number}/reject', 'rejectForm');
            Route::post('/orders/{number}/reject', 'reject');
            Route::get('/orders/{number}/refuse', 'refuseForm');
            Route::post('/orders/{number}/payment', 'payment');
            Route::get('/orders/{number}/proof', 'proof');
        });

        Route::controller(AdminWeaverController::class)->group(function (): void {
            Route::get('/weavers', 'index');
            Route::get('/weavers/new', 'createForm');
            Route::post('/weavers', 'create');
            Route::get('/weavers/{id}/edit', 'editForm');
            Route::post('/weavers/{id}', 'update');
            Route::get('/weavers/{id}/password', 'passwordForm');
            Route::post('/weavers/{id}/password', 'setPassword');
            Route::get('/weavers/{id}/deactivate', 'deactivateForm');
            Route::post('/weavers/{id}/deactivate', 'deactivate');
            Route::post('/weavers/{id}/reactivate', 'reactivate');
        });

        Route::controller(AdminCategoryController::class)->group(function (): void {
            Route::get('/categories', 'index');
            Route::get('/categories/new', 'createForm');
            Route::post('/categories', 'create');
            Route::get('/categories/{id}/edit', 'editForm');
            Route::post('/categories/{id}', 'update');
            Route::post('/categories/{id}/deactivate', 'deactivate');
            Route::post('/categories/{id}/reactivate', 'reactivate');
        });

        Route::get('/customers', [AdminCustomerController::class, 'index']);
        Route::get('/customers/{key}', [AdminCustomerController::class, 'show'])->where('key', '[a-f0-9]{64}');

        Route::controller(AdminJournalController::class)->group(function (): void {
            Route::get('/journal', 'index');
            Route::get('/journal/new', 'createForm');
            Route::post('/journal', 'create');
            Route::get('/journal/{id}/edit', 'editForm');
            Route::post('/journal/{id}', 'update');
            Route::post('/journal/{id}/publish', 'publish');
            Route::post('/journal/{id}/unpublish', 'unpublish');
        });
    });
});
