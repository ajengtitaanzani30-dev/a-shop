<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Models\PaymentWebhook;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\AuditService;
use App\Services\NotificationService;
use App\Services\Qris\QrisGatewayFactory;
use App\Services\Qris\SandboxMockQrisAdapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class OrderPaymentController extends Controller
{
    public function myOrders(Request $request): JsonResponse
    {
        $query = Order::with(['items', 'sellerStore', 'shipment', 'payment'])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at');

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return response()->json($query->paginate(10));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $order = Order::with(['items.review', 'sellerStore', 'shipment', 'voucher'])
            ->findOrFail($id);

        $isOwner = $order->user_id === $user->id;
        $isSeller = $user->role === 'seller' && $user->sellerStore?->id === $order->seller_store_id;
        $isAdmin = $user->role === 'admin';

        if (! $isOwner && ! $isSeller && ! $isAdmin) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke pesanan ini.'], 403);
        }

        $payment = Payment::where('checkout_group', $order->checkout_group)
            ->orderByDesc('id')
            ->first();

        return response()->json([
            'order' => $order,
            'payment' => $payment,
        ]);
    }

    public function confirmReceived(Request $request, int $id): JsonResponse
    {
        $order = Order::with('shipment')
            ->where('id', $id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        if (! in_array($order->status, ['shipped', 'delivered'], true)) {
            return response()->json(['message' => 'Pesanan belum dikirim sehingga belum dapat diselesaikan.'], 422);
        }

        DB::transaction(function () use ($order) {
            $order->update([
                'status' => 'completed',
                'completed_at' => now(),
            ]);

            if ($order->shipment) {
                $history = $order->shipment->tracking_history ?? [];
                $history[] = [
                    'status' => 'delivered',
                    'title' => 'Pesanan diterima pembeli',
                    'description' => 'Pembeli telah mengonfirmasi penerimaan barang.',
                    'timestamp' => now()->toIso8601String(),
                ];

                $order->shipment->update([
                    'status' => 'delivered',
                    'delivered_at' => $order->shipment->delivered_at ?? now(),
                    'tracking_history' => $history,
                ]);
            }
        });

        NotificationService::notify(
            $order->sellerStore->user_id,
            'order_completed',
            'Pesanan Selesai',
            "Pesanan {$order->order_number} telah diterima dan diselesaikan oleh pembeli.",
            ['order_id' => $order->id]
        );

        AuditService::log($request->user()->id, 'order.completed', 'Order', $order->id, null, ['status' => 'completed'], null, $request);

        return response()->json([
            'message' => 'Pesanan selesai! Anda sekarang dapat memberikan ulasan produk.',
            'order' => $order->fresh(['items', 'shipment', 'sellerStore']),
        ]);
    }

    public function myTransactions(Request $request): JsonResponse
    {
        $payments = Payment::with(['order.sellerStore'])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->paginate(15);

        return response()->json($payments);
    }

    public function paymentStatus(Request $request, string $transactionId): JsonResponse
    {
        $user = $request->user();
        $payment = Payment::where('transaction_id', $transactionId)->firstOrFail();

        if ($payment->user_id !== $user->id && $user->role !== 'admin') {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        // Automatically expire overdue PENDING QRIS and restore inventory
        if ($payment->status === 'PENDING' && $payment->expires_at->isPast()) {
            $payment = DB::transaction(function () use ($payment) {
                $locked = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
                if ($locked->status === 'PENDING' && $locked->expires_at->isPast()) {
                    $this->applyPaymentTransition($locked, 'EXPIRED');
                }

                return $locked->fresh();
            });
        }

        $orders = Order::with(['items', 'sellerStore', 'shipment'])
            ->where('checkout_group', $payment->checkout_group)
            ->get();

        return response()->json([
            'payment' => $payment,
            'orders' => $orders,
            'server_time' => now()->toIso8601String(),
        ]);
    }

    public function regenerateQris(Request $request, string $transactionId): JsonResponse
    {
        $user = $request->user();
        $oldPayment = Payment::where('transaction_id', $transactionId)
            ->where('user_id', $user->id)
            ->firstOrFail();

        if ($oldPayment->status === 'PAID') {
            return response()->json(['message' => 'Pembayaran ini sudah lunas.'], 422);
        }

        if ($oldPayment->status === 'PENDING' && $oldPayment->expires_at->isFuture()) {
            return response()->json([
                'message' => 'QRIS masih aktif.',
                'payment' => $oldPayment,
            ]);
        }

        try {
            $newPayment = DB::transaction(function () use ($oldPayment, $user, $request) {
                $orders = Order::with('items')
                    ->where('checkout_group', $oldPayment->checkout_group)
                    ->lockForUpdate()
                    ->get();

                if ($orders->isEmpty()) {
                    abort(404, 'Pesanan tidak ditemukan.');
                }

                // Re-reserve stock if the previous payment had expired/failed and restored stock
                $needsStockReservation = in_array($oldPayment->status, ['EXPIRED', 'FAILED'], true);
                foreach ($orders as $order) {
                    if ($needsStockReservation) {
                        foreach ($order->items as $item) {
                            $product = Product::where('id', $item->product_id)->lockForUpdate()->firstOrFail();
                            if ($product->stock < $item->quantity) {
                                abort(422, "Stok {$product->name} tidak lagi mencukupi untuk pembayaran ulang.");
                            }
                            $product->decrement('stock', $item->quantity);

                            if ($item->product_variant_id) {
                                $variant = ProductVariant::where('id', $item->product_variant_id)->lockForUpdate()->first();
                                if ($variant) {
                                    if ($variant->stock < $item->quantity) {
                                        abort(422, "Stok variasi {$product->name} tidak mencukupi.");
                                    }
                                    $variant->decrement('stock', $item->quantity);
                                }
                            }
                        }
                    }

                    $order->update(['status' => 'pending_payment', 'cancelled_at' => null]);
                }

                $gateway = QrisGatewayFactory::make();
                $expiryMinutes = (int) config('qris.expiry_minutes', 15);
                $newTxId = 'QRIS-'.now()->format('YmdHis').'-'.Str::upper(Str::random(6));

                $payment = new Payment([
                    'order_id' => $orders->first()->id,
                    'checkout_group' => $oldPayment->checkout_group,
                    'user_id' => $user->id,
                    'transaction_id' => $newTxId,
                    'gateway_provider' => $gateway->providerName(),
                    'is_sandbox' => $gateway->isSandbox(),
                    'payment_method' => 'QRIS',
                    'amount' => $oldPayment->amount,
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

                AuditService::log($user->id, 'payment.qris_regenerated', 'Payment', $payment->id, ['old_tx' => $oldPayment->transaction_id], ['new_tx' => $newTxId], null, $request);

                return $payment;
            });

            return response()->json([
                'message' => 'QRIS baru berhasil dibuat.',
                'payment' => $newPayment,
            ], 201);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getStatusCode());
        }
    }

    /**
     * Public Payment Gateway Webhook endpoint (/api/webhooks/qris).
     */
    public function handleWebhook(Request $request): JsonResponse
    {
        $payload = $request->all();
        $provider = (string) ($request->header('X-Gateway-Provider') ?? ($payload['provider'] ?? config('qris.driver', 'sandbox_mock')));
        $gateway = QrisGatewayFactory::make($provider);

        $signatureValid = $gateway->verifyWebhookSignature($request, $payload);
        $parsed = $gateway->parseWebhookPayload($payload);

        $webhookLog = PaymentWebhook::create([
            'gateway_provider' => $gateway->providerName(),
            'event_type' => $parsed['event_type'] ?: 'qris.webhook',
            'external_id' => $parsed['transaction_id'] ?: null,
            'signature_valid' => $signatureValid,
            'headers' => [
                'x-qris-signature' => $request->header('X-Qris-Signature'),
                'user-agent' => $request->userAgent(),
            ],
            'payload' => $payload,
            'processing_status' => $signatureValid ? 'received' : 'rejected',
            'error_message' => $signatureValid ? null : 'Invalid webhook signature',
        ]);

        if (! $signatureValid) {
            AuditService::log(null, 'payment.webhook_rejected', 'PaymentWebhook', $webhookLog->id, null, ['reason' => 'invalid_signature'], null, $request);

            return response()->json(['message' => 'Signature webhook tidak valid.'], 401);
        }

        if ($parsed['transaction_id'] === '') {
            $webhookLog->update(['processing_status' => 'failed', 'error_message' => 'Missing transaction_id']);

            return response()->json(['message' => 'transaction_id wajib diisi.'], 422);
        }

        $payment = Payment::where('transaction_id', $parsed['transaction_id'])->first();
        if (! $payment) {
            $webhookLog->update(['processing_status' => 'failed', 'error_message' => 'Payment not found']);

            return response()->json(['message' => 'Transaksi pembayaran tidak ditemukan.'], 404);
        }

        $webhookLog->update(['payment_id' => $payment->id]);

        DB::transaction(function () use ($payment, $parsed, $webhookLog, $request) {
            $lockedPayment = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();

            if ($lockedPayment->status === 'PENDING' && $lockedPayment->expires_at->isPast() && $parsed['status'] === 'PAID') {
                $this->applyPaymentTransition($lockedPayment, 'EXPIRED');
                $webhookLog->update([
                    'processing_status' => 'processed',
                    'error_message' => 'Payment already expired before settlement arrived',
                    'processed_at' => now(),
                ]);

                return;
            }

            $this->applyPaymentTransition($lockedPayment, $parsed['status'], $parsed['gateway_reference']);

            $webhookLog->update([
                'processing_status' => 'processed',
                'processed_at' => now(),
            ]);

            AuditService::log(
                $lockedPayment->user_id,
                'payment.webhook_processed',
                'Payment',
                $lockedPayment->id,
                null,
                ['status' => $parsed['status'], 'transaction_id' => $lockedPayment->transaction_id],
                null,
                $request
            );
        });

        return response()->json([
            'message' => 'Webhook berhasil diproses.',
            'payment' => $payment->fresh(),
        ]);
    }

    /**
     * Explicit Sandbox-only simulator that constructs a signed webhook payload and processes it
     * through the exact same signature verification and webhook log pipeline.
     */
    public function sandboxSimulateWebhook(Request $request, string $transactionId): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['PAID', 'FAILED', 'EXPIRED'])],
        ]);

        $payment = Payment::where('transaction_id', $transactionId)->firstOrFail();

        if ($payment->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        if (! $payment->is_sandbox || config('qris.driver') !== 'sandbox_mock') {
            return response()->json([
                'message' => 'Simulasi webhook hanya tersedia pada mode QRIS Sandbox/Mock.',
            ], 403);
        }

        $amount = number_format($payment->amount, 2, '.', '');
        $signature = SandboxMockQrisAdapter::signPayload($payment->transaction_id, $validated['status'], $amount);

        $simulatedRequest = Request::create('/api/webhooks/qris', 'POST', [
            'provider' => 'sandbox_mock',
            'transaction_id' => $payment->transaction_id,
            'status' => $validated['status'],
            'amount' => $amount,
            'event_type' => 'sandbox.qris.'.strtolower($validated['status']),
            'gateway_reference' => 'SBX-SIM-'.Str::upper(Str::random(6)),
        ]);
        $simulatedRequest->headers->set('X-Qris-Signature', $signature);
        $simulatedRequest->headers->set('X-Gateway-Provider', 'sandbox_mock');

        return $this->handleWebhook($simulatedRequest);
    }

    private function applyPaymentTransition(Payment $payment, string $targetStatus, ?string $gatewayRef = null): void
    {
        $currentStatus = $payment->status;
        if ($currentStatus === $targetStatus) {
            return;
        }

        // Prevent reverting a settled PAID payment to EXPIRED/FAILED
        if ($currentStatus === 'PAID' && in_array($targetStatus, ['EXPIRED', 'FAILED', 'PENDING'], true)) {
            return;
        }

        $orders = Order::with(['items', 'sellerStore', 'shipment'])
            ->where('checkout_group', $payment->checkout_group)
            ->lockForUpdate()
            ->get();

        if ($targetStatus === 'PAID' && $currentStatus === 'PENDING') {
            $payment->update([
                'status' => 'PAID',
                'paid_at' => now(),
                'gateway_reference' => $gatewayRef ?: $payment->gateway_reference,
            ]);

            foreach ($orders as $order) {
                $order->update([
                    'status' => 'paid',
                    'paid_at' => now(),
                ]);

                if ($order->shipment) {
                    $history = $order->shipment->tracking_history ?? [];
                    $history[] = [
                        'status' => 'packed',
                        'title' => 'Pembayaran QRIS terverifikasi',
                        'description' => 'Menunggu penjual memproses dan mengemas pesanan.',
                        'timestamp' => now()->toIso8601String(),
                    ];
                    $order->shipment->update(['status' => 'packed', 'tracking_history' => $history]);
                }

                $totalQty = 0;
                foreach ($order->items as $item) {
                    Product::where('id', $item->product_id)->increment('sold_count', $item->quantity);
                    $totalQty += $item->quantity;
                }
                if ($order->sellerStore) {
                    $order->sellerStore->increment('total_sales', $totalQty);
                    NotificationService::notify(
                        $order->sellerStore->user_id,
                        'new_paid_order',
                        'Pesanan Baru Telah Dibayar!',
                        "Pesanan {$order->order_number} senilai Rp ".number_format($order->total_amount, 0, ',', '.').' siap diproses.',
                        ['order_id' => $order->id]
                    );
                }
            }

            NotificationService::notify(
                $payment->user_id,
                'payment_paid',
                'Pembayaran QRIS Berhasil',
                "Pembayaran QRIS ({$payment->transaction_id}) berhasil dikonfirmasi.",
                ['transaction_id' => $payment->transaction_id]
            );
        } elseif (in_array($targetStatus, ['EXPIRED', 'FAILED'], true) && $currentStatus === 'PENDING') {
            $payment->update([
                'status' => $targetStatus,
                'failed_at' => now(),
            ]);

            foreach ($orders as $order) {
                if ($order->status === 'pending_payment') {
                    $order->update([
                        'status' => $targetStatus === 'EXPIRED' ? 'expired' : 'cancelled',
                        'cancelled_at' => now(),
                    ]);

                    // Restore reserved inventory
                    foreach ($order->items as $item) {
                        Product::where('id', $item->product_id)->increment('stock', $item->quantity);
                        if ($item->product_variant_id) {
                            ProductVariant::where('id', $item->product_variant_id)->increment('stock', $item->quantity);
                        }
                    }
                }
            }

            NotificationService::notify(
                $payment->user_id,
                'payment_failed',
                $targetStatus === 'EXPIRED' ? 'Pembayaran QRIS Kedaluwarsa' : 'Pembayaran QRIS Gagal',
                "Transaksi {$payment->transaction_id} berstatus {$targetStatus}. Stok produk telah dikembalikan.",
                ['transaction_id' => $payment->transaction_id]
            );
        } elseif ($targetStatus === 'REFUNDED' && $currentStatus === 'PAID') {
            $payment->update(['status' => 'REFUNDED']);
            foreach ($orders as $order) {
                $order->update(['status' => 'refunded']);
            }
        }
    }
}
