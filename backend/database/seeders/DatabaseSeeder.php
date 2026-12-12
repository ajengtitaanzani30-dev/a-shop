<?php

namespace Database\Seeders;

use App\Models\Address;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\Review;
use App\Models\SellerStore;
use App\Models\Shipment;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\UserProfile;
use App\Models\Voucher;
use App\Models\Wishlist;
use App\Services\Qris\SandboxMockQrisAdapter;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $this->seedSystemSettings();
            $users = $this->seedUsersAndStores();
            $categories = $this->seedCategories();
            $products = $this->seedProducts($categories, $users['stores']);
            $this->seedVouchers();
            $this->seedSampleOrdersReviewsAndCart($users, $products);
        });
    }

    private function seedSystemSettings(): void
    {
        $settings = [
            ['key' => 'site_name', 'value' => 'A SHOP', 'type' => 'string', 'group' => 'general'],
            ['key' => 'site_tagline', 'value' => 'Everything You Need, All in One Place.', 'type' => 'string', 'group' => 'general'],
            ['key' => 'support_email', 'value' => 'care@ashop.id', 'type' => 'string', 'group' => 'general'],
            ['key' => 'qris_expiry_minutes', 'value' => '15', 'type' => 'integer', 'group' => 'payment'],
            ['key' => 'auto_verify_seller', 'value' => 'false', 'type' => 'boolean', 'group' => 'marketplace'],
            ['key' => 'platform_fee_percent', 'value' => '2.5', 'type' => 'float', 'group' => 'marketplace'],
        ];

        foreach ($settings as $s) {
            SystemSetting::updateOrCreate(['key' => $s['key']], $s);
        }
    }

    private function seedUsersAndStores(): array
    {
        $password = Hash::make('Password123!');

        $admin = User::updateOrCreate(
            ['email' => 'admin@ashop.id'],
            [
                'name' => 'Alya Maharani (Admin)',
                'phone' => '08110000001',
                'role' => 'admin',
                'is_active' => true,
                'email_verified_at' => now(),
                'password' => $password,
            ]
        );
        UserProfile::updateOrCreate(['user_id' => $admin->id], ['gender' => 'female', 'bio' => 'Administrator Marketplace A SHOP']);

        $customer = User::updateOrCreate(
            ['email' => 'customer@ashop.id'],
            [
                'name' => 'Nadia Putri',
                'phone' => '081234567890',
                'role' => 'customer',
                'is_active' => true,
                'email_verified_at' => now(),
                'password' => $password,
            ]
        );
        UserProfile::updateOrCreate(['user_id' => $customer->id], ['gender' => 'female', 'bio' => 'Skincare & fashion enthusiast']);
        Cart::firstOrCreate(['user_id' => $customer->id]);

        Address::firstOrCreate(
            ['user_id' => $customer->id, 'label' => 'Rumah'],
            [
                'recipient_name' => 'Nadia Putri',
                'phone' => '081234567890',
                'province' => 'DKI Jakarta',
                'city' => 'Jakarta Selatan',
                'district' => 'Kebayoran Baru',
                'postal_code' => '12160',
                'full_address' => 'Jl. Senopati No. 88, Blok M, Kebayoran Baru, Jakarta Selatan',
                'is_default' => true,
            ]
        );

        $customer2 = User::updateOrCreate(
            ['email' => 'siti@ashop.id'],
            [
                'name' => 'Siti Rahmawati',
                'phone' => '081298765432',
                'role' => 'customer',
                'is_active' => true,
                'email_verified_at' => now(),
                'password' => $password,
            ]
        );
        UserProfile::updateOrCreate(['user_id' => $customer2->id], ['gender' => 'female']);
        Cart::firstOrCreate(['user_id' => $customer2->id]);

        $sellerConfigs = [
            'glow' => [
                'email' => 'seller.glow@ashop.id',
                'user_name' => 'Clara Wijaya',
                'store_name' => 'Velvet Glow Official',
                'slug' => 'velvet-glow-official',
                'city' => 'Jakarta Selatan',
                'province' => 'DKI Jakarta',
                'description' => 'Butik kecantikan resmi untuk parfum signature, skincare dermatologi, dan makeup modern.',
                'image' => '/images/products/parfum-2.webp',
            ],
            'atelier' => [
                'email' => 'seller.atelier@ashop.id',
                'user_name' => 'Bianca Kusuma',
                'store_name' => 'Maison Rose Atelier',
                'slug' => 'maison-rose-atelier',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'description' => 'Koleksi busana wanita elegan, gaun pesta, dan sepatu kurasi desainer lokal.',
                'image' => '/images/products/fashion-1.webp',
            ],
            'living' => [
                'email' => 'seller.living@ashop.id',
                'user_name' => 'Dimas Pratama',
                'store_name' => 'Ivory Home & Pantry',
                'slug' => 'ivory-home-pantry',
                'city' => 'Surabaya',
                'province' => 'Jawa Timur',
                'description' => 'Perlengkapan dapur estetik dan pilihan makanan sehat artisanal berkualitas.',
                'image' => '/images/products/rumah-tangga-4.webp',
            ],
            'tech' => [
                'email' => 'seller.tech@ashop.id',
                'user_name' => 'Kevin Santoso',
                'store_name' => 'Lumiere Tech Studio',
                'slug' => 'lumiere-tech-studio',
                'city' => 'Jakarta Pusat',
                'province' => 'DKI Jakarta',
                'description' => 'Gadget audio, smart home, dan aksesori teknologi bergaransi resmi.',
                'image' => '/images/products/elektronik-3.webp',
            ],
        ];

        $stores = [];
        foreach ($sellerConfigs as $key => $cfg) {
            $sellerUser = User::updateOrCreate(
                ['email' => $cfg['email']],
                [
                    'name' => $cfg['user_name'],
                    'phone' => '0813555000'.strlen($key),
                    'role' => 'seller',
                    'is_active' => true,
                    'email_verified_at' => now(),
                    'password' => $password,
                ]
            );
            UserProfile::updateOrCreate(['user_id' => $sellerUser->id], ['bio' => 'Official Seller A SHOP']);
            Cart::firstOrCreate(['user_id' => $sellerUser->id]);

            $stores[$key] = SellerStore::updateOrCreate(
                ['user_id' => $sellerUser->id],
                [
                    'name' => $cfg['store_name'],
                    'slug' => $cfg['slug'],
                    'description' => $cfg['description'],
                    'logo_url' => $cfg['image'],
                    'city' => $cfg['city'],
                    'province' => $cfg['province'],
                    'phone' => $sellerUser->phone,
                    'verification_status' => 'verified',
                    'is_active' => true,
                    'rating_avg' => 4.9,
                    'total_sales' => 420,
                    'verified_at' => now(),
                ]
            );
        }

        // Add one pending verification store for Admin Dashboard demonstration
        $pendingSeller = User::updateOrCreate(
            ['email' => 'seller.baru@ashop.id'],
            [
                'name' => 'Rania Kartika',
                'phone' => '081777888999',
                'role' => 'seller',
                'is_active' => true,
                'email_verified_at' => now(),
                'password' => $password,
            ]
        );
        UserProfile::updateOrCreate(['user_id' => $pendingSeller->id], []);
        SellerStore::updateOrCreate(
            ['user_id' => $pendingSeller->id],
            [
                'name' => 'Blossom Craft Studio',
                'slug' => 'blossom-craft-studio',
                'description' => 'Toko aksesori dan dekorasi rumah buatan tangan.',
                'logo_url' => '/images/products/rumah-tangga-2.webp',
                'city' => 'Yogyakarta',
                'province' => 'DI Yogyakarta',
                'phone' => '081777888999',
                'verification_status' => 'pending',
                'is_active' => true,
            ]
        );

        return [
            'admin' => $admin,
            'customer' => $customer,
            'customer2' => $customer2,
            'stores' => $stores,
        ];
    }

    private function seedCategories(): array
    {
        $defs = [
            ['name' => 'Fashion / Pakaian', 'slug' => 'fashion', 'icon' => 'Shirt', 'image_url' => '/images/products/fashion-1.webp', 'description' => 'Gaun elegan, atasan chic, dan busana modern pilihan.'],
            ['name' => 'Sepatu', 'slug' => 'sepatu', 'icon' => 'Footprints', 'image_url' => '/images/products/sepatu-2.webp', 'description' => 'Heels feminin, sneakers ikonik, dan alas kaki nyaman.'],
            ['name' => 'Parfum', 'slug' => 'parfum', 'icon' => 'Sparkles', 'image_url' => '/images/products/parfum-2.webp', 'description' => 'Eau de parfum mewah dengan aroma tahan lama.'],
            ['name' => 'Skincare', 'slug' => 'skincare', 'icon' => 'Droplets', 'image_url' => '/images/products/skincare-4.jpg', 'description' => 'Serum, pelembap, dan perawatan kulit harian terkurasi.'],
            ['name' => 'Makeup', 'slug' => 'makeup', 'icon' => 'Palette', 'image_url' => '/images/products/makeup-4.webp', 'description' => 'Lipstik velvet, palet eyeshadow, dan kosmetik terbaik.'],
            ['name' => 'Alat Rumah Tangga', 'slug' => 'alat-rumah-tangga', 'icon' => 'Home', 'image_url' => '/images/products/rumah-tangga-4.webp', 'description' => 'Peralatan dapur modern dan perlengkapan rumah estetik.'],
            ['name' => 'Makanan', 'slug' => 'makanan', 'icon' => 'UtensilsCrossed', 'image_url' => '/images/products/makanan-1.webp', 'description' => 'Madu murni, kopi pilihan, dan camilan segar berkualitas.'],
            ['name' => 'Elektronik', 'slug' => 'elektronik', 'icon' => 'Laptop', 'image_url' => '/images/products/elektronik-3.webp', 'description' => 'Headphone nirkabel, smart speaker, dan aksesori pintar.'],
        ];

        $result = [];
        foreach ($defs as $i => $d) {
            $result[$d['slug']] = Category::updateOrCreate(
                ['slug' => $d['slug']],
                [
                    'name' => $d['name'],
                    'description' => $d['description'],
                    'icon' => $d['icon'],
                    'image_url' => $d['image_url'],
                    'sort_order' => $i + 1,
                    'is_active' => true,
                ]
            );
        }

        return $result;
    }

    private function seedProducts(array $categories, array $stores): array
    {
        $flashEnd = now()->addHours(14);

        $catalog = [
            // 1. Fashion / Pakaian
            ['cat' => 'fashion', 'store' => 'atelier', 'name' => 'Noir Velvet Evening Gown', 'price' => 689000, 'discount' => 499000, 'stock' => 28, 'sold' => 184, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/fashion-1.webp', 'desc' => 'Gaun malam potongan A-line berbahan velvet premium yang jatuh anggun, nyaman dipakai untuk acara formal maupun pesta resepsi.', 'variants' => [['size' => 'S', 'color' => 'Noir Black', 'hex' => '#1F1B1D', 'stock' => 10], ['size' => 'M', 'color' => 'Noir Black', 'hex' => '#1F1B1D', 'stock' => 10], ['size' => 'L', 'color' => 'Rose Wine', 'hex' => '#8D3B56', 'stock' => 8]]],
            ['cat' => 'fashion', 'store' => 'atelier', 'name' => 'Corset Chic Midi Skirt Set', 'price' => 549000, 'discount' => 429000, 'stock' => 22, 'sold' => 132, 'rating' => 4.8, 'flash' => false, 'featured' => true, 'img' => '/images/products/fashion-2.webp', 'desc' => 'Setelan atasan korset modern dengan rok midi berstruktur rapi untuk tampilan editorial yang percaya diri.', 'variants' => [['size' => 'S', 'color' => 'Espresso', 'hex' => '#4A3940', 'stock' => 11], ['size' => 'M', 'color' => 'Espresso', 'hex' => '#4A3940', 'stock' => 11]]],
            ['cat' => 'fashion', 'store' => 'atelier', 'name' => 'Atelier Pleated Corset Dress', 'price' => 499000, 'discount' => null, 'stock' => 35, 'sold' => 96, 'rating' => 4.7, 'flash' => false, 'featured' => false, 'img' => '/images/products/fashion-3.webp', 'desc' => 'Dress dengan detail lipit halus dan siluet pinggang ramping, cocok untuk makan malam romantis atau acara semi-formal.', 'variants' => [['size' => 'S', 'color' => 'Charcoal', 'hex' => '#2E2A2B', 'stock' => 15], ['size' => 'M', 'color' => 'Charcoal', 'hex' => '#2E2A2B', 'stock' => 20]]],
            ['cat' => 'fashion', 'store' => 'atelier', 'name' => 'Blossom Pea Polka Midi Dress', 'price' => 389000, 'discount' => 299000, 'stock' => 42, 'sold' => 245, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/fashion-4.webp', 'desc' => 'Dress motif polka klasik berbahan katun poplin sejuk dengan tali pinggang manis untuk gaya santai akhir pekan.', 'variants' => [['size' => 'S', 'color' => 'Ivory Dot', 'hex' => '#F7F0E5', 'stock' => 14], ['size' => 'M', 'color' => 'Rose Pink', 'hex' => '#E9A0B5', 'stock' => 14], ['size' => 'L', 'color' => 'Rose Pink', 'hex' => '#E9A0B5', 'stock' => 14]]],
            ['cat' => 'fashion', 'store' => 'atelier', 'name' => 'Crimson Tailored Blazer Suit', 'price' => 799000, 'discount' => 649000, 'stock' => 18, 'sold' => 74, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/fashion-5.webp', 'desc' => 'Setelan blazer dan celana tailored berpotongan tegas dengan furing satin lembut untuk gaya kantor modern.', 'variants' => [['size' => 'M', 'color' => 'Crimson', 'hex' => '#A62B3A', 'stock' => 9], ['size' => 'L', 'color' => 'Crimson', 'hex' => '#A62B3A', 'stock' => 9]]],
            ['cat' => 'fashion', 'store' => 'atelier', 'name' => 'Azure Breeze Linen Frock', 'price' => 349000, 'discount' => null, 'stock' => 50, 'sold' => 118, 'rating' => 4.7, 'flash' => false, 'featured' => false, 'img' => '/images/products/fashion-6.webp', 'desc' => 'Atasan frock berbahan linen ringan dan breathable dengan detail kerah feminin untuk aktivitas harian.', 'variants' => [['size' => 'S', 'color' => 'Sky Blue', 'hex' => '#6EA5D4', 'stock' => 25], ['size' => 'M', 'color' => 'Sky Blue', 'hex' => '#6EA5D4', 'stock' => 25]]],

            // 2. Sepatu
            ['cat' => 'sepatu', 'store' => 'atelier', 'name' => 'Ivory Comfort Mule Slipper', 'price' => 329000, 'discount' => 249000, 'stock' => 40, 'sold' => 210, 'rating' => 4.8, 'flash' => true, 'featured' => false, 'img' => '/images/products/sepatu-1.webp', 'desc' => 'Sandal selop empuk dengan bantalan memory foam dan aksen kulit sintetis premium dua warna.', 'variants' => [['size' => '37', 'color' => 'Black Brown', 'hex' => '#3D2B24', 'stock' => 14], ['size' => '38', 'color' => 'Black Brown', 'hex' => '#3D2B24', 'stock' => 14], ['size' => '39', 'color' => 'Black Brown', 'hex' => '#3D2B24', 'stock' => 12]]],
            ['cat' => 'sepatu', 'store' => 'atelier', 'name' => 'Signature Satin Stiletto Heels', 'price' => 750000, 'discount' => 589000, 'stock' => 24, 'sold' => 165, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/sepatu-2.webp', 'desc' => 'Heels elegan setinggi 7 cm dengan sol anti-selip dan tali pergelangan ramping yang nyaman dipakai seharian.', 'variants' => [['size' => '37', 'color' => 'Champagne', 'hex' => '#E8D9D6', 'stock' => 8], ['size' => '38', 'color' => 'Rose Gold', 'hex' => '#C96F91', 'stock' => 8], ['size' => '39', 'color' => 'Noir', 'hex' => '#222222', 'stock' => 8]]],
            ['cat' => 'sepatu', 'store' => 'atelier', 'name' => 'Aurelia Golden Strap Heels', 'price' => 620000, 'discount' => null, 'stock' => 20, 'sold' => 89, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/sepatu-3.webp', 'desc' => 'Sepatu pesta bernuansa emas lembut dengan detail pita kristal yang memancarkan kesan mewah.', 'variants' => [['size' => '37', 'color' => 'Soft Gold', 'hex' => '#D4AF37', 'stock' => 10], ['size' => '38', 'color' => 'Soft Gold', 'hex' => '#D4AF37', 'stock' => 10]]],
            ['cat' => 'sepatu', 'store' => 'atelier', 'name' => 'Rosewood Classic Pump Shoes', 'price' => 480000, 'discount' => 395000, 'stock' => 30, 'sold' => 143, 'rating' => 4.7, 'flash' => false, 'featured' => false, 'img' => '/images/products/sepatu-4.webp', 'desc' => 'Sepatu pump ujung lancip dengan hak block 5 cm yang stabil untuk tampilan profesional.', 'variants' => [['size' => '37', 'color' => 'Burgundy', 'hex' => '#7A2E43', 'stock' => 15], ['size' => '38', 'color' => 'Burgundy', 'hex' => '#7A2E43', 'stock' => 15]]],
            ['cat' => 'sepatu', 'store' => 'atelier', 'name' => 'Ruby Suede Pointed Flats', 'price' => 410000, 'discount' => null, 'stock' => 32, 'sold' => 98, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/sepatu-5.webp', 'desc' => 'Sepatu flat berbahan suede lembut dengan sol karet fleksibel dan warna ruby yang menawan.', 'variants' => [['size' => '37', 'color' => 'Ruby Red', 'hex' => '#B33245', 'stock' => 16], ['size' => '38', 'color' => 'Ruby Red', 'hex' => '#B33245', 'stock' => 16]]],
            ['cat' => 'sepatu', 'store' => 'atelier', 'name' => 'Street Chic High-Top Sneakers', 'price' => 1450000, 'discount' => 1190000, 'stock' => 16, 'sold' => 312, 'rating' => 5.0, 'flash' => true, 'featured' => true, 'img' => '/images/products/sepatu-6.webp', 'desc' => 'Sneakers high-top ikonik dengan bantalan udara responsif dan material kulit asli berkualitas tinggi.', 'variants' => [['size' => '39', 'color' => 'Crimson Black', 'hex' => '#B82534', 'stock' => 8], ['size' => '41', 'color' => 'Crimson Black', 'hex' => '#B82534', 'stock' => 8]]],

            // 3. Parfum
            ['cat' => 'parfum', 'store' => 'glow', 'name' => 'Pure Citrus Unisex Eau de Toilette', 'price' => 690000, 'discount' => 549000, 'stock' => 34, 'sold' => 275, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/parfum-1.webp', 'desc' => 'Parfum segar perpaduan bergamot, green tea, dan white musk yang ringan dan elegan sepanjang hari.', 'variants' => [['size' => '50ml', 'color' => 'Clear Glass', 'hex' => '#EAEAEA', 'stock' => 17], ['size' => '100ml', 'color' => 'Clear Glass', 'hex' => '#EAEAEA', 'price_override' => 780000, 'stock' => 17]]],
            ['cat' => 'parfum', 'store' => 'glow', 'name' => 'Velvet Noir Rose Eau de Parfum', 'price' => 1350000, 'discount' => 1125000, 'stock' => 20, 'sold' => 340, 'rating' => 5.0, 'flash' => false, 'featured' => true, 'img' => '/images/products/parfum-2.webp', 'desc' => 'Aroma oriental floral mewah dengan sentuhan mawar damask, patchouli, dan vanila hangat yang memikat.', 'variants' => [['size' => '50ml', 'color' => 'Noir Edition', 'hex' => '#231F20', 'stock' => 10], ['size' => '100ml', 'color' => 'Noir Edition', 'hex' => '#231F20', 'price_override' => 1490000, 'stock' => 10]]],
            ['cat' => 'parfum', 'store' => 'glow', 'name' => 'Lumiere J\'adore Floral EDP 100ml', 'price' => 1590000, 'discount' => null, 'stock' => 18, 'sold' => 195, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/parfum-3.webp', 'desc' => 'Keharuman buket melati, ylang-ylang, dan buah pir manis dalam botol kristal emas ikonik.', 'variants' => [['size' => '100ml', 'color' => 'Gold', 'hex' => '#D9B668', 'stock' => 18]]],
            ['cat' => 'parfum', 'store' => 'glow', 'name' => 'Sunlit Peony Shine Eau de Parfum', 'price' => 890000, 'discount' => 745000, 'stock' => 26, 'sold' => 128, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/parfum-4.webp', 'desc' => 'Parfum ceria dengan kombinasi mangga tropis, kelopak melati, dan kayu cendana lembut.', 'variants' => [['size' => '75ml', 'color' => 'Sunny Gold', 'hex' => '#F0C75E', 'stock' => 26]]],
            ['cat' => 'parfum', 'store' => 'glow', 'name' => 'Bloom Gardenia Mist EDP', 'price' => 1180000, 'discount' => 980000, 'stock' => 25, 'sold' => 224, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/parfum-5.webp', 'desc' => 'Wewangian taman bunga tuberose dan rangoon creeper dalam botol keramik porselen pink pastel.', 'variants' => [['size' => '50ml', 'color' => 'Powder Pink', 'hex' => '#E9A0B5', 'stock' => 25]]],
            ['cat' => 'parfum', 'store' => 'glow', 'name' => 'Rose Crystal Signature Extrait', 'price' => 950000, 'discount' => null, 'stock' => 15, 'sold' => 82, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/parfum-6.jpg', 'desc' => 'Extrait de parfum dengan konsentrasi aroma tinggi, tahan hingga 12 jam di kulit maupun pakaian.', 'variants' => [['size' => '50ml', 'color' => 'Crystal Pink', 'hex' => '#E9A0B5', 'stock' => 15]]],

            // 4. Skincare
            ['cat' => 'skincare', 'store' => 'glow', 'name' => 'Botanical Gentle Cleansing Wash', 'price' => 185000, 'discount' => 149000, 'stock' => 60, 'sold' => 290, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/skincare-1.webp', 'desc' => 'Sabun pembersih lembut berbahan alami ekstrak daun zaitun tanpa SLS yang menjaga kelembapan kulit.', 'variants' => [['size' => '250ml', 'color' => 'Botanical', 'hex' => '#A8C3A0', 'stock' => 60]]],
            ['cat' => 'skincare', 'store' => 'glow', 'name' => 'Ultra Moisture Shea Barrier Cream', 'price' => 215000, 'discount' => 179000, 'stock' => 48, 'sold' => 318, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/skincare-2.webp', 'desc' => 'Pelembap intensif dengan Shea Butter dan Niacinamide untuk kulit kenyal, cerah, dan terhidrasi 24 jam.', 'variants' => [['size' => '200ml', 'color' => 'Ivory Silk', 'hex' => '#F7F0E5', 'stock' => 48]]],
            ['cat' => 'skincare', 'store' => 'glow', 'name' => 'Hydra Repair Daily Skin Lotion', 'price' => 145000, 'discount' => null, 'stock' => 75, 'sold' => 187, 'rating' => 4.7, 'flash' => false, 'featured' => false, 'img' => '/images/products/skincare-3.webp', 'desc' => 'Losion wajah dan tubuh bertekstur ringan cepat meresap, memperbaiki skin barrier yang kering.', 'variants' => [['size' => '200ml', 'color' => 'Aqua', 'hex' => '#84B6D9', 'stock' => 75]]],
            ['cat' => 'skincare', 'store' => 'glow', 'name' => 'Rosehip Glow Vitamin C Serum', 'price' => 279000, 'discount' => 219000, 'stock' => 45, 'sold' => 410, 'rating' => 5.0, 'flash' => true, 'featured' => true, 'img' => '/images/products/skincare-4.jpg', 'desc' => 'Serum pencerah dengan 10% Vitamin C stabil, Rosehip Oil, dan Hyaluronic Acid untuk wajah glowing alami.', 'variants' => [['size' => '30ml', 'color' => 'Amber Drop', 'hex' => '#D98E54', 'stock' => 45]]],
            ['cat' => 'skincare', 'store' => 'glow', 'name' => 'Calm & Soothing Botanical Elixir Oil', 'price' => 245000, 'discount' => null, 'stock' => 34, 'sold' => 152, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/skincare-5.jpg', 'desc' => 'Facial oil botani murni untuk menenangkan kemerahan dan mengunci hidrasi pada malam hari.', 'variants' => [['size' => '30ml', 'color' => 'Golden Oil', 'hex' => '#E5B95C', 'stock' => 34]]],
            ['cat' => 'skincare', 'store' => 'glow', 'name' => 'Organic Rose Water Toning Mist', 'price' => 195000, 'discount' => 159000, 'stock' => 52, 'sold' => 205, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/skincare-6.jpg', 'desc' => 'Face mist penyegar dengan distilasi kelopak mawar organik untuk menenangkan kulit sepanjang hari.', 'variants' => [['size' => '100ml', 'color' => 'Rose Mist', 'hex' => '#E9A0B5', 'stock' => 52]]],

            // 5. Makeup
            ['cat' => 'makeup', 'store' => 'glow', 'name' => 'Lash Princess Volume Mascara', 'price' => 129000, 'discount' => 99000, 'stock' => 80, 'sold' => 520, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/makeup-1.webp', 'desc' => 'Maskara pemanjang dan penebal bulu mata tahan luntur dengan sikat presisi yang mudah dibersihkan.', 'variants' => [['size' => '12ml', 'color' => 'Jet Black', 'hex' => '#181818', 'stock' => 80]]],
            ['cat' => 'makeup', 'store' => 'glow', 'name' => 'Velvet Rose 12-Shade Eyeshadow Palette', 'price' => 289000, 'discount' => 229000, 'stock' => 36, 'sold' => 260, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/makeup-2.webp', 'desc' => 'Palet eyeshadow pigmentasi tinggi terdiri dari 12 warna matte dan shimmer bernuansa mauve & champagne.', 'variants' => [['size' => '18g', 'color' => 'Rosewood Nude', 'hex' => '#C96F91', 'stock' => 36]]],
            ['cat' => 'makeup', 'store' => 'glow', 'name' => 'Silk Blur Loose Setting Powder', 'price' => 235000, 'discount' => null, 'stock' => 44, 'sold' => 176, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/makeup-3.webp', 'desc' => 'Bedak tabur micro-fine yang menyamarkan pori dan mengontrol kilap minyak hingga 10 jam tanpa cakey.', 'variants' => [['size' => '20g', 'color' => 'Translucent Ivory', 'hex' => '#F7F0E5', 'stock' => 22], ['size' => '20g', 'color' => 'Warm Beige', 'hex' => '#DFC2B0', 'stock' => 22]]],
            ['cat' => 'makeup', 'store' => 'glow', 'name' => 'Velvet Matte Luxe Lipstick', 'price' => 179000, 'discount' => 139000, 'stock' => 65, 'sold' => 388, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/makeup-4.webp', 'desc' => 'Lipstik matte lembut dengan kandungan Jojoba Oil & Vitamin E yang tidak membuat bibir kering.', 'variants' => [['size' => '3.5g', 'color' => 'Crimson Rose', 'hex' => '#C2354D', 'stock' => 35], ['size' => '3.5g', 'color' => 'Dusty Pink', 'hex' => '#C96F91', 'stock' => 30]]],
            ['cat' => 'makeup', 'store' => 'glow', 'name' => 'Glossy Gel Shine Nail Lacquer', 'price' => 89000, 'discount' => 69000, 'stock' => 90, 'sold' => 194, 'rating' => 4.7, 'flash' => false, 'featured' => false, 'img' => '/images/products/makeup-5.webp', 'desc' => 'Kuteks kilau gel cepat kering dan tahan lama tanpa lampu UV, aman dan mudah diaplikasikan.', 'variants' => [['size' => '10ml', 'color' => 'Berry Red', 'hex' => '#B8293D', 'stock' => 45], ['size' => '10ml', 'color' => 'Blush Petal', 'hex' => '#E9A0B5', 'stock' => 45]]],
            ['cat' => 'makeup', 'store' => 'glow', 'name' => 'Shimmer & Smoky Eye Liner Duo', 'price' => 165000, 'discount' => null, 'stock' => 40, 'sold' => 112, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/makeup-6.jpg', 'desc' => 'Eyeliner waterproof ujung tipis dan eyeshadow stick shimmer untuk riasan mata dramatis namun rapi.', 'variants' => [['size' => 'Set', 'color' => 'Espresso', 'hex' => '#4A3940', 'stock' => 40]]],

            // 6. Alat Rumah Tangga
            ['cat' => 'alat-rumah-tangga', 'store' => 'living', 'name' => 'Natural Bamboo Kitchen Spatula', 'price' => 69000, 'discount' => 49000, 'stock' => 95, 'sold' => 310, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/rumah-tangga-1.webp', 'desc' => 'Spatula kayu bambu organik ramah panci anti-lengket dengan finishing halus bebas serpihan.', 'variants' => [['size' => '30cm', 'color' => 'Natural Bamboo', 'hex' => '#D4B483', 'stock' => 95]]],
            ['cat' => 'alat-rumah-tangga', 'store' => 'living', 'name' => 'Minimalist Matte Insulated Tumbler', 'price' => 159000, 'discount' => 125000, 'stock' => 54, 'sold' => 230, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/rumah-tangga-2.webp', 'desc' => 'Gelas tumbler stainless steel double-wall menjaga minuman dingin 12 jam dan panas 6 jam.', 'variants' => [['size' => '350ml', 'color' => 'Matte Noir', 'hex' => '#2A2728', 'stock' => 54]]],
            ['cat' => 'alat-rumah-tangga', 'store' => 'living', 'name' => 'Ergonomic Silicone Balloon Whisk', 'price' => 79000, 'discount' => null, 'stock' => 70, 'sold' => 142, 'rating' => 4.7, 'flash' => false, 'featured' => false, 'img' => '/images/products/rumah-tangga-3.webp', 'desc' => 'Pengocok adonan berlapis silikon food-grade tahan panas hingga 230°C untuk baking harian.', 'variants' => [['size' => '28cm', 'color' => 'Charcoal', 'hex' => '#333333', 'stock' => 70]]],
            ['cat' => 'alat-rumah-tangga', 'store' => 'living', 'name' => 'Aesthetic Pro Smoothie Blender', 'price' => 649000, 'discount' => 519000, 'stock' => 24, 'sold' => 198, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/rumah-tangga-4.webp', 'desc' => 'Blender dapur bertenaga 600W dengan 6 bilah baja tahan karat dan gelas kaca tebal berkapasitas 1.5L.', 'variants' => [['size' => '1.5L', 'color' => 'Ivory Silver', 'hex' => '#E8D9D6', 'stock' => 24]]],
            ['cat' => 'alat-rumah-tangga', 'store' => 'living', 'name' => 'Carbon Steel Non-Stick Wok 32cm', 'price' => 429000, 'discount' => 349000, 'stock' => 30, 'sold' => 167, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/rumah-tangga-5.webp', 'desc' => 'Wajan carbon steel penghantar panas merata dengan gagang kayu anti-panas untuk masakan sehat.', 'variants' => [['size' => '32cm', 'color' => 'Obsidian', 'hex' => '#262626', 'stock' => 30]]],
            ['cat' => 'alat-rumah-tangga', 'store' => 'living', 'name' => 'Acacia Wood Serving & Chopping Board', 'price' => 149000, 'discount' => null, 'stock' => 48, 'sold' => 121, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/rumah-tangga-6.webp', 'desc' => 'Talenan sekaligus papan saji estetik dari kayu akasia solid yang kokoh dan mudah dibersihkan.', 'variants' => [['size' => '35x24cm', 'color' => 'Warm Wood', 'hex' => '#B68A5E', 'stock' => 48]]],

            // 7. Makanan
            ['cat' => 'makanan', 'store' => 'living', 'name' => 'Pure Wildflower Raw Honey Jar 500g', 'price' => 165000, 'discount' => 135000, 'stock' => 64, 'sold' => 345, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/makanan-1.webp', 'desc' => 'Madu hutan murni 100% tanpa pemanis tambahan, kaya antioksidan dan enzim alami.', 'variants' => [['size' => '500g', 'color' => 'Golden Amber', 'hex' => '#D99B26', 'stock' => 64]]],
            ['cat' => 'makanan', 'store' => 'living', 'name' => 'Artisan Strawberry Gelato Tub 450ml', 'price' => 98000, 'discount' => 79000, 'stock' => 32, 'sold' => 218, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/makanan-2.webp', 'desc' => 'Gelato susu segar dan stroberi pilihan bertekstur lembut dengan kemasan insulasi dingin.', 'variants' => [['size' => '450ml', 'color' => 'Berry Pink', 'hex' => '#E9A0B5', 'stock' => 32]]],
            ['cat' => 'makanan', 'store' => 'living', 'name' => 'Cold-Pressed Tropical Citrus Juice', 'price' => 45000, 'discount' => null, 'stock' => 85, 'sold' => 178, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/makanan-3.webp', 'desc' => 'Jus buah peras dingin 100% tanpa gula tambahan dan tanpa pengawet, segar dan kaya vitamin C.', 'variants' => [['size' => '350ml', 'color' => 'Citrus', 'hex' => '#F29F3D', 'stock' => 85]]],
            ['cat' => 'makanan', 'store' => 'living', 'name' => 'Organic Fresh Mulberry Berry Pack', 'price' => 68000, 'discount' => 54000, 'stock' => 40, 'sold' => 134, 'rating' => 4.7, 'flash' => false, 'featured' => false, 'img' => '/images/products/makanan-4.webp', 'desc' => 'Buah mulberry segar petik langsung dari kebun organik, cocok untuk smoothies atau topping yogurt.', 'variants' => [['size' => '250g', 'color' => 'Deep Berry', 'hex' => '#5C223B', 'stock' => 40]]],
            ['cat' => 'makanan', 'store' => 'living', 'name' => 'Premium Classic Roast Instant Coffee', 'price' => 112000, 'discount' => 92000, 'stock' => 70, 'sold' => 402, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/makanan-5.webp', 'desc' => 'Kopi sangrai klasik aroma kaya dengan rasa seimbang untuk dinikmati hangat maupun es kopi susu.', 'variants' => [['size' => '200g', 'color' => 'Classic Roast', 'hex' => '#5E3A2A', 'stock' => 70]]],
            ['cat' => 'makanan', 'store' => 'living', 'name' => 'Sweet Highland Fresh Strawberries', 'price' => 75000, 'discount' => null, 'stock' => 45, 'sold' => 165, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/makanan-6.webp', 'desc' => 'Stroberi dataran tinggi manis dan segar dalam kemasan box pelindung anti-memar.', 'variants' => [['size' => '300g', 'color' => 'Fresh Red', 'hex' => '#D6384B', 'stock' => 45]]],

            // 8. Elektronik
            ['cat' => 'elektronik', 'store' => 'tech', 'name' => 'Smart Voice Home Speaker Hub', 'price' => 1290000, 'discount' => 999000, 'stock' => 25, 'sold' => 164, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/elektronik-1.webp', 'desc' => 'Speaker pintar dengan suara 360 derajat jernih dan kontrol perangkat rumah tangga otomatis.', 'variants' => [['size' => 'Standard', 'color' => 'Charcoal Fabric', 'hex' => '#3A3A3C', 'stock' => 25]]],
            ['cat' => 'elektronik', 'store' => 'tech', 'name' => 'AirPulse Pro Wireless Earbuds', 'price' => 2190000, 'discount' => 1849000, 'stock' => 30, 'sold' => 390, 'rating' => 4.9, 'flash' => true, 'featured' => true, 'img' => '/images/products/elektronik-2.webp', 'desc' => 'Earbuds nirkabel dengan Active Noise Cancellation dan baterai tahan hingga 24 jam dengan case.', 'variants' => [['size' => 'Gen 2', 'color' => 'Pearl White', 'hex' => '#FFFFFF', 'stock' => 30]]],
            ['cat' => 'elektronik', 'store' => 'tech', 'name' => 'Studio Max Over-Ear ANC Headphones', 'price' => 5490000, 'discount' => 4790000, 'stock' => 14, 'sold' => 148, 'rating' => 5.0, 'flash' => true, 'featured' => true, 'img' => '/images/products/elektronik-3.webp', 'desc' => 'Headphone over-ear premium berbahan aluminium anodized dengan audio spasial dan bantalan memory foam.', 'variants' => [['size' => 'Studio', 'color' => 'Silver Ivory', 'hex' => '#D8DADF', 'stock' => 14]]],
            ['cat' => 'elektronik', 'store' => 'tech', 'name' => 'Tri-Pad Fast Wireless Charging Mat', 'price' => 699000, 'discount' => 549000, 'stock' => 38, 'sold' => 215, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/elektronik-4.webp', 'desc' => 'Pengisi daya nirkabel cepat 15W untuk smartphone, smartwatch, dan earbuds secara bersamaan.', 'variants' => [['size' => '15W', 'color' => 'Ivory White', 'hex' => '#F7F0E5', 'stock' => 38]]],
            ['cat' => 'elektronik', 'store' => 'tech', 'name' => 'Mini Sphere Hi-Fi Wireless Speaker', 'price' => 1490000, 'discount' => null, 'stock' => 22, 'sold' => 132, 'rating' => 4.9, 'flash' => false, 'featured' => true, 'img' => '/images/products/elektronik-5.webp', 'desc' => 'Speaker kompak dengan bass mendalam, lampu ambient lembut, dan konektivitas Wi-Fi/Bluetooth.', 'variants' => [['size' => 'Mini', 'color' => 'Space Grey', 'hex' => '#525257', 'stock' => 22]]],
            ['cat' => 'elektronik', 'store' => 'tech', 'name' => 'USB-C 30W Compact Fast Charger', 'price' => 289000, 'discount' => 229000, 'stock' => 60, 'sold' => 280, 'rating' => 4.8, 'flash' => false, 'featured' => false, 'img' => '/images/products/elektronik-6.webp', 'desc' => 'Adaptor daya GaN 30W ringkas dengan proteksi arus berlebih untuk pengisian cepat dan aman.', 'variants' => [['size' => '30W', 'color' => 'Pure White', 'hex' => '#FFFFFF', 'stock' => 60]]],
        ];

        $createdProducts = [];
        foreach ($catalog as $idx => $item) {
            $slug = Str::slug($item['name']);
            $product = Product::updateOrCreate(
                ['slug' => $slug],
                [
                    'seller_store_id' => $stores[$item['store']]->id,
                    'category_id' => $categories[$item['cat']]->id,
                    'name' => $item['name'],
                    'sku' => 'ASH-'.strtoupper(substr($item['cat'], 0, 3)).'-'.str_pad((string) ($idx + 1), 3, '0', STR_PAD_LEFT),
                    'description' => $item['desc'],
                    'price' => $item['price'],
                    'discount_price' => $item['discount'],
                    'stock' => $item['stock'],
                    'sold_count' => $item['sold'],
                    'rating_avg' => $item['rating'],
                    'review_count' => 2,
                    'weight_grams' => 300,
                    'is_flash_sale' => $item['flash'],
                    'flash_sale_end_at' => $item['flash'] ? $flashEnd : null,
                    'is_featured' => $item['featured'],
                    'is_active' => true,
                ]
            );

            ProductImage::updateOrCreate(
                ['product_id' => $product->id, 'sort_order' => 0],
                [
                    'image_url' => $item['img'],
                    'alt_text' => $item['name'],
                    'is_primary' => true,
                ]
            );

            $product->variants()->delete();
            foreach ($item['variants'] as $v) {
                ProductVariant::create([
                    'product_id' => $product->id,
                    'size' => $v['size'] ?? null,
                    'color' => $v['color'] ?? null,
                    'color_hex' => $v['hex'] ?? null,
                    'price_override' => $v['price_override'] ?? null,
                    'stock' => $v['stock'],
                    'is_active' => true,
                ]);
            }

            $createdProducts[] = $product->load(['images', 'variants']);
        }

        return $createdProducts;
    }

    private function seedVouchers(): void
    {
        $vouchers = [
            [
                'code' => 'ASHOP10',
                'name' => 'Diskon 10% Semua Produk',
                'description' => 'Potongan 10% hingga Rp 75.000 dengan minimal belanja Rp 150.000.',
                'discount_type' => 'percentage',
                'discount_value' => 10,
                'min_purchase' => 150000,
                'max_discount' => 75000,
                'usage_limit' => 500,
                'per_user_limit' => 3,
                'expires_at' => now()->addMonths(3),
            ],
            [
                'code' => 'PINKFEST',
                'name' => 'Potongan Langsung Rp 35.000',
                'description' => 'Nikmati potongan Rp 35.000 untuk minimal transaksi Rp 250.000.',
                'discount_type' => 'fixed',
                'discount_value' => 35000,
                'min_purchase' => 250000,
                'max_discount' => 35000,
                'usage_limit' => 300,
                'per_user_limit' => 2,
                'expires_at' => now()->addMonths(2),
            ],
            [
                'code' => 'HEMAT50K',
                'name' => 'Voucher Belanja Rp 50.000',
                'description' => 'Diskon spesial Rp 50.000 dengan minimal pembelian Rp 500.000.',
                'discount_type' => 'fixed',
                'discount_value' => 50000,
                'min_purchase' => 500000,
                'max_discount' => 50000,
                'usage_limit' => 200,
                'per_user_limit' => 2,
                'expires_at' => now()->addMonths(2),
            ],
        ];

        foreach ($vouchers as $v) {
            Voucher::updateOrCreate(['code' => $v['code']], [...$v, 'is_active' => true]);
        }
    }

    private function seedSampleOrdersReviewsAndCart(array $users, array $products): void
    {
        $customer = $users['customer'];
        $customer2 = $users['customer2'];

        if (Order::count() > 0) {
            return;
        }

        $sampleProducts = collect($products)->take(6)->values();
        $gateway = new SandboxMockQrisAdapter();

        // Create 4 historical paid/completed orders across past days for charts, reviews, and dashboards
        foreach ([0, 2, 4, 7] as $idx => $daysAgo) {
            $p = $sampleProducts[$idx % $sampleProducts->count()];
            $buyer = $idx % 2 === 0 ? $customer : $customer2;
            $unitPrice = $p->effective_price;
            $qty = 1;
            $shipping = 15000;
            $total = $unitPrice + $shipping;
            $txId = 'QRIS-SEED-'.($idx + 1).'-'.Str::upper(Str::random(4));
            $chkGroup = 'CHK-SEED-'.($idx + 1);
            $status = $idx < 2 ? 'completed' : 'paid';
            $createdAt = now()->subDays($daysAgo);

            $order = Order::create([
                'order_number' => 'ASH-SEED-100'.($idx + 1),
                'checkout_group' => $chkGroup,
                'user_id' => $buyer->id,
                'seller_store_id' => $p->seller_store_id,
                'recipient_name' => $buyer->name,
                'recipient_phone' => $buyer->phone ?? '081234567890',
                'shipping_address' => 'Jl. Senopati No. 88, Kebayoran Baru, Jakarta Selatan',
                'shipping_city' => 'Jakarta Selatan',
                'shipping_postal_code' => '12160',
                'courier_code' => 'sicepat',
                'courier_service' => 'SiCepat BEST',
                'shipping_cost' => $shipping,
                'subtotal' => $unitPrice,
                'discount_amount' => 0,
                'total_amount' => $total,
                'status' => $status,
                'paid_at' => $createdAt,
                'completed_at' => $status === 'completed' ? $createdAt->copy()->addHours(12) : null,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

            $orderItem = OrderItem::create([
                'order_id' => $order->id,
                'product_id' => $p->id,
                'product_name' => $p->name,
                'product_image' => $p->primary_image,
                'unit_price' => $p->price,
                'discount_price' => $p->discount_price,
                'final_unit_price' => $unitPrice,
                'quantity' => $qty,
                'subtotal' => $unitPrice,
            ]);

            Shipment::create([
                'order_id' => $order->id,
                'courier_code' => 'sicepat',
                'courier_service' => 'SiCepat BEST',
                'tracking_number' => $status === 'completed' ? 'SCPT-889900'.($idx + 1) : null,
                'shipping_cost' => $shipping,
                'status' => $status === 'completed' ? 'delivered' : 'packed',
                'shipped_at' => $status === 'completed' ? $createdAt->copy()->addHours(3) : null,
                'delivered_at' => $status === 'completed' ? $createdAt->copy()->addHours(12) : null,
                'tracking_history' => [
                    ['status' => 'packed', 'title' => 'Pembayaran QRIS terverifikasi', 'description' => 'Pesanan siap diproses penjual.', 'timestamp' => $createdAt->toIso8601String()],
                ],
            ]);

            $payment = new Payment([
                'order_id' => $order->id,
                'checkout_group' => $chkGroup,
                'user_id' => $buyer->id,
                'transaction_id' => $txId,
                'gateway_provider' => 'sandbox_mock',
                'is_sandbox' => true,
                'payment_method' => 'QRIS',
                'amount' => $total,
                'status' => 'PAID',
                'qris_payload' => '',
                'expires_at' => $createdAt->copy()->addMinutes(15),
                'paid_at' => $createdAt->copy()->addMinutes(2),
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);
            $qr = $gateway->createDynamicQris($payment, $buyer->name, $buyer->email);
            $payment->qris_payload = $qr['qris_payload'];
            $payment->gateway_reference = $qr['gateway_reference'];
            $payment->raw_response = $qr['raw_response'];
            $payment->save();

            if ($status === 'completed' && $buyer->id === $customer2->id) {
                Review::create([
                    'user_id' => $buyer->id,
                    'product_id' => $p->id,
                    'order_id' => $order->id,
                    'order_item_id' => $orderItem->id,
                    'rating' => 5,
                    'comment' => 'Kualitas produk sangat bagus, pengemasan rapi bernuansa pink elegan dan pengiriman cepat!',
                    'images' => [],
                    'is_verified_purchase' => true,
                ]);
            }
        }

        // Seed customer wishlist and 2 cart items for Nadia
        Wishlist::firstOrCreate(['user_id' => $customer->id, 'product_id' => $products[12]->id]);
        Wishlist::firstOrCreate(['user_id' => $customer->id, 'product_id' => $products[21]->id]);

        $cart = Cart::firstOrCreate(['user_id' => $customer->id]);
        CartItem::firstOrCreate(
            ['cart_id' => $cart->id, 'product_id' => $products[13]->id, 'product_variant_id' => null],
            ['quantity' => 1, 'is_selected' => true]
        );

        Notification::create([
            'user_id' => $customer->id,
            'type' => 'promo',
            'title' => 'Flash Sale Pink Festival Dimulai!',
            'message' => 'Gunakan kode ASHOP10 untuk tambahan diskon 10% di seluruh toko pilihan.',
        ]);
    }
}
