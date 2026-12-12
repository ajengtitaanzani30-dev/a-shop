<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Voucher;
use App\Models\VoucherUsage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VoucherController extends Controller
{
    public function publicList(): JsonResponse
    {
        $vouchers = Voucher::where('is_active', true)
            ->where(function ($q) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', now());
            })
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['vouchers' => $vouchers]);
    }

    public function validateCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'subtotal' => ['required', 'numeric', 'min:0'],
        ]);

        $voucher = Voucher::whereRaw('UPPER(code) = ?', [strtoupper(trim($validated['code']))])
            ->where('is_active', true)
            ->first();

        if (! $voucher) {
            return response()->json(['message' => 'Kode voucher tidak ditemukan atau tidak aktif.'], 422);
        }

        if ($voucher->starts_at && $voucher->starts_at->isFuture()) {
            return response()->json(['message' => 'Voucher belum berlaku.'], 422);
        }

        if ($voucher->expires_at && $voucher->expires_at->isPast()) {
            return response()->json(['message' => 'Voucher sudah kedaluwarsa.'], 422);
        }

        if ($voucher->usage_limit !== null && $voucher->used_count >= $voucher->usage_limit) {
            return response()->json(['message' => 'Kuota voucher sudah habis.'], 422);
        }

        $userUsedCount = VoucherUsage::where('voucher_id', $voucher->id)
            ->where('user_id', $request->user()->id)
            ->count();

        if ($userUsedCount >= $voucher->per_user_limit) {
            return response()->json(['message' => 'Anda sudah mencapai batas penggunaan voucher ini.'], 422);
        }

        $subtotal = (float) $validated['subtotal'];
        if ($subtotal < $voucher->min_purchase) {
            return response()->json([
                'message' => 'Minimal pembelian untuk voucher ini adalah Rp '.number_format($voucher->min_purchase, 0, ',', '.'),
            ], 422);
        }

        $discount = self::calculateDiscount($voucher, $subtotal);

        return response()->json([
            'valid' => true,
            'voucher' => $voucher,
            'discount_amount' => $discount,
        ]);
    }

    public static function calculateDiscount(Voucher $voucher, float $subtotal): float
    {
        if ($voucher->discount_type === 'fixed') {
            return min((float) $voucher->discount_value, $subtotal);
        }

        $discount = $subtotal * ((float) $voucher->discount_value / 100);
        if ($voucher->max_discount !== null && $voucher->max_discount > 0) {
            $discount = min($discount, (float) $voucher->max_discount);
        }

        return round(min($discount, $subtotal), 2);
    }
}
