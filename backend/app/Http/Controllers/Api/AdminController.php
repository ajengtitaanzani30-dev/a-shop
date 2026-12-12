<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\PaymentWebhook;
use App\Models\Product;
use App\Models\Refund;
use App\Models\SellerStore;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\Voucher;
use App\Services\AuditService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    public function dashboard(): JsonResponse
    {
        $paidStatuses = ['paid', 'processing', 'shipped', 'delivered', 'completed'];

        $stats = [
            'total_customers' => User::where('role', 'customer')->count(),
            'total_sellers' => User::where('role', 'seller')->count(),
            'pending_store_verifications' => SellerStore::where('verification_status', 'pending')->count(),
            'total_products' => Product::count(),
            'total_transactions' => Payment::where('status', 'PAID')->count(),
            'total_sales' => (float) Order::whereIn('status', $paidStatuses)->sum('total_amount'),
            'pending_payment_orders' => Order::where('status', 'pending_payment')->count(),
        ];

        $startDate = now()->subDays(13)->startOfDay();
        $daily = Order::whereIn('status', $paidStatuses)
            ->where('created_at', '>=', $startDate)
            ->selectRaw("DATE(created_at) as date, COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as orders")
            ->groupByRaw('DATE(created_at)')
            ->orderBy('date')
            ->get()
            ->keyBy('date');

        $revenueChart = [];
        for ($i = 13; $i >= 0; $i--) {
            $d = now()->subDays($i)->format('Y-m-d');
            $row = $daily->get($d);
            $revenueChart[] = [
                'date' => now()->subDays($i)->format('d M'),
                'revenue' => $row ? (float) $row->revenue : 0,
                'orders' => $row ? (int) $row->orders : 0,
            ];
        }

        $categoryStats = Category::query()
            ->select(['id', 'name'])
            ->withCount('products')
            ->orderBy('sort_order')
            ->get();

        $recentOrders = Order::with(['user', 'sellerStore'])
            ->orderByDesc('created_at')
            ->limit(6)
            ->get();

        $recentPayments = Payment::with('user')
            ->orderByDesc('created_at')
            ->limit(6)
            ->get();

        return response()->json([
            'stats' => $stats,
            'revenue_chart' => $revenueChart,
            'category_stats' => $categoryStats,
            'recent_orders' => $recentOrders,
            'recent_payments' => $recentPayments,
        ]);
    }

    public function users(Request $request): JsonResponse
    {
        $query = User::with(['profile', 'sellerStore'])->orderByDesc('created_at');

        if ($role = $request->query('role')) {
            $query->where('role', $role);
        }
        if ($search = trim((string) $request->query('q', ''))) {
            $term = '%'.strtolower($search).'%';
            $query->where(fn ($q) => $q->whereRaw('LOWER(name) LIKE ?', [$term])->orWhereRaw('LOWER(email) LIKE ?', [$term]));
        }

        return response()->json($query->paginate(20));
    }

    public function updateUser(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);

        $validated = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'role' => ['sometimes', Rule::in(['customer', 'seller', 'admin'])],
        ]);

        if ($user->id === $request->user()->id && isset($validated['is_active']) && ! $validated['is_active']) {
            return response()->json(['message' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.'], 422);
        }

        $old = ['is_active' => $user->is_active, 'role' => $user->role];
        $user->update($validated);

        AuditService::log($request->user()->id, 'admin.user_updated', 'User', $user->id, $old, $validated, null, $request);

        return response()->json([
            'message' => 'Data pengguna diperbarui.',
            'user' => $user->fresh(),
        ]);
    }

    public function stores(Request $request): JsonResponse
    {
        $query = SellerStore::with('user')->withCount('products')->orderByDesc('created_at');

        if ($status = $request->query('verification_status')) {
            $query->where('verification_status', $status);
        }

        return response()->json($query->paginate(20));
    }

    public function verifyStore(Request $request, int $id): JsonResponse
    {
        $store = SellerStore::findOrFail($id);

        $validated = $request->validate([
            'verification_status' => ['required', Rule::in(['verified', 'rejected', 'pending'])],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $old = ['verification_status' => $store->verification_status, 'is_active' => $store->is_active];

        $store->update([
            'verification_status' => $validated['verification_status'],
            'is_active' => $validated['is_active'] ?? ($validated['verification_status'] !== 'rejected'),
            'verified_at' => $validated['verification_status'] === 'verified' ? now() : null,
        ]);

        NotificationService::notify(
            $store->user_id,
            'store_verification',
            'Status Verifikasi Toko Diperbarui',
            "Toko {$store->name} kini berstatus {$validated['verification_status']}.",
            ['store_id' => $store->id]
        );

        AuditService::log($request->user()->id, 'admin.store_verified', 'SellerStore', $store->id, $old, $validated, null, $request);

        return response()->json([
            'message' => 'Status toko diperbarui.',
            'store' => $store->fresh('user'),
        ]);
    }

    public function products(Request $request): JsonResponse
    {
        $query = Product::with(['images', 'category', 'sellerStore'])->orderByDesc('created_at');

        if ($search = trim((string) $request->query('q', ''))) {
            $query->whereRaw('LOWER(name) LIKE ?', ['%'.strtolower($search).'%']);
        }
        if ($categoryId = $request->query('category_id')) {
            $query->where('category_id', (int) $categoryId);
        }

        return response()->json($query->paginate(20));
    }

    public function toggleProductStatus(Request $request, int $id): JsonResponse
    {
        $product = Product::findOrFail($id);

        $validated = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'is_featured' => ['sometimes', 'boolean'],
        ]);

        $product->update($validated);
        AuditService::log($request->user()->id, 'admin.product_updated', 'Product', $product->id, null, $validated, null, $request);

        return response()->json([
            'message' => 'Produk diperbarui.',
            'product' => $product->fresh(['images', 'category', 'sellerStore']),
        ]);
    }

    public function deleteProduct(Request $request, int $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $product->delete();
        AuditService::log($request->user()->id, 'admin.product_deleted', 'Product', $product->id, null, null, null, $request);

        return response()->json(['message' => 'Produk dihapus oleh admin.']);
    }

    public function categories(): JsonResponse
    {
        $categories = Category::withCount('products')->orderBy('sort_order')->get();

        return response()->json(['categories' => $categories]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'icon' => ['nullable', 'string', 'max:60'],
            'image_url' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        $category = Category::create([
            ...$validated,
            'slug' => Str::slug($validated['name']).'-'.Str::lower(Str::random(4)),
            'sort_order' => $validated['sort_order'] ?? (Category::max('sort_order') + 1),
            'is_active' => $validated['is_active'] ?? true,
        ]);

        AuditService::log($request->user()->id, 'admin.category_created', 'Category', $category->id, null, ['name' => $category->name], null, $request);

        return response()->json(['message' => 'Kategori dibuat.', 'category' => $category], 201);
    }

    public function updateCategory(Request $request, int $id): JsonResponse
    {
        $category = Category::findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'icon' => ['nullable', 'string', 'max:60'],
            'image_url' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $category->update($validated);
        AuditService::log($request->user()->id, 'admin.category_updated', 'Category', $category->id, null, $validated, null, $request);

        return response()->json(['message' => 'Kategori diperbarui.', 'category' => $category->fresh()]);
    }

    public function deleteCategory(Request $request, int $id): JsonResponse
    {
        $category = Category::withCount('products')->findOrFail($id);
        if ($category->products_count > 0) {
            return response()->json(['message' => 'Kategori masih memiliki produk dan tidak dapat dihapus.'], 422);
        }
        $category->delete();
        AuditService::log($request->user()->id, 'admin.category_deleted', 'Category', $id, null, null, null, $request);

        return response()->json(['message' => 'Kategori dihapus.']);
    }

    public function orders(Request $request): JsonResponse
    {
        $query = Order::with(['user', 'sellerStore', 'shipment', 'payment'])
            ->orderByDesc('created_at');

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return response()->json($query->paginate(20));
    }

    public function updateOrderStatus(Request $request, int $id): JsonResponse
    {
        $order = Order::findOrFail($id);
        $validated = $request->validate([
            'status' => ['required', Rule::in(['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'expired', 'refunded'])],
        ]);

        $old = ['status' => $order->status];
        $order->update(['status' => $validated['status']]);
        AuditService::log($request->user()->id, 'admin.order_status_updated', 'Order', $order->id, $old, $validated, null, $request);

        return response()->json(['message' => 'Status pesanan diperbarui.', 'order' => $order->fresh()]);
    }

    public function payments(Request $request): JsonResponse
    {
        $payments = Payment::with(['user', 'order.sellerStore'])
            ->orderByDesc('created_at')
            ->paginate(20);

        $webhooks = PaymentWebhook::with('payment')
            ->orderByDesc('created_at')
            ->limit(25)
            ->get();

        $refunds = Refund::with(['user', 'order', 'payment'])
            ->orderByDesc('created_at')
            ->limit(25)
            ->get();

        return response()->json([
            'payments' => $payments,
            'webhooks' => $webhooks,
            'refunds' => $refunds,
        ]);
    }

    public function processRefund(Request $request, int $id): JsonResponse
    {
        $refund = Refund::with(['order', 'payment'])->findOrFail($id);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['approved', 'processed', 'rejected'])],
        ]);

        DB::transaction(function () use ($refund, $validated, $request) {
            $refund->update([
                'status' => $validated['status'],
                'processed_by' => $request->user()->id,
                'processed_at' => now(),
            ]);

            if (in_array($validated['status'], ['approved', 'processed'], true)) {
                $refund->payment->update(['status' => 'REFUNDED']);
                $refund->order->update(['status' => 'refunded']);
            }
        });

        NotificationService::notify(
            $refund->user_id,
            'refund_updated',
            'Status Refund Diperbarui',
            "Pengajuan refund untuk pesanan {$refund->order->order_number} berstatus {$validated['status']}.",
            ['refund_id' => $refund->id]
        );

        AuditService::log($request->user()->id, 'admin.refund_processed', 'Refund', $refund->id, null, $validated, null, $request);

        return response()->json(['message' => 'Refund diproses.', 'refund' => $refund->fresh()]);
    }

    public function vouchers(): JsonResponse
    {
        $vouchers = Voucher::orderByDesc('created_at')->get();

        return response()->json(['vouchers' => $vouchers]);
    }

    public function storeVoucher(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'unique:vouchers,code'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'discount_type' => ['required', Rule::in(['percentage', 'fixed'])],
            'discount_value' => ['required', 'numeric', 'min:1'],
            'min_purchase' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_user_limit' => ['nullable', 'integer', 'min:1'],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date'],
            'is_active' => ['boolean'],
        ]);

        $voucher = Voucher::create([
            ...$validated,
            'code' => strtoupper(trim($validated['code'])),
            'min_purchase' => $validated['min_purchase'] ?? 0,
            'per_user_limit' => $validated['per_user_limit'] ?? 1,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        AuditService::log($request->user()->id, 'admin.voucher_created', 'Voucher', $voucher->id, null, ['code' => $voucher->code], null, $request);

        return response()->json(['message' => 'Voucher berhasil dibuat.', 'voucher' => $voucher], 201);
    }

    public function updateVoucher(Request $request, int $id): JsonResponse
    {
        $voucher = Voucher::findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'discount_type' => ['sometimes', Rule::in(['percentage', 'fixed'])],
            'discount_value' => ['sometimes', 'numeric', 'min:1'],
            'min_purchase' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $voucher->update($validated);
        AuditService::log($request->user()->id, 'admin.voucher_updated', 'Voucher', $voucher->id, null, $validated, null, $request);

        return response()->json(['message' => 'Voucher diperbarui.', 'voucher' => $voucher->fresh()]);
    }

    public function deleteVoucher(Request $request, int $id): JsonResponse
    {
        $voucher = Voucher::findOrFail($id);
        $voucher->delete();
        AuditService::log($request->user()->id, 'admin.voucher_deleted', 'Voucher', $id, null, null, null, $request);

        return response()->json(['message' => 'Voucher dihapus.']);
    }

    public function salesReport(Request $request): JsonResponse
    {
        $paidStatuses = ['paid', 'processing', 'shipped', 'delivered', 'completed'];
        $from = $request->query('from', now()->subDays(30)->toDateString());
        $to = $request->query('to', now()->toDateString());

        $orders = Order::with('sellerStore')
            ->whereIn('status', $paidStatuses)
            ->whereDate('created_at', '>=', $from)
            ->whereDate('created_at', '<=', $to)
            ->get();

        $byStore = $orders->groupBy('seller_store_id')->map(function ($group) {
            return [
                'store_name' => $group->first()->sellerStore?->name ?? 'Unknown',
                'orders_count' => $group->count(),
                'gross_sales' => (float) $group->sum('total_amount'),
                'shipping_total' => (float) $group->sum('shipping_cost'),
                'discount_total' => (float) $group->sum('discount_amount'),
            ];
        })->values();

        return response()->json([
            'period' => ['from' => $from, 'to' => $to],
            'summary' => [
                'orders_count' => $orders->count(),
                'gross_sales' => (float) $orders->sum('total_amount'),
                'total_discounts' => (float) $orders->sum('discount_amount'),
                'total_shipping' => (float) $orders->sum('shipping_cost'),
            ],
            'by_store' => $byStore,
        ]);
    }

    public function auditLogs(): JsonResponse
    {
        $logs = AuditLog::with('user')
            ->orderByDesc('created_at')
            ->paginate(30);

        return response()->json($logs);
    }

    public function settings(): JsonResponse
    {
        $settings = SystemSetting::orderBy('group')->orderBy('key')->get();

        return response()->json([
            'settings' => $settings,
            'qris_runtime' => [
                'driver' => config('qris.driver'),
                'is_sandbox' => config('qris.driver') === 'sandbox_mock' || config('qris.midtrans.is_sandbox'),
                'expiry_minutes' => config('qris.expiry_minutes'),
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array'],
            'settings.*.key' => ['required', 'string', 'max:100'],
            'settings.*.value' => ['nullable', 'string', 'max:1000'],
        ]);

        foreach ($validated['settings'] as $item) {
            SystemSetting::updateOrCreate(
                ['key' => $item['key']],
                ['value' => $item['value'] ?? '']
            );
        }

        AuditService::log($request->user()->id, 'admin.settings_updated', 'SystemSetting', null, null, $validated, null, $request);

        return response()->json([
            'message' => 'Pengaturan sistem berhasil disimpan.',
            'settings' => SystemSetting::orderBy('group')->orderBy('key')->get(),
        ]);
    }
}
