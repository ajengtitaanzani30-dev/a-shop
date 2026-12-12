<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Payment extends Model
{
    protected $fillable = [
        'order_id',
        'checkout_group',
        'user_id',
        'transaction_id',
        'gateway_provider',
        'is_sandbox',
        'payment_method',
        'amount',
        'status',
        'qris_payload',
        'qris_image_url',
        'gateway_reference',
        'expires_at',
        'paid_at',
        'failed_at',
        'raw_response',
    ];

    protected function casts(): array
    {
        return [
            'is_sandbox' => 'boolean',
            'amount' => 'float',
            'expires_at' => 'datetime',
            'paid_at' => 'datetime',
            'failed_at' => 'datetime',
            'raw_response' => 'array',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function webhooks(): HasMany
    {
        return $this->hasMany(PaymentWebhook::class);
    }
}
