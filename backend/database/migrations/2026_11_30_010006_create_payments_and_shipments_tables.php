<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->nullable()->constrained('orders')->cascadeOnDelete();
            $table->string('checkout_group', 64)->index();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->string('transaction_id', 80)->unique();
            $table->string('gateway_provider', 40)->default('sandbox_mock');
            $table->boolean('is_sandbox')->default(true);
            $table->string('payment_method', 30)->default('QRIS');
            $table->decimal('amount', 14, 2);
            $table->string('status', 20)->default('PENDING')->index(); // PENDING, PAID, FAILED, EXPIRED, REFUNDED
            $table->text('qris_payload');
            $table->text('qris_image_url')->nullable();
            $table->string('gateway_reference', 120)->nullable();
            $table->timestampTz('expires_at')->index();
            $table->timestampTz('paid_at')->nullable();
            $table->timestampTz('failed_at')->nullable();
            $table->jsonb('raw_response')->nullable();
            $table->timestampsTz();

            $table->index(['user_id', 'status']);
        });

        Schema::create('payment_webhooks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->string('gateway_provider', 40);
            $table->string('event_type', 80);
            $table->string('external_id', 120)->nullable()->index();
            $table->boolean('signature_valid')->default(false);
            $table->jsonb('headers')->nullable();
            $table->jsonb('payload');
            $table->string('processing_status', 30)->default('received'); // received, processed, rejected, failed
            $table->text('error_message')->nullable();
            $table->timestampTz('processed_at')->nullable();
            $table->timestampsTz();
        });

        Schema::create('shipments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained('orders')->cascadeOnDelete();
            $table->string('courier_code', 30);
            $table->string('courier_service', 80);
            $table->string('tracking_number', 100)->nullable()->index();
            $table->decimal('shipping_cost', 14, 2)->default(0);
            $table->string('status', 30)->default('pending')->index(); // pending, packed, shipped, in_transit, delivered
            $table->timestampTz('shipped_at')->nullable();
            $table->timestampTz('delivered_at')->nullable();
            $table->jsonb('tracking_history')->nullable();
            $table->timestampsTz();
        });

        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('payment_id')->constrained('payments')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->decimal('amount', 14, 2);
            $table->text('reason');
            $table->string('status', 30)->default('requested')->index(); // requested, approved, processed, rejected
            $table->foreignId('processed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('processed_at')->nullable();
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('refunds');
        Schema::dropIfExists('shipments');
        Schema::dropIfExists('payment_webhooks');
        Schema::dropIfExists('payments');
    }
};
