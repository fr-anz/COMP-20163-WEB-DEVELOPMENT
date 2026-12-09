<?php

use App\Http\Controllers\BagModelController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\JournalController;
use App\Http\Controllers\LanguageController;
use App\Http\Controllers\StorefrontController;
use App\Http\Controllers\TrackController;
use App\Http\Controllers\UploadController;
use App\Http\Controllers\WeaversController;
use Illuminate\Support\Facades\Route;
use Spatie\ResponseCache\Middlewares\CacheResponse;

Route::post('/lang', LanguageController::class);

// Storefront (R1–R6, R29–R31). A first HTML load may come from the full-page
// cache (StorefrontCacheProfile decides when that is safe).
Route::middleware(CacheResponse::class)->group(function (): void {
    Route::get('/', [StorefrontController::class, 'home']);
    Route::get('/products', [StorefrontController::class, 'products']);
    Route::get('/product/{slug}', [StorefrontController::class, 'product']);
    Route::get('/weavers', [WeaversController::class, 'index']);
    Route::get('/weavers/{slug}', [WeaversController::class, 'show']);
    Route::get('/journal', [JournalController::class, 'index']);
    Route::get('/journal/{slug}', [JournalController::class, 'show']);
});
Route::get('/api/product/{slug}/stock', [StorefrontController::class, 'stock']);
Route::get('/api/product/{slug}/3d', [StorefrontController::class, 'config3d']);
Route::get('/models/{slug}.glb', BagModelController::class)->where('slug', '[a-z0-9]+(?:-[a-z0-9]+)*');
Route::get('/uploads/{name}', UploadController::class)->where('name', '[A-Za-z0-9._-]+');

// Cart, checkout, order and tracking (R7–R16)
Route::get('/cart', [CartController::class, 'show']);
Route::post('/cart/add', [CartController::class, 'add']);
Route::post('/cart/update', [CartController::class, 'update']);
Route::post('/cart/remove', [CartController::class, 'remove']);
Route::get('/checkout', [CheckoutController::class, 'shipping']);
Route::post('/checkout/shipping', [CheckoutController::class, 'saveShipping']);
Route::get('/checkout/payment', [CheckoutController::class, 'payment']);
Route::post('/checkout/payment', [CheckoutController::class, 'submitPayment']);
Route::post('/api/payment/simulate', [CheckoutController::class, 'simulate']);
Route::get('/checkout/review', [CheckoutController::class, 'review']);
Route::post('/checkout/place', [CheckoutController::class, 'place']);
Route::get('/order/{orderNumber}', [CheckoutController::class, 'confirmation']);
Route::get('/track', [TrackController::class, 'form']);
Route::post('/track', [TrackController::class, 'lookup']);

// Shop chatbot (R45)
Route::post('/api/chat', [ChatController::class, 'ask'])->middleware('throttle:chat');
Route::post('/api/chat/reset', [ChatController::class, 'reset']);

require __DIR__ . '/admin.php';
require __DIR__ . '/weaver.php';

Route::fallback(fn () => abort(404));
