<?php

namespace App\Services\Qris;

use App\Models\Payment;
use Illuminate\Http\Request;

interface QrisGatewayInterface
{
    public function providerName(): string;

    public function isSandbox(): bool;

    /**
     * Create a dynamic QRIS transaction at the gateway or sandbox adapter.
     *
     * @return array{
     *     qris_payload: string,
     *     qris_image_url: ?string,
     *     gateway_reference: string,
     *     raw_response: array
     * }
     */
    public function createDynamicQris(Payment $payment, string $customerName, string $customerEmail): array;

    /**
     * Verify incoming webhook signature from gateway.
     */
    public function verifyWebhookSignature(Request $request, array $payload): bool;

    /**
     * Normalize webhook payload into standard fields:
     * transaction_id, status (PAID|FAILED|EXPIRED|REFUNDED|PENDING), event_type, gateway_reference
     */
    public function parseWebhookPayload(array $payload): array;
}
