<?php

return [
    'driver' => env('QRIS_DRIVER', 'sandbox_mock'),
    'expiry_minutes' => (int) env('QRIS_EXPIRY_MINUTES', 15),
    'webhook_secret' => env('QRIS_WEBHOOK_SECRET', 'ashop-sandbox-webhook-secret-2026'),
    'midtrans' => [
        'server_key' => env('MIDTRANS_SERVER_KEY', ''),
        'client_key' => env('MIDTRANS_CLIENT_KEY', ''),
        'is_sandbox' => filter_var(env('MIDTRANS_IS_SANDBOX', true), FILTER_VALIDATE_BOOLEAN),
    ],
];
