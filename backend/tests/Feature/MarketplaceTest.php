<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\SellerStore;
use App\Models\User;
use App\Services\Qris\SandboxMockQrisAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MarketplaceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_homepage_and_catalog_return_seeded_categories_and_products(): void
    {
        $home = $this->getJson('/api/storefront/home');
        $home->assertStatus(200)
            ->assertJsonCount(8, 'categories')
            ->assertJsonStructure([
                'categories',
                'flash_sale',
                'best_sellers',
                'new_arrivals',
                'recommended',
                'vouchers',
                'flash_sale_ends_at',
            ]);

        $catalog = $this->getJson('/api/products?category=parfum&sort=price_asc');
        $catalog->assertStatus(200);
        $this->assertGreaterThanOrEqual(6, count($catalog->json('data')));
    }

    public function test_role_based_access_control_enforced(): void
    {
        $customer = User::where('email', 'customer@ashop.id')->firstOrFail();
        $seller = User::where('email', 'seller.glow@ashop.id')->firstOrFail();
        $admin = User::where('email', 'admin@ashop.id')->firstOrFail();

        $this->actingAs($customer)
            ->getJson('/api/seller/dashboard')
            ->assertStatus(403);

        $this->actingAs($customer)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(403);

        $this->actingAs($seller)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(403);

        $this->actingAs($seller)
            ->getJson('/api/seller/dashboard')
            ->assertStatus(200);

        $this->actingAs($admin)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200);
    }

    public function test_seller_cannot_modify_another_sellers_product(): void
    {
        $glowSeller = User::where('email', 'seller.glow@ashop.id')->firstOrFail();
        $atelierStore = SellerStore::where('slug', 'maison-rose-atelier')->firstOrFail();
        $atelierProduct = Product::where('seller_store_id', $atelierStore->id)->firstOrFail();

        $this->actingAs($glowSeller)
            ->putJson("/api/seller/products/{$atelierProduct->id}", ['name' => 'Hacked'])
            ->assertStatus(404);
    }

    public function test_cart_checkout_qris_webhook_and_stock_lifecycle(): void
    {
        $customer = User::where('email', 'customer@ashop.id')->firstOrFail();
        $product = Product::where('stock', '>=', 5)->firstOrFail();
        $initialStock = $product->stock;

        // Clear seeded cart first
        $this->actingAs($customer)->getJson('/api/cart')->assertStatus(200);

        // Reject quantity exceeding stock
        $this->actingAs($customer)
            ->postJson('/api/cart/items', [
                'product_id' => $product->id,
                'quantity' => $initialStock + 10,
            ])
            ->assertStatus(422);

        // Add 2 units
        $this->actingAs($customer)
            ->postJson('/api/cart/items', [
                'product_id' => $product->id,
                'quantity' => 2,
            ])
            ->assertStatus(201);

        // Checkout with buy_now & QRIS
        $checkoutRes = $this->actingAs($customer)
            ->postJson('/api/checkout', [
                'recipient_name' => 'Nadia Putri',
                'recipient_phone' => '081234567890',
                'shipping_address' => 'Jl. Senopati No. 88',
                'shipping_city' => 'Jakarta Selatan',
                'shipping_postal_code' => '12160',
                'courier_code' => 'sicepat',
                'payment_method' => 'QRIS',
                'buy_now' => [
                    'product_id' => $product->id,
                    'quantity' => 2,
                ],
            ]);

        $checkoutRes->assertStatus(201);
        $txId = $checkoutRes->json('payment.transaction_id');
        $amount = number_format((float) $checkoutRes->json('payment.amount'), 2, '.', '');

        $this->assertEquals($initialStock - 2, $product->fresh()->stock);

        // Invalid signature must be rejected
        $this->postJson('/api/webhooks/qris', [
            'provider' => 'sandbox_mock',
            'transaction_id' => $txId,
            'status' => 'PAID',
            'amount' => $amount,
        ], ['X-Qris-Signature' => 'invalid-signature'])->assertStatus(401);

        // Valid signed webhook must mark PAID
        $signature = SandboxMockQrisAdapter::signPayload($txId, 'PAID', $amount);
        $this->postJson('/api/webhooks/qris', [
            'provider' => 'sandbox_mock',
            'transaction_id' => $txId,
            'status' => 'PAID',
            'amount' => $amount,
            'gateway_reference' => 'SBX-TEST-001',
        ], [
            'X-Qris-Signature' => $signature,
            'X-Gateway-Provider' => 'sandbox_mock',
        ])->assertStatus(200);

        $payment = Payment::where('transaction_id', $txId)->firstOrFail();
        $this->assertEquals('PAID', $payment->status);

        $order = Order::findOrFail($payment->order_id);
        $this->assertEquals('paid', $order->status);
    }

    public function test_expired_qris_restores_stock(): void
    {
        $customer = User::where('email', 'customer@ashop.id')->firstOrFail();
        $product = Product::where('stock', '>=', 4)->firstOrFail();
        $initialStock = $product->stock;

        $checkoutRes = $this->actingAs($customer)
            ->postJson('/api/checkout', [
                'recipient_name' => 'Nadia Putri',
                'recipient_phone' => '081234567890',
                'shipping_address' => 'Jl. Senopati No. 88',
                'shipping_city' => 'Jakarta Selatan',
                'shipping_postal_code' => '12160',
                'courier_code' => 'jne',
                'payment_method' => 'QRIS',
                'buy_now' => [
                    'product_id' => $product->id,
                    'quantity' => 3,
                ],
            ]);

        $checkoutRes->assertStatus(201);
        $txId = $checkoutRes->json('payment.transaction_id');
        $this->assertEquals($initialStock - 3, $product->fresh()->stock);

        $this->actingAs($customer)
            ->postJson("/api/payments/{$txId}/sandbox-simulate", ['status' => 'EXPIRED'])
            ->assertStatus(200);

        $this->assertEquals($initialStock, $product->fresh()->stock);
        $this->assertEquals('EXPIRED', Payment::where('transaction_id', $txId)->value('status'));
    }

    public function test_only_completed_order_can_submit_review(): void
    {
        $customer = User::where('email', 'customer@ashop.id')->firstOrFail();
        $paidOrder = Order::with('items')
            ->where('user_id', $customer->id)
            ->where('status', 'paid')
            ->firstOrFail();

        $this->actingAs($customer)
            ->postJson('/api/reviews', [
                'order_item_id' => $paidOrder->items->first()->id,
                'rating' => 5,
                'comment' => 'Belum selesai tapi coba review',
            ])
            ->assertStatus(422);

        $completedOrder = Order::with('items')
            ->where('user_id', $customer->id)
            ->where('status', 'completed')
            ->firstOrFail();

        $this->actingAs($customer)
            ->postJson('/api/reviews', [
                'order_item_id' => $completedOrder->items->first()->id,
                'rating' => 5,
                'comment' => 'Produk sangat memuaskan dan pengiriman rapi!',
            ])
            ->assertStatus(201);
    }
}
