<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Address;
use App\Models\Notification;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Refund;
use App\Models\Wishlist;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $stats = [
            'total_orders' => Order::where('user_id', $userId)->count(),
            'pending_payment' => Order::where('user_id', $userId)->where('status', 'pending_payment')->count(),
            'in_delivery' => Order::where('user_id', $userId)->whereIn('status', ['paid', 'processing', 'shipped'])->count(),
            'completed' => Order::where('user_id', $userId)->whereIn('status', ['delivered', 'completed'])->count(),
            'wishlist_count' => Wishlist::where('user_id', $userId)->count(),
            'unread_notifications' => Notification::where('user_id', $userId)->whereNull('read_at')->count(),
            'total_spent' => (float) Order::where('user_id', $userId)->whereNotIn('status', ['pending_payment', 'cancelled', 'expired', 'refunded'])->sum('total_amount'),
        ];

        $recentOrders = Order::with(['items', 'sellerStore', 'shipment'])
            ->where('user_id', $userId)
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        $recentPayments = Payment::where('user_id', $userId)
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        return response()->json([
            'stats' => $stats,
            'recent_orders' => $recentOrders,
            'recent_payments' => $recentPayments,
        ]);
    }

    public function addresses(Request $request): JsonResponse
    {
        $addresses = Address::where('user_id', $request->user()->id)
            ->orderByDesc('is_default')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['addresses' => $addresses]);
    }

    public function storeAddress(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'label' => ['required', 'string', 'max:60'],
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'province' => ['required', 'string', 'max:100'],
            'city' => ['required', 'string', 'max:100'],
            'district' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['required', 'string', 'max:20'],
            'full_address' => ['required', 'string', 'max:500'],
            'is_default' => ['boolean'],
        ]);

        $userId = $request->user()->id;
        $hasDefault = Address::where('user_id', $userId)->exists();
        $isDefault = ($validated['is_default'] ?? false) || ! $hasDefault;

        if ($isDefault) {
            Address::where('user_id', $userId)->update(['is_default' => false]);
        }

        $address = Address::create([
            ...$validated,
            'user_id' => $userId,
            'is_default' => $isDefault,
        ]);

        return response()->json([
            'message' => 'Alamat berhasil disimpan.',
            'address' => $address,
        ], 201);
    }

    public function updateAddress(Request $request, int $id): JsonResponse
    {
        $address = Address::where('id', $id)->where('user_id', $request->user()->id)->firstOrFail();

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:60'],
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'province' => ['required', 'string', 'max:100'],
            'city' => ['required', 'string', 'max:100'],
            'district' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['required', 'string', 'max:20'],
            'full_address' => ['required', 'string', 'max:500'],
            'is_default' => ['boolean'],
        ]);

        if (! empty($validated['is_default'])) {
            Address::where('user_id', $request->user()->id)->update(['is_default' => false]);
        }

        $address->update($validated);

        return response()->json([
            'message' => 'Alamat diperbarui.',
            'address' => $address->fresh(),
        ]);
    }

    public function deleteAddress(Request $request, int $id): JsonResponse
    {
        Address::where('id', $id)->where('user_id', $request->user()->id)->delete();

        return response()->json(['message' => 'Alamat dihapus.']);
    }

    public function wishlist(Request $request): JsonResponse
    {
        $items = Wishlist::with(['product.images', 'product.category', 'product.sellerStore'])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->get()
            ->filter(fn ($w) => $w->product && $w->product->is_active)
            ->values();

        return response()->json(['items' => $items]);
    }

    public function toggleWishlist(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
        ]);

        $userId = $request->user()->id;
        $existing = Wishlist::where('user_id', $userId)
            ->where('product_id', $validated['product_id'])
            ->first();

        if ($existing) {
            $existing->delete();
            $wishlisted = false;
            $message = 'Produk dihapus dari wishlist.';
        } else {
            Product::where('id', $validated['product_id'])->where('is_active', true)->firstOrFail();
            Wishlist::create([
                'user_id' => $userId,
                'product_id' => $validated['product_id'],
            ]);
            $wishlisted = true;
            $message = 'Produk ditambahkan ke wishlist.';
        }

        return response()->json([
            'message' => $message,
            'wishlisted' => $wishlisted,
            'count' => Wishlist::where('user_id', $userId)->count(),
        ]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $notifications = Notification::where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->paginate(20);

        return response()->json($notifications);
    }

    public function markNotificationRead(Request $request, int $id): JsonResponse
    {
        Notification::where('id', $id)
            ->where('user_id', $request->user()->id)
            ->update(['read_at' => now()]);

        return response()->json(['message' => 'Notifikasi ditandai sudah dibaca.']);
    }

    public function markAllNotificationsRead(Request $request): JsonResponse
    {
        Notification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['message' => 'Semua notifikasi ditandai sudah dibaca.']);
    }

    public function requestRefund(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'integer', 'exists:orders,id'],
            'reason' => ['required', 'string', 'min:10', 'max:500'],
        ]);

        $order = Order::where('id', $validated['order_id'])
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        if (! in_array($order->status, ['paid', 'processing', 'delivered', 'completed'], true)) {
            return response()->json(['message' => 'Pesanan ini tidak dapat diajukan pengembalian dana.'], 422);
        }

        $payment = Payment::where('checkout_group', $order->checkout_group)
            ->where('status', 'PAID')
            ->firstOrFail();

        $refund = Refund::create([
            'order_id' => $order->id,
            'payment_id' => $payment->id,
            'user_id' => $request->user()->id,
            'amount' => $order->total_amount,
            'reason' => $validated['reason'],
            'status' => 'requested',
        ]);

        AuditService::log($request->user()->id, 'refund.requested', 'Refund', $refund->id, null, ['order_id' => $order->id], null, $request);

        return response()->json([
            'message' => 'Permintaan refund berhasil dikirim.',
            'refund' => $refund,
        ], 201);
    }
}
