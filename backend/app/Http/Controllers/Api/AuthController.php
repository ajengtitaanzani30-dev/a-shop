<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cart;
use App\Models\SellerStore;
use App\Models\User;
use App\Models\UserProfile;
use App\Services\AuditService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'role' => ['nullable', Rule::in(['customer', 'seller'])],
            'store_name' => ['required_if:role,seller', 'nullable', 'string', 'max:120'],
            'store_city' => ['nullable', 'string', 'max:100'],
        ]);

        $role = $validated['role'] ?? 'customer';

        $user = DB::transaction(function () use ($validated, $role) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => strtolower($validated['email']),
                'phone' => $validated['phone'] ?? null,
                'role' => $role,
                'is_active' => true,
                'password' => $validated['password'],
                'email_verified_at' => now(),
                'last_login_at' => now(),
            ]);

            UserProfile::create(['user_id' => $user->id]);
            Cart::create(['user_id' => $user->id]);

            if ($role === 'seller') {
                $storeName = $validated['store_name'] ?? ($validated['name'].' Boutique');
                $baseSlug = Str::slug($storeName);
                $slug = $baseSlug.'-'.Str::lower(Str::random(4));

                SellerStore::create([
                    'user_id' => $user->id,
                    'name' => $storeName,
                    'slug' => $slug,
                    'city' => $validated['store_city'] ?? 'Jakarta Selatan',
                    'province' => 'DKI Jakarta',
                    'phone' => $validated['phone'] ?? null,
                    'verification_status' => 'pending',
                    'is_active' => true,
                ]);
            }

            NotificationService::notify(
                $user->id,
                'welcome',
                'Selamat Datang di A SHOP!',
                'Akun Anda berhasil dibuat. Nikmati pengalaman belanja elegan di A SHOP.',
                ['role' => $role]
            );

            return $user;
        });

        AuditService::log($user->id, 'auth.register', 'User', $user->id, null, ['role' => $role], null, $request);

        $token = $user->createToken('ashop-web')->plainTextToken;

        return response()->json([
            'message' => 'Registrasi berhasil.',
            'token' => $token,
            'user' => $this->serializeUser($user),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower($validated['email']))->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            AuditService::log(null, 'auth.login_failed', 'User', null, null, ['email' => $validated['email']], null, $request);

            return response()->json([
                'message' => 'Email atau kata sandi salah.',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun Anda sedang dinonaktifkan oleh admin.',
            ], 403);
        }

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken('ashop-web')->plainTextToken;

        AuditService::log($user->id, 'auth.login', 'User', $user->id, null, null, null, $request);

        return response()->json([
            'message' => 'Login berhasil.',
            'token' => $token,
            'user' => $this->serializeUser($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        AuditService::log($user->id, 'auth.logout', 'User', $user->id, null, null, null, $request);
        $user->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logout berhasil.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->serializeUser($request->user()),
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', strtolower($validated['email']))->first();
        if (! $user) {
            return response()->json([
                'message' => 'Jika email terdaftar, token reset password telah dibuat.',
            ]);
        }

        $plainToken = Str::random(48);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'token' => Hash::make($plainToken),
                'created_at' => now(),
            ]
        );

        AuditService::log($user->id, 'auth.forgot_password', 'User', $user->id, null, null, null, $request);

        $response = [
            'message' => 'Token reset password telah dibuat.',
        ];

        if (config('app.debug')) {
            $response['dev_reset_token'] = $plainToken;
            $response['notice'] = 'Mode pengembangan lokal: gunakan token ini di halaman Reset Password.';
        }

        return response()->json($response);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        $email = strtolower($validated['email']);
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $record || ! Hash::check($validated['token'], $record->token)) {
            return response()->json(['message' => 'Token reset password tidak valid.'], 422);
        }

        if (now()->diffInMinutes($record->created_at) > 60) {
            return response()->json(['message' => 'Token reset password telah kedaluwarsa.'], 422);
        }

        $user = User::where('email', $email)->firstOrFail();
        $user->update(['password' => $validated['password']]);
        $user->tokens()->delete();

        DB::table('password_reset_tokens')->where('email', $email)->delete();

        AuditService::log($user->id, 'auth.reset_password', 'User', $user->id, null, null, null, $request);

        return response()->json(['message' => 'Password berhasil diperbarui. Silakan login kembali.']);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:30'],
            'avatar_url' => ['nullable', 'string', 'max:500'],
            'gender' => ['nullable', Rule::in(['female', 'male', 'other'])],
            'birth_date' => ['nullable', 'date'],
            'bio' => ['nullable', 'string', 'max:500'],
        ]);

        $user->update([
            'name' => $validated['name'],
            'phone' => $validated['phone'] ?? $user->phone,
        ]);

        $user->profile()->updateOrCreate(
            ['user_id' => $user->id],
            [
                'avatar_url' => $validated['avatar_url'] ?? $user->profile?->avatar_url,
                'gender' => $validated['gender'] ?? $user->profile?->gender,
                'birth_date' => $validated['birth_date'] ?? $user->profile?->birth_date,
                'bio' => $validated['bio'] ?? $user->profile?->bio,
            ]
        );

        AuditService::log($user->id, 'profile.updated', 'User', $user->id, null, $validated, null, $request);

        return response()->json([
            'message' => 'Profil berhasil diperbarui.',
            'user' => $this->serializeUser($user->fresh()),
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        if (! Hash::check($validated['current_password'], $user->password)) {
            return response()->json(['message' => 'Kata sandi saat ini tidak sesuai.'], 422);
        }

        $user->update(['password' => $validated['password']]);
        AuditService::log($user->id, 'profile.password_changed', 'User', $user->id, null, null, null, $request);

        return response()->json(['message' => 'Kata sandi berhasil diubah.']);
    }

    private function serializeUser(User $user): array
    {
        $user->loadMissing(['profile', 'sellerStore', 'cart.items']);

        $cartCount = $user->cart?->items?->sum('quantity') ?? 0;
        $unreadNotifications = $user->notifications()->whereNull('read_at')->count();
        $wishlistCount = $user->wishlists()->count();

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role,
            'is_active' => $user->is_active,
            'profile' => $user->profile,
            'seller_store' => $user->sellerStore,
            'counts' => [
                'cart' => (int) $cartCount,
                'wishlist' => (int) $wishlistCount,
                'unread_notifications' => (int) $unreadNotifications,
            ],
        ];
    }
}
