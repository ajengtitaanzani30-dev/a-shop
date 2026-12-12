<?php

namespace App\Services\Qris;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class MidtransQrisAdapter implements QrisGatewayInterface
{
    public function providerName(): string
    {
        return 'midtrans';
    }

    public function isSandbox(): bool
    {
        return (bool) config('qris.midtrans.is_sandbox', true);
    }

    public function createDynamicQris(Payment $payment, string $customerName, string $customerEmail): array
    {
        $serverKey = (string) config('qris.midtrans.server_key');
        if ($serverKey === '') {
            throw new RuntimeException('MIDTRANS_SERVER_KEY belum dikonfigurasi.');
        }

        $baseUrl = $this->isSandbox()
            ? 'https://api.sandbox.midtrans.com/v2/charge'
            : 'https://api.midtrans.com/v2/charge';

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->post($baseUrl, [
                'payment_type' => 'qris',
                'transaction_details' => [
                    'order_id' => $payment->transaction_id,
                    'gross_amount' => (int) round($payment->amount),
                ],
                'customer_details' => [
                    'first_name' => $customerName,
                    'email' => $customerEmail,
                ],
                'qris' => [
                    'acquirer' => 'gopay',
                ],
                'custom_expiry' => [
                    'order_time' => now()->format('Y-m-d H:i:s O'),
                    'expiry_duration' => (int) config('qris.expiry_minutes', 15),
                    'unit' => 'minute',
                ],
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Midtrans QRIS charge gagal: '.$response->body());
        }

        $data = $response->json();
        $qrImageUrl = null;
        if (! empty($data['actions']) && is_array($data['actions'])) {
            foreach ($data['actions'] as $action) {
                if (($action['name'] ?? '') === 'generate-qr-code') {
                    $qrImageUrl = $action['url'] ?? null;
                    break;
                }
            }
        }

        return [
            'qris_payload' => (string) ($data['qr_string'] ?? $qrImageUrl ?? ''),
            'qris_image_url' => $qrImageUrl,
            'gateway_reference' => (string) ($data['transaction_id'] ?? $payment->transaction_id),
            'raw_response' => is_array($data) ? $data : [],
        ];
    }

    public function verifyWebhookSignature(Request $request, array $payload): bool
    {
        $serverKey = (string) config('qris.midtrans.server_key');
        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = (string) ($payload['signature_key'] ?? '');

        if ($serverKey === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId.$statusCode.$grossAmount.$serverKey);

        return hash_equals($expected, $signatureKey);
    }

    public function parseWebhookPayload(array $payload): array
    {
        $txStatus = strtolower((string) ($payload['transaction_status'] ?? 'pending'));

        $mapped = match ($txStatus) {
            'settlement', 'capture' => 'PAID',
            'expire' => 'EXPIRED',
            'cancel', 'deny', 'failure' => 'FAILED',
            'refund', 'partial_refund' => 'REFUNDED',
            default => 'PENDING',
        };

        return [
            'transaction_id' => (string) ($payload['order_id'] ?? ''),
            'status' => $mapped,
            'event_type' => 'midtrans.'.$txStatus,
            'gateway_reference' => (string) ($payload['transaction_id'] ?? ''),
        ];
    }
}
