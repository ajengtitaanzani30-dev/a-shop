<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);

        return response()->json($this->formatCart($cart));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'product_variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'quantity' => ['required', 'integer', 'min:1', 'max:99'],
        ]);

        $product = Product::with('sellerStore')->findOrFail($validated['product_id']);
        if (! $product->is_active || ! $product->sellerStore?->is_active) {
            return response()->json(['message' => 'Produk tidak tersedia.'], 422);
        }

        $variantId = $validated['product_variant_id'] ?? null;
        $availableStock = $product->stock;

        if ($variantId !== null) {
            $variant = ProductVariant::where('id', $variantId)
                ->where('product_id', $product->id)
                ->where('is_active', true)
                ->first();

            if (! $variant) {
                return response()->json(['message' => 'Variasi produk tidak valid.'], 422);
            }
            $availableStock = $variant->stock;
        }

        if ($availableStock < 1) {
            return response()->json(['message' => 'Stok produk habis.'], 422);
        }

        $cart = $this->getOrCreateCart($request->user()->id);

        $existing = CartItem::where('cart_id', $cart->id)
            ->where('product_id', $product->id)
            ->when(
                $variantId === null,
                fn ($q) => $q->whereNull('product_variant_id'),
                fn ($q) => $q->where('product_variant_id', $variantId)
            )
            ->first();

        $newQty = ($existing?->quantity ?? 0) + (int) $validated['quantity'];
        if ($newQty > $availableStock) {
            return response()->json([
                'message' => "Jumlah melebihi stok tersedia ({$availableStock} item).",
            ], 422);
        }

        if ($existing) {
            $existing->update([
                'quantity' => $newQty,
                'is_selected' => true,
            ]);
        } else {
            CartItem::create([
                'cart_id' => $cart->id,
                'product_id' => $product->id,
                'product_variant_id' => $variantId,
                'quantity' => $newQty,
                'is_selected' => true,
            ]);
        }

        return response()->json([
            'message' => 'Produk berhasil ditambahkan ke keranjang.',
            ...$this->formatCart($cart->fresh()),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);
        $item = CartItem::where('cart_id', $cart->id)->where('id', $id)->with(['product', 'variant'])->firstOrFail();

        $validated = $request->validate([
            'quantity' => ['sometimes', 'integer', 'min:1', 'max:99'],
            'is_selected' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['quantity'])) {
            $availableStock = $item->variant ? $item->variant->stock : $item->product->stock;
            if ($validated['quantity'] > $availableStock) {
                return response()->json([
                    'message' => "Stok maksimal tersedia hanya {$availableStock} unit.",
                ], 422);
            }
        }

        $item->update($validated);

        return response()->json([
            'message' => 'Keranjang diperbarui.',
            ...$this->formatCart($cart->fresh()),
        ]);
    }

    public function toggleSelectAll(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'is_selected' => ['required', 'boolean'],
        ]);

        $cart = $this->getOrCreateCart($request->user()->id);
        CartItem::where('cart_id', $cart->id)->update(['is_selected' => $validated['is_selected']]);

        return response()->json($this->formatCart($cart->fresh()));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $cart = $this->getOrCreateCart($request->user()->id);
        CartItem::where('cart_id', $cart->id)->where('id', $id)->delete();

        return response()->json([
            'message' => 'Item dihapus dari keranjang.',
            ...$this->formatCart($cart->fresh()),
        ]);
    }

    private function getOrCreateCart(int $userId): Cart
    {
        return Cart::firstOrCreate(['user_id' => $userId]);
    }

    private function formatCart(Cart $cart): array
    {
        $items = $cart->items()
            ->with(['product.images', 'product.sellerStore', 'variant'])
            ->orderByDesc('created_at')
            ->get()
            ->filter(fn (CartItem $item) => $item->product && $item->product->sellerStore);

        $formatted = $items->map(function (CartItem $item) {
            $product = $item->product;
            $variant = $item->variant;
            $unitPrice = $variant?->price_override ?? $product->effective_price;
            $originalPrice = $variant?->price_override ?? $product->price;
            $availableStock = $variant ? $variant->stock : $product->stock;

            return [
                'id' => $item->id,
                'product_id' => $product->id,
                'product_variant_id' => $item->product_variant_id,
                'product_name' => $product->name,
                'product_slug' => $product->slug,
                'product_image' => $variant?->image_url ?? $product->primary_image,
                'store' => [
                    'id' => $product->sellerStore->id,
                    'name' => $product->sellerStore->name,
                    'slug' => $product->sellerStore->slug,
                    'city' => $product->sellerStore->city,
                ],
                'variant_label' => $variant
                    ? trim(collect([$variant->size, $variant->color])->filter()->implode(' / '))
                    : null,
                'unit_price' => (float) $unitPrice,
                'original_price' => (float) $originalPrice,
                'quantity' => (int) $item->quantity,
                'available_stock' => (int) $availableStock,
                'is_selected' => (bool) $item->is_selected,
                'line_total' => (float) ($unitPrice * $item->quantity),
            ];
        });

        $selectedItems = $formatted->where('is_selected', true);
        $selectedSubtotal = (float) $selectedItems->sum('line_total');
        $totalQty = (int) $formatted->sum('quantity');
        $selectedQty = (int) $selectedItems->sum('quantity');

        return [
            'cart_id' => $cart->id,
            'items' => $formatted->values(),
            'summary' => [
                'total_items' => $totalQty,
                'selected_items' => $selectedQty,
                'selected_subtotal' => $selectedSubtotal,
                'estimated_total' => $selectedSubtotal,
            ],
        ];
    }
}
