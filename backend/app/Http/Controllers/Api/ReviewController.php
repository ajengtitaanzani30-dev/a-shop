<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\SellerStore;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    public function eligibleItems(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $items = OrderItem::with(['order.sellerStore', 'product.images', 'review'])
            ->whereHas('order', function ($q) use ($userId) {
                $q->where('user_id', $userId)
                    ->whereIn('status', ['delivered', 'completed']);
            })
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['items' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_item_id' => ['required', 'integer', 'exists:order_items,id'],
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
            'images' => ['nullable', 'array', 'max:4'],
            'images.*' => ['string', 'max:500'],
        ]);

        $userId = $request->user()->id;

        $orderItem = OrderItem::with(['order', 'product', 'review'])
            ->findOrFail($validated['order_item_id']);

        if ($orderItem->order->user_id !== $userId) {
            return response()->json(['message' => 'Anda tidak berhak mengulas pesanan ini.'], 403);
        }

        if (! in_array($orderItem->order->status, ['delivered', 'completed'], true)) {
            return response()->json(['message' => 'Ulasan hanya dapat diberikan setelah pesanan selesai/diterima.'], 422);
        }

        if ($orderItem->review) {
            return response()->json(['message' => 'Produk dalam pesanan ini sudah Anda ulas.'], 422);
        }

        $review = DB::transaction(function () use ($validated, $userId, $orderItem) {
            $review = Review::create([
                'user_id' => $userId,
                'product_id' => $orderItem->product_id,
                'order_id' => $orderItem->order_id,
                'order_item_id' => $orderItem->id,
                'rating' => $validated['rating'],
                'comment' => $validated['comment'] ?? null,
                'images' => $validated['images'] ?? [],
                'is_verified_purchase' => true,
            ]);

            $productStats = Review::where('product_id', $orderItem->product_id)
                ->selectRaw('COUNT(*) as cnt, COALESCE(AVG(rating), 0) as avg_rating')
                ->first();

            Product::where('id', $orderItem->product_id)->update([
                'review_count' => (int) $productStats->cnt,
                'rating_avg' => round((float) $productStats->avg_rating, 2),
            ]);

            $storeId = $orderItem->product->seller_store_id;
            $storeAvg = Product::where('seller_store_id', $storeId)
                ->where('review_count', '>', 0)
                ->avg('rating_avg');

            if ($storeAvg !== null) {
                SellerStore::where('id', $storeId)->update([
                    'rating_avg' => round((float) $storeAvg, 2),
                ]);
            }

            return $review->load('user.profile');
        });

        AuditService::log($userId, 'review.created', 'Review', $review->id, null, ['product_id' => $orderItem->product_id, 'rating' => $review->rating], null, $request);

        return response()->json([
            'message' => 'Terima kasih atas ulasan Anda!',
            'review' => $review,
        ], 201);
    }
}
