<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\Review;
use App\Models\SellerStore;
use App\Services\AuditService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SellerController extends Controller
{
    private function getStore(Request $request): SellerStore
    {
        $store = $request->user()->sellerStore;
        if (! $store) {
            abort(403, 'Akun seller belum memiliki profil toko.');
        }

        return $store;
    }

    public function dashboard(Request $request): JsonResponse
    {
        $store = $this->getStore($request);

        $paidStatuses = ['paid', 'processing', 'shipped', 'delivered', 'completed'];

        $totalProducts = Product::where('seller_store_id', $store->id)->count();
        $totalOrders = Order::where('seller_store_id', $store->id)->count();
        $newOrders = Order::where('seller_store_id', $store->id)->whereIn('status', ['paid', 'processing'])->count();
        $totalSales = (float) Order::where('seller_store_id', $store->id)
            ->whereIn('status', $paidStatuses)
            ->sum('total_amount');

        $bestSellers = Product::with(['images', 'category'])
            ->where('seller_store_id', $store->id)
            ->orderByDesc('sold_count')
            ->limit(5)
            ->get();

        $startDate = now()->subDays(13)->startOfDay();
        $dailyOrders = Order::where('seller_store_id', $store->id)
            ->whereIn('status', $paidStatuses)
            ->where('created_at', '>=', $startDate)
            ->selectRaw("DATE(created_at) as date, COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as orders")
            ->groupByRaw('DATE(created_at)')
            ->orderBy('date')
            ->get()
            ->keyBy('date');

        $salesChart = [];
        for ($i = 13; $i >= 0; $i--) {
            $d = now()->subDays($i)->format('Y-m-d');
            $row = $dailyOrders->get($d);
            $salesChart[] = [
                'date' => now()->subDays($i)->format('d M'),
                'revenue' => $row ? (float) $row->revenue : 0,
                'orders' => $row ? (int) $row->orders : 0,
            ];
        }

        return response()->json([
            'store' => $store,
            'stats' => [
                'total_products' => $totalProducts,
                'total_orders' => $totalOrders,
                'new_orders' => $newOrders,
                'total_sales' => $totalSales,
            ],
            'best_sellers' => $bestSellers,
            'sales_chart' => $salesChart,
        ]);
    }

    public function products(Request $request): JsonResponse
    {
        $store = $this->getStore($request);

        $query = Product::with(['images', 'category', 'variants'])
            ->where('seller_store_id', $store->id)
            ->orderByDesc('created_at');

        if ($search = trim((string) $request->query('q', ''))) {
            $query->whereRaw('LOWER(name) LIKE ?', ['%'.strtolower($search).'%']);
        }

        if ($categoryId = $request->query('category_id')) {
            $query->where('category_id', (int) $categoryId);
        }

        return response()->json($query->paginate(20));
    }

    public function storeProduct(Request $request): JsonResponse
    {
        $store = $this->getStore($request);

        $validated = $request->validate([
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:200'],
            'sku' => ['nullable', 'string', 'max:80', 'unique:products,sku'],
            'description' => ['required', 'string', 'min:10'],
            'price' => ['required', 'numeric', 'min:1000'],
            'discount_price' => ['nullable', 'numeric', 'min:500', 'lt:price'],
            'stock' => ['required', 'integer', 'min:0'],
            'weight_grams' => ['nullable', 'integer', 'min:10'],
            'is_flash_sale' => ['boolean'],
            'flash_sale_end_at' => ['nullable', 'date'],
            'is_active' => ['boolean'],
            'images' => ['required', 'array', 'min:1', 'max:6'],
            'images.*' => ['required', 'string', 'max:500'],
            'variants' => ['nullable', 'array'],
            'variants.*.size' => ['nullable', 'string', 'max:60'],
            'variants.*.color' => ['nullable', 'string', 'max:60'],
            'variants.*.color_hex' => ['nullable', 'string', 'max:20'],
            'variants.*.price_override' => ['nullable', 'numeric', 'min:500'],
            'variants.*.stock' => ['required_with:variants', 'integer', 'min:0'],
        ]);

        $product = DB::transaction(function () use ($validated, $store) {
            $slug = Str::slug($validated['name']).'-'.Str::lower(Str::random(5));

            $product = Product::create([
                'seller_store_id' => $store->id,
                'category_id' => $validated['category_id'],
                'name' => $validated['name'],
                'slug' => $slug,
                'sku' => $validated['sku'] ?? ('ASH-'.Str::upper(Str::random(7))),
                'description' => $validated['description'],
                'price' => $validated['price'],
                'discount_price' => $validated['discount_price'] ?? null,
                'stock' => $validated['stock'],
                'weight_grams' => $validated['weight_grams'] ?? 250,
                'is_flash_sale' => $validated['is_flash_sale'] ?? false,
                'flash_sale_end_at' => $validated['flash_sale_end_at'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            foreach ($validated['images'] as $idx => $url) {
                ProductImage::create([
                    'product_id' => $product->id,
                    'image_url' => $url,
                    'alt_text' => $product->name,
                    'is_primary' => $idx === 0,
                    'sort_order' => $idx,
                ]);
            }

            if (! empty($validated['variants'])) {
                foreach ($validated['variants'] as $v) {
                    ProductVariant::create([
                        'product_id' => $product->id,
                        'size' => $v['size'] ?? null,
                        'color' => $v['color'] ?? null,
                        'color_hex' => $v['color_hex'] ?? null,
                        'price_override' => $v['price_override'] ?? null,
                        'stock' => $v['stock'] ?? 0,
                        'is_active' => true,
                    ]);
                }
            }

            return $product->load(['images', 'category', 'variants']);
        });

        AuditService::log($request->user()->id, 'seller.product_created', 'Product', $product->id, null, ['name' => $product->name], null, $request);

        return response()->json([
            'message' => 'Produk berhasil ditambahkan.',
            'product' => $product,
        ], 201);
    }

    public function updateProduct(Request $request, int $id): JsonResponse
    {
        $store = $this->getStore($request);
        $product = Product::where('id', $id)->where('seller_store_id', $store->id)->firstOrFail();

        $validated = $request->validate([
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'string', 'max:200'],
            'description' => ['sometimes', 'string', 'min:10'],
            'price' => ['sometimes', 'numeric', 'min:1000'],
            'discount_price' => ['nullable', 'numeric', 'min:500'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'weight_grams' => ['sometimes', 'integer', 'min:10'],
            'is_flash_sale' => ['sometimes', 'boolean'],
            'flash_sale_end_at' => ['nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
            'images' => ['sometimes', 'array', 'min:1', 'max:6'],
            'images.*' => ['required_with:images', 'string', 'max:500'],
            'variants' => ['sometimes', 'array'],
            'variants.*.size' => ['nullable', 'string', 'max:60'],
            'variants.*.color' => ['nullable', 'string', 'max:60'],
            'variants.*.color_hex' => ['nullable', 'string', 'max:20'],
            'variants.*.price_override' => ['nullable', 'numeric', 'min:500'],
            'variants.*.stock' => ['required_with:variants', 'integer', 'min:0'],
        ]);

        if (isset($validated['discount_price']) && $validated['discount_price'] !== null) {
            $basePrice = $validated['price'] ?? $product->price;
            if ((float) $validated['discount_price'] >= (float) $basePrice) {
                return response()->json(['message' => 'Harga diskon harus lebih kecil dari harga normal.'], 422);
            }
        }

        DB::transaction(function () use ($validated, $product) {
            $product->update(collect($validated)->except(['images', 'variants'])->toArray());

            if (isset($validated['images'])) {
                $product->images()->delete();
                foreach ($validated['images'] as $idx => $url) {
                    ProductImage::create([
                        'product_id' => $product->id,
                        'image_url' => $url,
                        'alt_text' => $product->name,
                        'is_primary' => $idx === 0,
                        'sort_order' => $idx,
                    ]);
                }
            }

            if (array_key_exists('variants', $validated)) {
                $product->variants()->delete();
                foreach ($validated['variants'] as $v) {
                    ProductVariant::create([
                        'product_id' => $product->id,
                        'size' => $v['size'] ?? null,
                        'color' => $v['color'] ?? null,
                        'color_hex' => $v['color_hex'] ?? null,
                        'price_override' => $v['price_override'] ?? null,
                        'stock' => $v['stock'] ?? 0,
                        'is_active' => true,
                    ]);
                }
            }
        });

        AuditService::log($request->user()->id, 'seller.product_updated', 'Product', $product->id, null, ['name' => $product->name], null, $request);

        return response()->json([
            'message' => 'Produk berhasil diperbarui.',
            'product' => $product->fresh(['images', 'category', 'variants']),
        ]);
    }

    public function deleteProduct(Request $request, int $id): JsonResponse
    {
        $store = $this->getStore($request);
        $product = Product::where('id', $id)->where('seller_store_id', $store->id)->firstOrFail();
        $product->delete();

        AuditService::log($request->user()->id, 'seller.product_deleted', 'Product', $product->id, null, null, null, $request);

        return response()->json(['message' => 'Produk berhasil dihapus.']);
    }

    public function orders(Request $request): JsonResponse
    {
        $store = $this->getStore($request);

        $query = Order::with(['items', 'user', 'shipment', 'payment'])
            ->where('seller_store_id', $store->id)
            ->orderByDesc('created_at');

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return response()->json($query->paginate(15));
    }

    public function processOrder(Request $request, int $id): JsonResponse
    {
        $store = $this->getStore($request);
        $order = Order::with('shipment')
            ->where('id', $id)
            ->where('seller_store_id', $store->id)
            ->firstOrFail();

        $validated = $request->validate([
            'action' => ['required', Rule::in(['pack', 'deliver'])],
        ]);

        if ($validated['action'] === 'pack') {
            if ($order->status !== 'paid') {
                return response()->json(['message' => 'Hanya pesanan yang sudah dibayar yang dapat diproses.'], 422);
            }

            $order->update(['status' => 'processing']);
            if ($order->shipment) {
                $history = $order->shipment->tracking_history ?? [];
                $history[] = [
                    'status' => 'packed',
                    'title' => 'Pesanan sedang dikemas',
                    'description' => "Penjual {$store->name} sedang menyiapkan paket Anda.",
                    'timestamp' => now()->toIso8601String(),
                ];
                $order->shipment->update(['status' => 'packed', 'tracking_history' => $history]);
            }

            NotificationService::notify(
                $order->user_id,
                'order_processing',
                'Pesanan Sedang Dikemas',
                "Pesanan {$order->order_number} sedang dikemas oleh {$store->name}.",
                ['order_id' => $order->id]
            );
        } else {
            if ($order->status !== 'shipped') {
                return response()->json(['message' => 'Pesanan harus berstatus dikirim terlebih dahulu.'], 422);
            }
            $order->update(['status' => 'delivered']);
            if ($order->shipment) {
                $history = $order->shipment->tracking_history ?? [];
                $history[] = [
                    'status' => 'delivered',
                    'title' => 'Paket tiba di tujuan',
                    'description' => 'Paket telah sampai di alamat penerima.',
                    'timestamp' => now()->toIso8601String(),
                ];
                $order->shipment->update([
                    'status' => 'delivered',
                    'delivered_at' => now(),
                    'tracking_history' => $history,
                ]);
            }
        }

        AuditService::log($request->user()->id, 'seller.order_updated', 'Order', $order->id, null, ['status' => $order->status], null, $request);

        return response()->json([
            'message' => 'Status pesanan diperbarui.',
            'order' => $order->fresh(['items', 'shipment', 'user']),
        ]);
    }

    public function shipOrder(Request $request, int $id): JsonResponse
    {
        $store = $this->getStore($request);
        $order = Order::with('shipment')
            ->where('id', $id)
            ->where('seller_store_id', $store->id)
            ->firstOrFail();

        if (! in_array($order->status, ['paid', 'processing'], true)) {
            return response()->json(['message' => 'Pesanan tidak dalam status siap kirim.'], 422);
        }

        $validated = $request->validate([
            'tracking_number' => ['required', 'string', 'min:5', 'max:100'],
        ]);

        DB::transaction(function () use ($order, $validated) {
            $order->update(['status' => 'shipped']);

            if ($order->shipment) {
                $history = $order->shipment->tracking_history ?? [];
                $history[] = [
                    'status' => 'shipped',
                    'title' => 'Pesanan dikirim kurir',
                    'description' => "Nomor resi {$validated['tracking_number']} ({$order->courier_service}).",
                    'timestamp' => now()->toIso8601String(),
                ];

                $order->shipment->update([
                    'tracking_number' => $validated['tracking_number'],
                    'status' => 'shipped',
                    'shipped_at' => now(),
                    'tracking_history' => $history,
                ]);
            }
        });

        NotificationService::notify(
            $order->user_id,
            'order_shipped',
            'Pesanan Telah Dikirim',
            "Pesanan {$order->order_number} telah dikirim dengan resi {$validated['tracking_number']}.",
            ['order_id' => $order->id, 'tracking_number' => $validated['tracking_number']]
        );

        AuditService::log($request->user()->id, 'seller.order_shipped', 'Order', $order->id, null, ['tracking_number' => $validated['tracking_number']], null, $request);

        return response()->json([
            'message' => 'Nomor resi tersimpan dan pesanan berstatus dikirim.',
            'order' => $order->fresh(['items', 'shipment', 'user']),
        ]);
    }

    public function reviews(Request $request): JsonResponse
    {
        $store = $this->getStore($request);

        $reviews = Review::with(['user.profile', 'product.images'])
            ->whereHas('product', fn ($q) => $q->where('seller_store_id', $store->id))
            ->orderByDesc('created_at')
            ->paginate(15);

        return response()->json($reviews);
    }

    public function storeProfile(Request $request): JsonResponse
    {
        return response()->json(['store' => $this->getStore($request)]);
    }

    public function updateStoreProfile(Request $request): JsonResponse
    {
        $store = $this->getStore($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'city' => ['required', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:30'],
            'logo_url' => ['nullable', 'string', 'max:500'],
            'banner_url' => ['nullable', 'string', 'max:500'],
        ]);

        $store->update($validated);
        AuditService::log($request->user()->id, 'seller.store_updated', 'SellerStore', $store->id, null, $validated, null, $request);

        return response()->json([
            'message' => 'Profil toko berhasil diperbarui.',
            'store' => $store->fresh(),
        ]);
    }
}
