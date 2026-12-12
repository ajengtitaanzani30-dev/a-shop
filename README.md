# A SHOP — Modern E-Commerce Marketplace

> **"Everything You Need, All in One Place."**

A SHOP adalah aplikasi marketplace modern bernuansa elegan **Pink & Ivory** dengan fitur lengkap untuk **Customer**, **Seller**, dan **Admin**, menggunakan **Next.js (TypeScript + Tailwind CSS)** di sisi frontend, **Laravel API + Sanctum** di sisi backend, **PostgreSQL (`ashop_db`)** sebagai database utama, dan integrasi pembayaran **QRIS Dinamis** dengan verifikasi webhook.

---

## Arsitektur & Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts, QRCode
- **Backend**: Laravel 13 REST API, PHP 8.3+, Laravel Sanctum (Bearer Token Auth), RBAC Middleware (`customer`, `seller`, `admin`)
- **Database**: PostgreSQL 18 (`ashop_db`) dengan 22+ tabel relasional, constraint `CHECK (stock >= 0)`, transaksi checkout `lockForUpdate()`, `NUMERIC(14,2)` untuk nominal uang, dan `TIMESTAMPTZ`
- **Payment Gateway**: Adapter QRIS modular (`SandboxMockQrisAdapter` dengan payload EMVCo + HMAC-SHA512 webhook verification, serta `MidtransQrisAdapter` siap produksi)

---

## Persyaratan Instalasi

- **PHP** `>= 8.3` dengan ekstensi aktif: `pdo_pgsql`, `pgsql`, `mbstring`, `openssl`, `curl`, `fileinfo`, `gd`
- **Composer** `>= 2.6`
- **Node.js** `>= 20` & **npm**
- **PostgreSQL** `>= 15` (teruji di PostgreSQL 18)

### Mengaktifkan Ekstensi PostgreSQL di PHP (Windows / Laragon)

Buka file `php.ini` yang aktif (cek lokasi via `php --ini`), lalu hilangkan tanda `;` pada baris berikut:

```ini
extension=pdo_pgsql
extension=pgsql
```

---

## 1. Membuat Database PostgreSQL (`ashop_db`)

Jalankan `psql` atau pgAdmin, lalu buat database:

```sql
CREATE DATABASE ashop_db;
```

Atau via CLI:

```bash
psql -U postgres -h 127.0.0.1 -c "CREATE DATABASE ashop_db;"
```

---

## 2. Konfigurasi & Menjalankan Backend (Laravel API)

1. Masuk ke folder `backend`:
   ```bash
   cd backend
   ```
2. Install dependensi PHP (jika belum):
   ```bash
   composer install
   ```
3. Salin `.env.example` ke `.env` (atau edit `.env`) dan sesuaikan koneksi PostgreSQL:
   ```env
   APP_URL=http://localhost:8000

   DB_CONNECTION=pgsql
   DB_HOST=127.0.0.1
   DB_PORT=5432
   DB_DATABASE=ashop_db
   DB_USERNAME=postgres
   DB_PASSWORD=PASSWORD_POSTGRES_ANDA

   CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

   QRIS_DRIVER=sandbox_mock
   QRIS_EXPIRY_MINUTES=15
   QRIS_WEBHOOK_SECRET=ashop-sandbox-webhook-secret-2026
   ```
4. Generate application key & storage link:
   ```bash
   php artisan key:generate
   php artisan storage:link
   ```
5. Jalankan database migration:
   ```bash
   php artisan migrate
   ```
6. Jalankan database seeder (8 kategori, 48 produk realistis, akun demo, voucher, contoh order & ulasan):
   ```bash
   php artisan db:seed
   ```
7. Jalankan server API lokal:
   ```bash
   php artisan serve --host=127.0.0.1 --port=8000
   ```

> **Catatan**: Jika `pdo_pgsql` belum diaktifkan secara global di `php.ini`, `php artisan serve` akan menjalankan child process PHP tanpa flag `-d`. Sebagai gantinya, jalankan built-in PHP server langsung dari folder `backend/public` agar ekstensi PostgreSQL termuat dan `server.php` menemukan `public/index.php`:
> ```bash
> cd public
> php -d extension=pdo_pgsql -d extension=pgsql -S 127.0.0.1:8000 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php
> ```

---

## 3. Konfigurasi & Menjalankan Frontend (Next.js)

1. Masuk ke folder `frontend`:
   ```bash
   cd frontend
   ```
2. Install dependensi Node.js:
   ```bash
   npm install
   ```
3. Pastikan file `.env.local` berisi:
   ```env
   NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
   NEXT_PUBLIC_APP_NAME=A SHOP
   ```
4. Jalankan mode development:
   ```bash
   npm run dev
   ```
   Atau build & start produksi:
   ```bash
   npm run build
   npm run start
   ```
5. Buka browser di `http://localhost:3000` (atau `http://127.0.0.1:3000`).

---

## 4. Cara Mengaktifkan Payment Gateway QRIS (Sandbox & Midtrans)

A SHOP menggunakan pola Adapter (`App\Services\Qris\QrisGatewayInterface`):

### A. Mode Sandbox / Mock (`QRIS_DRIVER=sandbox_mock`)
- Digunakan secara default saat kredensial Midtrans belum tersedia.
- Menghasilkan payload QRIS EMVCo dinamis unik + CRC16, masa berlaku countdown (`QRIS_EXPIRY_MINUTES`), dan menampilkan label jelas **MODE SANDBOX / MOCK**.
- Status pembayaran **tidak pernah** otomatis sukses hanya karena QR tampil; halaman pembayaran menyediakan tombol **Simulasi Webhook (PAID / FAILED / EXPIRED)** yang memanggil `POST /api/webhooks/qris` dengan signature HMAC-SHA512 yang valid dan dicatat pada tabel `payment_webhooks`.

### B. Mode Midtrans QRIS (`QRIS_DRIVER=midtrans`)
1. Daftar akun di Midtrans Dashboard (Sandbox atau Production).
2. Atur konfigurasi di `backend/.env`:
   ```env
   QRIS_DRIVER=midtrans
   MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxxxxxx
   MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxxxx
   MIDTRANS_IS_SANDBOX=true
   ```
3. Pada Midtrans Dashboard -> **Settings -> Configuration -> Payment Notification URL**, arahkan webhook ke:
   `https://<domain-anda>/api/webhooks/qris` (dengan header `X-Gateway-Provider: midtrans` atau gunakan tunnel ngrok saat pengujian lokal).
4. `MidtransQrisAdapter` akan memverifikasi `signature_key` (`SHA512(order_id + status_code + gross_amount + server_key)`) secara otomatis.

---

## 5. Akun Demo & Kode Voucher Pengujian

Semua akun demo menggunakan password: **`Password123!`**

| Role | Email | Hak Akses |
| :--- | :--- | :--- |
| **Customer** | `customer@ashop.id` | Belanja, keranjang, checkout QRIS, wishlist, ulasan, profil |
| **Seller** | `seller.glow@ashop.id` | Seller Dashboard (Velvet Glow Official) |
| **Seller** | `seller.atelier@ashop.id` | Seller Dashboard (Maison Rose Atelier) |
| **Admin** | `admin@ashop.id` | Admin Control Center (akses penuh) |

**Kode Voucher Aktif**:
- `ASHOP10` — Diskon 10% (maks. Rp 75.000, min. belanja Rp 150.000)
- `PINKFEST` — Potongan Rp 35.000 (min. belanja Rp 250.000)
- `HEMAT50K` — Potongan Rp 50.000 (min. belanja Rp 500.000)
