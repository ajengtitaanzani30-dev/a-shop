<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Models\SellerStore;
use App\Models\Voucher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StorefrontController extends Controller
{
    public function homepage(): JsonResponse
    {
        $categories = Category::where('is_active', true)
            ->withCount(['products' => fn ($q) => $q->where('is_active', true)])
            ->orderBy('sort_order')
            ->get();

        $baseQuery = Product::query()
            ->with(['images', 'category', 'sellerStore'])
            ->where('is_active', true)
            ->whereHas('sellerStore', fn ($q) => $q->where('is_active', true));

        $flashSale = (clone $baseQuery)
            ->where('is_flash_sale', true)
            ->where('stock', '>', 0)
            ->orderByRaw('CASE WHEN flash_sale_end_at IS NULL THEN 1 ELSE 0 END, flash_sale_end_at ASC')
            ->limit(8)
            ->get();

        $bestSellers = (clone $baseQuery)
            ->orderByDesc('sold_count')
            ->orderByDesc('rating_avg')
            ->limit(8)
            ->get();

        $newArrivals = (clone $baseQuery)
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        $recommended = (clone $baseQuery)
            ->orderByDesc('is_featured')
            ->orderByDesc('rating_avg')
            ->orderByDesc('sold_count')
            ->limit(12)
            ->get();

        $vouchers = Voucher::where('is_active', true)
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->orderByDesc('discount_value')
            ->limit(4)
            ->get();

        return response()->json([
            'categories' => $categories,
            'flash_sale' => $flashSale,
            'best_sellers' => $bestSellers,
            'new_arrivals' => $newArrivals,
            'recommended' => $recommended,
            'vouchers' => $vouchers,
            'flash_sale_ends_at' => $flashSale->first()?->flash_sale_end_at?->toIso8601String()
                ?? now()->addHours(10)->toIso8601String(),
        ]);
    }

    public function categories(): JsonResponse
    {
        $categories = Category::where('is_active', true)
            ->withCount(['products' => fn ($q) => $q->where('is_active', true)])
            ->orderBy('sort_order')
            ->get();

        return response()->json(['categories' => $categories]);
    }

    public function products(Request $request): JsonResponse
    {
        $query = Product::query()
            ->with(['images', 'category', 'sellerStore', 'variants'])
            ->where('is_active', true)
            ->whereHas('sellerStore', fn ($q) => $q->where('is_active', true));

        if ($search = trim((string) $request->query('q', ''))) {
            $term = '%'.strtolower($search).'%';
            $query->where(function ($q) use ($term) {
                $q->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(description) LIKE ?', [$term])
                    ->orWhereHas('sellerStore', fn ($sq) => $sq->whereRaw('LOWER(name) LIKE ?', [$term]))
                    ->orWhereHas('category', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', [$term]));
            });
        }

        if ($category = $request->query('category')) {
            if (is_numeric($category)) {
                $query->where('category_id', (int) $category);
            } else {
                $query->whereHas('category', fn ($q) => $q->where('slug', $category));
            }
        }

        if ($storeSlug = $request->query('store')) {
            $query->whereHas('sellerStore', fn ($q) => $q->where('slug', $storeSlug));
        }

        if ($request->boolean('flash_sale')) {
            $query->where('is_flash_sale', true);
        }

        if ($minPrice = $request->query('min_price')) {
            $query->whereRaw('COALESCE(discount_price, price) >= ?', [(float) $minPrice]);
        }

        if ($maxPrice = $request->query('max_price')) {
            $query->whereRaw('COALESCE(discount_price, price) <= ?', [(float) $maxPrice]);
        }

        if ($minRating = $request->query('min_rating')) {
            $query->where('rating_avg', '>=', (float) $minRating);
        }

        $sort = $request->query('sort', 'recommended');
        match ($sort) {
            'price_asc' => $query->orderByRaw('COALESCE(discount_price, price) ASC'),
            'price_desc' => $query->orderByRaw('COALESCE(discount_price, price) DESC'),
            'newest' => $query->orderByDesc('created_at'),
            'best_selling' => $query->orderByDesc('sold_count'),
            'rating' => $query->orderByDesc('rating_avg'),
            default => $query->orderByDesc('is_featured')->orderByDesc('sold_count')->orderByDesc('created_at'),
        };

        $perPage = min(max((int) $request->query('per_page', 16), 4), 48);
        $products = $query->paginate($perPage);

        return response()->json($products);
    }

    public function productDetail(string $slug): JsonResponse
    {
        $product = Product::query()
            ->with([
                'images',
                'variants' => fn ($q) => $q->where('is_active', true),
                'category',
                'sellerStore',
                'reviews' => fn ($q) => $q->with('user.profile')->latest()->limit(20),
            ])
            ->where('slug', $slug)
            ->where('is_active', true)
            ->firstOrFail();

        $related = Product::query()
            ->with(['images', 'category', 'sellerStore'])
            ->where('category_id', $product->category_id)
            ->where('id', '!=', $product->id)
            ->where('is_active', true)
            ->orderByDesc('sold_count')
            ->limit(4)
            ->get();

        return response()->json([
            'product' => $product,
            'related' => $related,
        ]);
    }

    public function storeDetail(string $slug): JsonResponse
    {
        $store = SellerStore::where('slug', $slug)
            ->where('is_active', true)
            ->withCount(['products' => fn ($q) => $q->where('is_active', true)])
            ->firstOrFail();

        $products = Product::query()
            ->with(['images', 'category', 'sellerStore'])
            ->where('seller_store_id', $store->id)
            ->where('is_active', true)
            ->orderByDesc('sold_count')
            ->paginate(16);

        return response()->json([
            'store' => $store,
            'products' => $products,
        ]);
    }
}
