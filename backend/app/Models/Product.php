<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'seller_store_id',
        'category_id',
        'name',
        'slug',
        'sku',
        'description',
        'price',
        'discount_price',
        'stock',
        'sold_count',
        'rating_avg',
        'review_count',
        'weight_grams',
        'is_flash_sale',
        'flash_sale_end_at',
        'is_featured',
        'is_active',
    ];

    protected $appends = [
        'effective_price',
        'discount_percentage',
        'primary_image',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'float',
            'discount_price' => 'float',
            'stock' => 'integer',
            'sold_count' => 'integer',
            'rating_avg' => 'float',
            'review_count' => 'integer',
            'weight_grams' => 'integer',
            'is_flash_sale' => 'boolean',
            'flash_sale_end_at' => 'datetime',
            'is_featured' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function getEffectivePriceAttribute(): float
    {
        if ($this->discount_price !== null && $this->discount_price > 0 && $this->discount_price < $this->price) {
            return (float) $this->discount_price;
        }

        return (float) $this->price;
    }

    public function getDiscountPercentageAttribute(): int
    {
        if ($this->price <= 0 || $this->discount_price === null || $this->discount_price >= $this->price) {
            return 0;
        }

        return (int) round((($this->price - $this->discount_price) / $this->price) * 100);
    }

    public function getPrimaryImageAttribute(): ?string
    {
        if ($this->relationLoaded('images') && $this->images->isNotEmpty()) {
            $primary = $this->images->firstWhere('is_primary', true) ?? $this->images->first();

            return $primary?->image_url;
        }

        return null;
    }

    public function sellerStore(): BelongsTo
    {
        return $this->belongsTo(SellerStore::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class)->latest();
    }
}
