<?php

use App\Http\Controllers\JournalController;
use App\Http\Controllers\LanguageController;
use App\Http\Controllers\StorefrontController;
use App\Http\Controllers\UploadController;
use App\Http\Controllers\WeaversController;
use Illuminate\Support\Facades\Route;

Route::post('/lang', LanguageController::class);

// Storefront (R1–R6, R29–R31)
Route::get('/', [StorefrontController::class, 'home']);
Route::get('/products', [StorefrontController::class, 'products']);
Route::get('/product/{slug}', [StorefrontController::class, 'product']);
Route::get('/weavers', [WeaversController::class, 'index']);
Route::get('/weavers/{slug}', [WeaversController::class, 'show']);
Route::get('/journal', [JournalController::class, 'index']);
Route::get('/journal/{slug}', [JournalController::class, 'show']);
Route::get('/api/product/{slug}/stock', [StorefrontController::class, 'stock']);
Route::get('/api/product/{slug}/3d', [StorefrontController::class, 'config3d']);
Route::get('/uploads/{name}', UploadController::class)->where('name', '[A-Za-z0-9._-]+');

Route::fallback(fn () => abort(404));
