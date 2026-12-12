<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Shipment;
use App\Models\Voucher;
use App\Models\VoucherUsage;
use App\Services\AuditService;
use App\Services\NotificationService;
use App\Services\Qris\QrisGatewayFactory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CheckoutController extends Controller
{
    public const COURIERS = [
        'jne' => ['name' => 'JNE Reguler', 'base_cost' => 12000, 'per_kg' => 6000, 'eta' => '2-3 hari'],
        'jnt' => ['name' => 'J&T Express', 'base_cost' => 13500, 'per_kg' => 6500, 'eta' => '1-3 hari'],
        'sicepat' => ['name' => 'SiCepat BEST', 'base_cost' => 15000, 'per_kg' => 7000, 'eta' => '1-2 hari'],
        'anteraja' => ['name' => 'AnterAja Reguler', 'base_cost' => 11000, 'per_kg' => 5500, 'eta' => '2-4 hari'],
    ];

    public function couriers(): JsonResponse
    {
        $list = collect(self::COURIERS)->map(fn ($v, $k) => ['code' => $k, ...$v])->values();

        return response()->json(['couriers' => $list]);
    }

    public function checkout(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'recipient_name' => ['required', 'string', 'max:120'],
            'recipient_phone' => ['required', 'string', 'max:30'],
            'shipping_address' => ['required', 'string', 'max:500'],
            'shipping_city' => ['required', 'string', 'max:100'],
            'shipping_postal_code' => ['required', 'string', 'max:20'],
            'courier_code' => ['required', Rule::in(array_keys(self::COURIERS))],
            'voucher_code' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:500'],
            'payment_method' => ['required', Rule::in(['QRIS'])],
            'buy_now' => ['nullable', 'array'],
            'buy_now.product_id' => ['required_with:buy_now', 'integer', 'exists:products,id'],
            'buy_now.product_variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'buy_now.quantity' => ['required_with:buy_now', 'integer', 'min:1', 'max:99'],
        ]);

        $user = $request->user();
        $courier = self::COURIERS[$validated['courier_code']];

        try {
            $result = DB::transaction(function () use ($validated, $user, $courier, $request) {
                $checkoutItems = collect();
                $cartItemIdsToDelete = [];

                if (! empty($validated['buy_now'])) {
                    $bn = $validated['buy_now'];
                    $checkoutItems->push([
                        'product_id' => (int) $bn['product_id'],
                        'product_variant_id' => isset($bn['product_variant_id']) ? (int) $bn['product_variant_id'] : null,
                        'quantity' => (int) $bn['quantity'],
                    ]);
                } else {
                    $cart = Cart::where('user_id', $user->id)->first();
                    if (! $cart) {
                        abort(422, 'Keranjang Anda kosong.');
                    }

                    $cartItems = CartItem::where('cart_id', $cart->id)
                        ->where('is_selected', true)
                        ->get();

                    if ($cartItems->isEmpty()) {
                        abort(422, 'Pilih minimal satu produk di keranjang untuk checkout.');
                    }

                    foreach ($cartItems as $ci) {
                        $cartItemIdsToDelete[] = $ci->id;
                        $checkoutItems->push([
                            'product_id' => $ci->product_id,
                            'product_variant_id' => $ci->product_variant_id,
                            'quantity' => $ci->quantity,
                        ]);
                    }
                }

                // Lock products & variants in PostgreSQL to guarantee accurate stock and prevent negative stock
                $resolvedLines = [];
                foreach ($checkoutItems as $line) {
                    $product = Product::with(['images', 'sellerStore'])
                        ->where('id', $line['product_id'])
                        ->lockForUpdate()
                        ->firstOrFail();

                    if (! $product->is_active || ! $product->sellerStore->is_active) {
                        abort(422, "Produk {$product->name} sedang tidak tersedia.");
                    }

                    $variant = null;
                    if ($line['product_variant_id'] !== null) {
                        $variant = ProductVariant::where('id', $line['product_variant_id'])
                            ->where('product_id', $product->id)
                            ->where('is_active', true)
                            ->lockForUpdate()
                            ->first();

                        if (! $variant) {
                            abort(422, "Variasi untuk produk {$product->name} tidak valid.");
                        }

                        if ($variant->stock < $line['quantity']) {
                            abort(422, "Stok variasi produk {$product->name} tidak mencukupi (tersedia {$variant->stock}).");
                        }
                    }

                    if ($product->stock < $line['quantity']) {
                        abort(422, "Stok produk {$product->name} tidak mencukupi (tersedia {$product->stock}).");
                    }

                    $unitPrice = $variant?->price_override ?? $product->price;
                    $discountPrice = ($variant?->price_override === null && $product->discount_price !== null && $product->discount_price < $product->price)
                        ? $product->discount_price
                        : null;
                    $finalUnitPrice = $discountPrice ?? $unitPrice;
                    $lineSubtotal = round($finalUnitPrice * $line['quantity'], 2);

                    // Decrement stock safely
                    $product->decrement('stock', $line['quantity']);
                    if ($variant) {
                        $variant->decrement('stock', $line['quantity']);
                    }

                    $resolvedLines[] = [
                        'product' => $product,
                        'variant' => $variant,
                        'quantity' => $line['quantity'],
                        'unit_price' => (float) $unitPrice,
                        'discount_price' => $discountPrice !== null ? (float) $discountPrice : null,
                        'final_unit_price' => (float) $finalUnitPrice,
                        'subtotal' => $lineSubtotal,
                        'weight_grams' => $product->weight_grams * $line['quantity'],
                    ];
                }

                $grandSubtotal = (float) collect($resolvedLines)->sum('subtotal');

                // Validate & compute voucher discount
                $voucher = null;
                $totalDiscount = 0.0;

                if (! empty($validated['voucher_code'])) {
                    $voucher = Voucher::whereRaw('UPPER(code) = ?', [strtoupper(trim($validated['voucher_code']))])
                        ->where('is_active', true)
                        ->lockForUpdate()
                        ->first();

                    if (! $voucher) {
                        abort(422, 'Kode voucher tidak valid.');
                    }
                    if ($voucher->starts_at && $voucher->starts_at->isFuture()) {
                        abort(422, 'Voucher belum berlaku.');
                    }
                    if ($voucher->expires_at && $voucher->expires_at->isPast()) {
                        abort(422, 'Voucher sudah kedaluwarsa.');
                    }
                    if ($voucher->usage_limit !== null && $voucher->used_count >= $voucher->usage_limit) {
                        abort(422, 'Kuota voucher telah habis.');
                    }
                    $usedByUser = VoucherUsage::where('voucher_id', $voucher->id)
                        ->where('user_id', $user->id)
                        ->count();
                    if ($usedByUser >= $voucher->per_user_limit) {
                        abort(422, 'Batas penggunaan voucher untuk akun Anda sudah habis.');
                    }
                    if ($grandSubtotal < $voucher->min_purchase) {
                        abort(422, 'Subtotal belum memenuhi minimal pembelian voucher.');
                    }

                    $totalDiscount = VoucherController::calculateDiscount($voucher, $grandSubtotal);
                }

                $checkoutGroup = 'CHK-'.now()->format('YmdHis').'-'.Str::upper(Str::random(6));
                $groupedByStore = collect($resolvedLines)->groupBy(fn ($line) => $line['product']->seller_store_id);

                $createdOrders = [];
                $remainingDiscount = $totalDiscount;
                $storeCount = $groupedByStore->count();
                $storeIndex = 0;

                foreach ($groupedByStore as $storeId => $storeLines) {
                    $storeIndex++;
                    $storeSubtotal = (float) $storeLines->sum('subtotal');
                    $totalWeightKg = max(1, (int) ceil($storeLines->sum('weight_grams') / 1000));
                    $shippingCost = (float) ($courier['base_cost'] + (($totalWeightKg - 1) * $courier['per_kg']));

                    if ($storeIndex === $storeCount) {
                        $orderDiscount = round($remainingDiscount, 2);
                    } else {
                        $ratio = $grandSubtotal > 0 ? ($storeSubtotal / $grandSubtotal) : 0;
                        $orderDiscount = round($totalDiscount * $ratio, 2);
                        $remainingDiscount -= $orderDiscount;
                    }

                    $orderTotal = max(0, round($storeSubtotal + $shippingCost - $orderDiscount, 2));

                    $order = Order::create([
                        'order_number' => 'ASH-'.now()->format('Ymd').'-'.Str::upper(Str::random(6)),
                        'checkout_group' => $checkoutGroup,
                        'user_id' => $user->id,
                        'seller_store_id' => $storeId,
                        'voucher_id' => $voucher?->id,
                        'recipient_name' => $validated['recipient_name'],
                        'recipient_phone' => $validated['recipient_phone'],
                        'shipping_address' => $validated['shipping_address'],
                        'shipping_city' => $validated['shipping_city'],
                        'shipping_postal_code' => $validated['shipping_postal_code'],
                        'courier_code' => $validated['courier_code'],
                        'courier_service' => $courier['name'],
                        'shipping_cost' => $shippingCost,
                        'subtotal' => $storeSubtotal,
                        'discount_amount' => $orderDiscount,
                        'total_amount' => $orderTotal,
                        'status' => 'pending_payment',
                        'notes' => $validated['notes'] ?? null,
                    ]);

                    foreach ($storeLines as $line) {
                        $product = $line['product'];
                        $variant = $line['variant'];
                        $variantName = $variant
                            ? trim(collect([$variant->size, $variant->color])->filter()->implode(' / '))
                            : null;

                        OrderItem::create([
                            'order_id' => $order->id,
                            'product_id' => $product->id,
                            'product_variant_id' => $variant?->id,
                            'product_name' => $product->name,
                            'product_image' => $variant?->image_url ?? $product->primary_image,
                            'variant_name' => $variantName,
                            'unit_price' => $line['unit_price'],
                            'discount_price' => $line['discount_price'],
                            'final_unit_price' => $line['final_unit_price'],
                            'quantity' => $line['quantity'],
                            'subtotal' => $line['subtotal'],
                        ]);
                    }

                    Shipment::create([
                        'order_id' => $order->id,
                        'courier_code' => $validated['courier_code'],
                        'courier_service' => $courier['name'],
                        'shipping_cost' => $shippingCost,
                        'status' => 'pending',
                        'tracking_history' => [
                            [
                                'status' => 'pending',
                                'title' => 'Pesanan dibuat',
                                'description' => 'Menunggu konfirmasi pembayaran QRIS.',
                                'timestamp' => now()->toIso8601String(),
                            ],
                        ],
                    ]);

                    if ($voucher && $orderDiscount > 0) {
                        VoucherUsage::create([
                            'voucher_id' => $voucher->id,
                            'user_id' => $user->id,
                            'order_id' => $order->id,
                            'discount_amount' => $orderDiscount,
                            'used_at' => now(),
                        ]);
                    }

                    $createdOrders[] = $order;
                }

                if ($voucher) {
                    $voucher->increment('used_count');
                }

                $grandTotalAmount = (float) collect($createdOrders)->sum('total_amount');
                $primaryOrder = $createdOrders[0];

                $gateway = QrisGatewayFactory::make();
                $expiryMinutes = (int) config('qris.expiry_minutes', 15);
                $transactionId = 'QRIS-'.now()->format('YmdHis').'-'.Str::upper(Str::random(6));

                $payment = new Payment([
                    'order_id' => $primaryOrder->id,
                    'checkout_group' => $checkoutGroup,
                    'user_id' => $user->id,
                    'transaction_id' => $transactionId,
                    'gateway_provider' => $gateway->providerName(),
                    'is_sandbox' => $gateway->isSandbox(),
                    'payment_method' => 'QRIS',
                    'amount' => $grandTotalAmount,
                    'status' => 'PENDING',
                    'qris_payload' => '',
                    'expires_at' => now()->addMinutes($expiryMinutes),
                ]);

                $qrisData = $gateway->createDynamicQris($payment, $user->name, $user->email);
                $payment->qris_payload = $qrisData['qris_payload'];
                $payment->qris_image_url = $qrisData['qris_image_url'];
                $payment->gateway_reference = $qrisData['gateway_reference'];
                $payment->raw_response = $qrisData['raw_response'];
                $payment->save();

                if (! empty($cartItemIdsToDelete)) {
                    CartItem::whereIn('id', $cartItemIdsToDelete)->delete();
                }

                NotificationService::notify(
                    $user->id,
                    'order_created',
                    'Menunggu Pembayaran QRIS',
                    "Pesanan {$primaryOrder->order_number} berhasil dibuat. Selesaikan pembayaran QRIS sebesar Rp ".number_format($grandTotalAmount, 0, ',', '.'),
                    ['order_id' => $primaryOrder->id, 'transaction_id' => $payment->transaction_id]
                );

                AuditService::log(
                    $user->id,
                    'checkout.created',
                    'Payment',
                    $payment->id,
                    null,
                    ['checkout_group' => $checkoutGroup, 'amount' => $grandTotalAmount],
                    null,
                    $request
                );

                return [
                    'orders' => (new \Illuminate\Database\Eloquent\Collection($createdOrders))->load(['items', 'sellerStore', 'shipment']),
                    'payment' => $payment,
                ];
            });

            return response()->json([
                'message' => 'Checkout berhasil! Silakan selesaikan pembayaran QRIS.',
                ...$result,
            ], 201);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getStatusCode());
        }
    }
}
