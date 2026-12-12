<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\OrderPaymentController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\SellerController;
use App\Http\Controllers\Api\StorefrontController;
use App\Http\Controllers\Api\UploadController;
use App\Http\Controllers\Api\VoucherController;
use Illuminate\Support\Facades\Route;

// Public health & storefront endpoints
Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => 'A SHOP API']));

Route::middleware('throttle:api')->group(function () {
    Route::get('/storefront/home', [StorefrontController::class, 'homepage']);
    Route::get('/categories', [StorefrontController::class, 'categories']);
    Route::get('/products', [StorefrontController::class, 'products']);
    Route::get('/products/{slug}', [StorefrontController::class, 'productDetail']);
    Route::get('/stores/{slug}', [StorefrontController::class, 'storeDetail']);
    Route::get('/vouchers/public', [VoucherController::class, 'publicList']);
    Route::get('/checkout/couriers', [CheckoutController::class, 'couriers']);
});

// Authentication
Route::prefix('auth')->middleware('throttle:auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

// Public Payment Gateway Webhook (verified by HMAC/SHA512 signature)
Route::post('/webhooks/qris', [OrderPaymentController::class, 'handleWebhook'])
    ->middleware('throttle:webhook');

// Authenticated routes
Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    // Common profile & notifications
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::put('/auth/password', [AuthController::class, 'changePassword']);

    Route::post('/uploads', [UploadController::class, 'store']);

    Route::get('/notifications', [CustomerController::class, 'notifications']);
    Route::post('/notifications/{id}/read', [CustomerController::class, 'markNotificationRead']);
    Route::post('/notifications/read-all', [CustomerController::class, 'markAllNotificationsRead']);

    // Cart, Wishlist, Checkout & Customer Account
    Route::get('/cart', [CartController::class, 'index']);
    Route::post('/cart/items', [CartController::class, 'store']);
    Route::put('/cart/items/{id}', [CartController::class, 'update']);
    Route::post('/cart/select-all', [CartController::class, 'toggleSelectAll']);
    Route::delete('/cart/items/{id}', [CartController::class, 'destroy']);

    Route::get('/wishlist', [CustomerController::class, 'wishlist']);
    Route::post('/wishlist/toggle', [CustomerController::class, 'toggleWishlist']);

    Route::post('/vouchers/validate', [VoucherController::class, 'validateCode']);
    Route::post('/checkout', [CheckoutController::class, 'checkout'])->middleware('throttle:checkout');

    Route::get('/customer/dashboard', [CustomerController::class, 'dashboard']);
    Route::get('/customer/addresses', [CustomerController::class, 'addresses']);
    Route::post('/customer/addresses', [CustomerController::class, 'storeAddress']);
    Route::put('/customer/addresses/{id}', [CustomerController::class, 'updateAddress']);
    Route::delete('/customer/addresses/{id}', [CustomerController::class, 'deleteAddress']);
    Route::post('/customer/refunds', [CustomerController::class, 'requestRefund']);

    Route::get('/orders', [OrderPaymentController::class, 'myOrders']);
    Route::get('/orders/{id}', [OrderPaymentController::class, 'show']);
    Route::post('/orders/{id}/confirm-received', [OrderPaymentController::class, 'confirmReceived']);
    Route::get('/transactions', [OrderPaymentController::class, 'myTransactions']);

    Route::get('/payments/{transactionId}', [OrderPaymentController::class, 'paymentStatus']);
    Route::post('/payments/{transactionId}/regenerate', [OrderPaymentController::class, 'regenerateQris']);
    Route::post('/payments/{transactionId}/sandbox-simulate', [OrderPaymentController::class, 'sandboxSimulateWebhook']);

    Route::get('/reviews/eligible', [ReviewController::class, 'eligibleItems']);
    Route::post('/reviews', [ReviewController::class, 'store']);

    // Seller-only routes
    Route::prefix('seller')->middleware('role:seller,admin')->group(function () {
        Route::get('/dashboard', [SellerController::class, 'dashboard']);
        Route::get('/products', [SellerController::class, 'products']);
        Route::post('/products', [SellerController::class, 'storeProduct']);
        Route::put('/products/{id}', [SellerController::class, 'updateProduct']);
        Route::delete('/products/{id}', [SellerController::class, 'deleteProduct']);
        Route::get('/orders', [SellerController::class, 'orders']);
        Route::post('/orders/{id}/process', [SellerController::class, 'processOrder']);
        Route::post('/orders/{id}/ship', [SellerController::class, 'shipOrder']);
        Route::get('/reviews', [SellerController::class, 'reviews']);
        Route::get('/store', [SellerController::class, 'storeProfile']);
        Route::put('/store', [SellerController::class, 'updateStoreProfile']);
    });

    // Admin-only routes
    Route::prefix('admin')->middleware('role:admin')->group(function () {
        Route::get('/dashboard', [AdminController::class, 'dashboard']);
        Route::get('/users', [AdminController::class, 'users']);
        Route::put('/users/{id}', [AdminController::class, 'updateUser']);
        Route::get('/stores', [AdminController::class, 'stores']);
        Route::post('/stores/{id}/verify', [AdminController::class, 'verifyStore']);
        Route::get('/products', [AdminController::class, 'products']);
        Route::put('/products/{id}', [AdminController::class, 'toggleProductStatus']);
        Route::delete('/products/{id}', [AdminController::class, 'deleteProduct']);
        Route::get('/categories', [AdminController::class, 'categories']);
        Route::post('/categories', [AdminController::class, 'storeCategory']);
        Route::put('/categories/{id}', [AdminController::class, 'updateCategory']);
        Route::delete('/categories/{id}', [AdminController::class, 'deleteCategory']);
        Route::get('/orders', [AdminController::class, 'orders']);
        Route::put('/orders/{id}/status', [AdminController::class, 'updateOrderStatus']);
        Route::get('/payments', [AdminController::class, 'payments']);
        Route::post('/refunds/{id}/process', [AdminController::class, 'processRefund']);
        Route::get('/vouchers', [AdminController::class, 'vouchers']);
        Route::post('/vouchers', [AdminController::class, 'storeVoucher']);
        Route::put('/vouchers/{id}', [AdminController::class, 'updateVoucher']);
        Route::delete('/vouchers/{id}', [AdminController::class, 'deleteVoucher']);
        Route::get('/reports/sales', [AdminController::class, 'salesReport']);
        Route::get('/audit-logs', [AdminController::class, 'auditLogs']);
        Route::get('/settings', [AdminController::class, 'settings']);
        Route::put('/settings', [AdminController::class, 'updateSettings']);
    });
});
