<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Shipment extends Model
{
    protected $fillable = [
        'order_id',
        'courier_code',
        'courier_service',
        'tracking_number',
        'shipping_cost',
        'status',
        'shipped_at',
        'delivered_at',
        'tracking_history',
    ];

    protected function casts(): array
    {
        return [
            'shipping_cost' => 'float',
            'shipped_at' => 'datetime',
            'delivered_at' => 'datetime',
            'tracking_history' => 'array',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
