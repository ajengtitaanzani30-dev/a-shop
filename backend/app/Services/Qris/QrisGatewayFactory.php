<?php

namespace App\Services\Qris;

class QrisGatewayFactory
{
    public static function make(?string $provider = null): QrisGatewayInterface
    {
        $driver = $provider ?? config('qris.driver', 'sandbox_mock');

        if ($driver === 'midtrans' && (string) config('qris.midtrans.server_key') !== '') {
            return new MidtransQrisAdapter();
        }

        return new SandboxMockQrisAdapter();
    }
}
