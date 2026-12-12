<?php

namespace App\Services\Qris;

use App\Models\Payment;
use Illuminate\Http\Request;

class SandboxMockQrisAdapter implements QrisGatewayInterface
{
    public function providerName(): string
    {
        return 'sandbox_mock';
    }

    public function isSandbox(): bool
    {
        return true;
    }

    public function createDynamicQris(Payment $payment, string $customerName, string $customerEmail): array
    {
        $amountStr = number_format($payment->amount, 0, '.', '');
        $merchantName = 'A SHOP MARKETPLACE';
        $merchantCity = 'JAKARTA';

        // Build EMVCo QRIS-compliant dynamic string with Tag 54 (Amount), Tag 62 (Reference), and Tag 63 (CRC16)
        $tlv = static function (string $id, string $value): string {
            $len = str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT);

            return $id.$len.$value;
        };

        $merchantAccount = $tlv('00', 'ID.CO.ASHOP.SANDBOX')
            .$tlv('01', '936009990000123456')
            .$tlv('02', $payment->transaction_id);

        $additionalData = $tlv('01', $payment->transaction_id)
            .$tlv('07', 'ASHOPWEB');

        $payloadWithoutCrc =
            $tlv('00', '01')
            .$tlv('01', '12') // 12 = Dynamic QRIS
            .$tlv('26', $merchantAccount)
            .$tlv('52', '5999')
            .$tlv('53', '360') // IDR
            .$tlv('54', $amountStr)
            .$tlv('58', 'ID')
            .$tlv('59', substr($merchantName, 0, 25))
            .$tlv('60', substr($merchantCity, 0, 15))
            .$tlv('62', $additionalData)
            .'6304';

        $crc = $this->crc16Ccitt($payloadWithoutCrc);
        $qrisPayload = $payloadWithoutCrc.$crc;

        return [
            'qris_payload' => $qrisPayload,
            'qris_image_url' => null,
            'gateway_reference' => 'SBX-'.$payment->transaction_id,
            'raw_response' => [
                'mode' => 'SANDBOX_MOCK',
                'notice' => 'Simulasi QRIS Sandbox — bukan transaksi perbankan nyata.',
                'transaction_id' => $payment->transaction_id,
                'amount' => $payment->amount,
                'currency' => 'IDR',
                'customer_name' => $customerName,
                'expires_at' => $payment->expires_at->toIso8601String(),
            ],
        ];
    }

    public function verifyWebhookSignature(Request $request, array $payload): bool
    {
        $secret = (string) config('qris.webhook_secret');
        $signature = (string) $request->header('X-Qris-Signature', $payload['signature'] ?? '');

        if ($secret === '' || $signature === '') {
            return false;
        }

        $expected = hash_hmac(
            'sha512',
            ($payload['transaction_id'] ?? '').'|'.($payload['status'] ?? '').'|'.($payload['amount'] ?? ''),
            $secret
        );

        return hash_equals($expected, $signature);
    }

    public function parseWebhookPayload(array $payload): array
    {
        return [
            'transaction_id' => (string) ($payload['transaction_id'] ?? ''),
            'status' => strtoupper((string) ($payload['status'] ?? 'PENDING')),
            'event_type' => (string) ($payload['event_type'] ?? 'qris.payment.update'),
            'gateway_reference' => (string) ($payload['gateway_reference'] ?? ''),
        ];
    }

    public static function signPayload(string $transactionId, string $status, string|int|float $amount): string
    {
        $secret = (string) config('qris.webhook_secret');

        return hash_hmac('sha512', "{$transactionId}|{$status}|{$amount}", $secret);
    }

    private function crc16Ccitt(string $data): string
    {
        $crc = 0xFFFF;
        $length = strlen($data);
        for ($i = 0; $i < $length; $i++) {
            $crc ^= (ord($data[$i]) << 8);
            for ($j = 0; $j < 8; $j++) {
                if (($crc & 0x8000) !== 0) {
                    $crc = (($crc << 1) ^ 0x1021) & 0xFFFF;
                } else {
                    $crc = ($crc << 1) & 0xFFFF;
                }
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }
}
