'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Edit3,
  FolderKanban,
  Home,
  LayoutDashboard,
  Package,
  PackagePlus,
  Plus,
  Star,
  Store,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ProductImage from '@/components/ui/ProductImage';
import { apiFetch, uploadImageFile } from '@/lib/api';
import { formatDateTime, formatRupiah, ORDER_STATUS_LABELS } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Category, Order, PaginatedResponse, Product, Review, SellerStore } from '@/types';

type SellerTab =
  | 'dashboard'
  | 'products'
  | 'add-product'
  | 'categories'
  | 'stock'
  | 'orders'
  | 'shipping'
  | 'sales-history'
  | 'reviews'
  | 'store-profile';

interface VariantInput {
  size: string;
  color: string;
  color_hex: string;
  price_override: string;
  stock: string;
}

export default function SellerDashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<SellerTab>('dashboard');
  const [store, setStore] = useState<SellerStore | null>(null);
  const [stats, setStats] = useState<{
    total_products: number;
    total_orders: number;
    new_orders: number;
    total_sales: number;
  } | null>(null);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [salesChart, setSalesChart] = useState<Array<{ date: string; revenue: number; orders: number }>>([]);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [busy, setBusy] = useState(false);

  // Add/Edit Product form
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodForm, setProdForm] = useState({
    category_id: '',
    name: '',
    description: '',
    price: '',
    discount_price: '',
    stock: '20',
    weight_grams: '300',
    is_flash_sale: false,
    is_active: true,
    images: ['/images/products/parfum-2.webp'],
  });
  const [variants, setVariants] = useState<VariantInput[]>([
    { size: 'Standar', color: 'Rose Pink', color_hex: '#E9A0B5', price_override: '', stock: '20' },
  ]);

  // Shipping modal
  const [shipOrderTarget, setShipOrderTarget] = useState<Order | null>(null);
  const [trackingNumber, setTrackingNumber] = useState('');

  // Store profile form
  const [storeForm, setStoreForm] = useState({
    name: '',
    description: '',
    city: '',
    province: '',
    phone: '',
    logo_url: '',
  });

  const loadData = useCallback(async () => {
    if (!isAuthenticated || !user || !['seller', 'admin'].includes(user.role)) return;
    try {
      const [dashRes, catRes, prodRes, ordRes, revRes] = await Promise.all([
        apiFetch<{
          store: SellerStore;
          stats: {
            total_products: number;
            total_orders: number;
            new_orders: number;
            total_sales: number;
          };
          best_sellers: Product[];
          sales_chart: Array<{ date: string; revenue: number; orders: number }>;
        }>('/seller/dashboard'),
        apiFetch<{ categories: Category[] }>('/categories'),
        apiFetch<PaginatedResponse<Product>>(`/seller/products?q=${encodeURIComponent(productSearch)}`),
        apiFetch<PaginatedResponse<Order>>('/seller/orders'),
        apiFetch<PaginatedResponse<Review>>('/seller/reviews'),
      ]);

      setStore(dashRes.store);
      setStats(dashRes.stats);
      setBestSellers(dashRes.best_sellers || []);
      setSalesChart(dashRes.sales_chart || []);
      setCategories(catRes.categories || []);
      setProducts(prodRes.data || []);
      setOrders(ordRes.data || []);
      setReviews(revRes.data || []);

      if (dashRes.store) {
        setStoreForm({
          name: dashRes.store.name || '',
          description: dashRes.store.description || '',
          city: dashRes.store.city || '',
          province: dashRes.store.province || '',
          phone: dashRes.store.phone || '',
          logo_url: dashRes.store.logo_url || '',
        });
      }
      if (!prodForm.category_id && catRes.categories?.[0]) {
        setProdForm((p) => ({ ...p, category_id: String(catRes.categories[0].id) }));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat data toko.', 'error');
    }
  }, [isAuthenticated, user, productSearch, prodForm.category_id, showToast]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (user && !['seller', 'admin'].includes(user.role)) {
      return;
    }
    void Promise.resolve().then(() => loadData());
  }, [authLoading, isAuthenticated, user, router, loadData]);

  if (authLoading) {
    return <div className="min-h-screen bg-[#F7F0E5] p-8 text-sm">Memuat Seller Studio...</div>;
  }

  if (user && !['seller', 'admin'].includes(user.role)) {
    return (
      <div className="min-h-screen bg-[#F7F0E5] flex items-center justify-center p-4">
        <div className="max-w-md bg-white rounded-3xl border border-[#E8D9D6] p-8 text-center shadow-soft space-y-4">
          <h1 className="font-heading font-semibold text-xl text-[#4A3940]">Akses Khusus Seller</h1>
          <p className="text-sm text-[#7F6B72]">
            Akun Anda ({user.role}) tidak memiliki akses ke Seller Dashboard.
          </p>
          <Link
            href="/"
            className="inline-block px-6 py-2.5 rounded-full bg-[#C96F91] text-white text-sm font-medium"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdForm({
      category_id: categories[0] ? String(categories[0].id) : '',
      name: '',
      description: '',
      price: '',
      discount_price: '',
      stock: '20',
      weight_grams: '300',
      is_flash_sale: false,
      is_active: true,
      images: ['/images/products/parfum-2.webp'],
    });
    setVariants([
      { size: 'Standar', color: 'Rose Pink', color_hex: '#E9A0B5', price_override: '', stock: '20' },
    ]);
  };

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdForm({
      category_id: String(p.category_id),
      name: p.name,
      description: p.description,
      price: String(p.price),
      discount_price: p.discount_price ? String(p.discount_price) : '',
      stock: String(p.stock),
      weight_grams: String(p.weight_grams),
      is_flash_sale: p.is_flash_sale,
      is_active: p.is_active,
      images:
        p.images && p.images.length > 0
          ? p.images.map((img) => img.image_url)
          : ['/images/products/parfum-2.webp'],
    });
    setVariants(
      p.variants && p.variants.length > 0
        ? p.variants.map((v) => ({
            size: v.size || '',
            color: v.color || '',
            color_hex: v.color_hex || '#E9A0B5',
            price_override: v.price_override ? String(v.price_override) : '',
            stock: String(v.stock),
          }))
        : []
    );
    setTab('add-product');
  };

  const handleUploadProductImg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadImageFile(file, 'products');
      setProdForm((prev) => ({
        ...prev,
        images: [...prev.images.filter(Boolean), res.url].slice(0, 6),
      }));
      showToast('Foto produk diunggah.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload gagal.', 'error');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        category_id: Number(prodForm.category_id),
        name: prodForm.name,
        description: prodForm.description,
        price: Number(prodForm.price),
        discount_price: prodForm.discount_price ? Number(prodForm.discount_price) : null,
        stock: Number(prodForm.stock),
        weight_grams: Number(prodForm.weight_grams) || 300,
        is_flash_sale: prodForm.is_flash_sale,
        is_active: prodForm.is_active,
        images: prodForm.images.filter((i) => i.trim() !== ''),
        variants: variants.map((v) => ({
          size: v.size || null,
          color: v.color || null,
          color_hex: v.color_hex || null,
          price_override: v.price_override ? Number(v.price_override) : null,
          stock: Number(v.stock || 0),
        })),
      };

      if (editingProductId) {
        await apiFetch(`/seller/products/${editingProductId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        showToast('Produk diperbarui!', 'success');
      } else {
        await apiFetch('/seller/products', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        showToast('Produk baru berhasil ditambahkan!', 'success');
      }
      resetProductForm();
      setTab('products');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan produk.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('Hapus produk ini dari toko Anda?')) return;
    try {
      await apiFetch(`/seller/products/${id}`, { method: 'DELETE' });
      showToast('Produk dihapus.', 'info');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus produk.', 'error');
    }
  };

  const handleQuickStock = async (p: Product, newStock: number) => {
    try {
      await apiFetch(`/seller/products/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify({ stock: Math.max(0, newStock) }),
      });
      showToast(`Stok ${p.name} diperbarui.`, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal update stok.', 'error');
    }
  };

  const handleProcessOrder = async (orderId: number, action: 'pack' | 'deliver') => {
    setBusy(true);
    try {
      await apiFetch(`/seller/orders/${orderId}/process`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      showToast('Status pesanan diperbarui!', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses pesanan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleShipOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shipOrderTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/seller/orders/${shipOrderTarget.id}/ship`, {
        method: 'POST',
        body: JSON.stringify({ tracking_number: trackingNumber }),
      });
      setShipOrderTarget(null);
      setTrackingNumber('');
      showToast('Nomor resi disimpan & pesanan dikirim!', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim pesanan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/seller/store', {
        method: 'PUT',
        body: JSON.stringify(storeForm),
      });
      showToast('Profil toko berhasil diperbarui!', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan profil toko.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const sidebarMenus: Array<{ key: SellerTab; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'products', label: 'Produk Saya', icon: <Package className="w-4 h-4" /> },
    { key: 'add-product', label: 'Tambah Produk', icon: <PackagePlus className="w-4 h-4" /> },
    { key: 'categories', label: 'Kategori', icon: <FolderKanban className="w-4 h-4" /> },
    { key: 'stock', label: 'Stok Produk', icon: <Boxes className="w-4 h-4" /> },
    { key: 'orders', label: 'Pesanan Masuk', icon: <ClipboardList className="w-4 h-4" /> },
    { key: 'shipping', label: 'Pengiriman', icon: <Truck className="w-4 h-4" /> },
    { key: 'sales-history', label: 'Riwayat Penjualan', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'reviews', label: 'Ulasan', icon: <Star className="w-4 h-4" /> },
    { key: 'store-profile', label: 'Profil Toko', icon: <Store className="w-4 h-4" /> },
  ];

  const paidOrders = orders.filter((o) =>
    ['paid', 'processing', 'shipped', 'delivered', 'completed'].includes(o.status)
  );

  return (
    <div className="min-h-screen bg-[#F7F0E5] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-68 bg-white border-b lg:border-b-0 lg:border-r border-[#E8D9D6] p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E9A0B5] to-[#C96F91] text-white font-heading font-bold flex items-center justify-center">
                A
              </div>
              <div>
                <p className="font-heading font-semibold text-sm text-[#4A3940]">A SHOP Seller</p>
                <p className="text-[11px] text-[#C96F91] truncate max-w-[140px]">
                  {store?.name || 'Seller Studio'}
                </p>
              </div>
            </Link>
          </div>

          {store && (
            <div className="p-3 rounded-2xl bg-[#F7F0E5] border border-[#E8D9D6] text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#4A3940]">Status Toko</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    store.verification_status === 'verified'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {store.verification_status}
                </span>
              </div>
              <p className="text-[#7F6B72]">{store.city}</p>
            </div>
          )}

          <nav className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-1.5">
            {sidebarMenus.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  if (m.key === 'add-product' && tab !== 'add-product') resetProductForm();
                  setTab(m.key);
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                  tab === m.key
                    ? 'bg-[#C96F91] text-white shadow-sm'
                    : 'text-[#4A3940] hover:bg-[#F7F0E5]'
                }`}
              >
                {m.icon}
                <span className="truncate">{m.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden lg:block pt-6 border-t border-[#F7F0E5] space-y-2">
          <Link
            href="/"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-[#7F6B72] hover:bg-[#F7F0E5]"
          >
            <Home className="w-4 h-4 text-[#C96F91]" />
            Lihat Marketplace
          </Link>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 p-5 sm:p-8 space-y-6 overflow-x-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading font-semibold text-2xl text-[#4A3940]">
              {sidebarMenus.find((m) => m.key === tab)?.label}
            </h1>
            <p className="text-xs text-[#7F6B72]">
              Kelola toko {store?.name} secara eksklusif dan aman.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetProductForm();
                setTab('add-product');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Tambah Produk
            </button>
          </div>
        </div>

        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                <p className="text-xs text-[#7F6B72]">Total Produk</p>
                <p className="font-heading font-bold text-2xl text-[#4A3940] mt-1">
                  {stats?.total_products ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                <p className="text-xs text-[#7F6B72]">Total Pesanan</p>
                <p className="font-heading font-bold text-2xl text-[#4A3940] mt-1">
                  {stats?.total_orders ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                <p className="text-xs text-[#7F6B72]">Pesanan Baru</p>
                <p className="font-heading font-bold text-2xl text-amber-600 mt-1">
                  {stats?.new_orders ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                <p className="text-xs text-[#7F6B72]">Total Penjualan</p>
                <p className="font-heading font-bold text-xl text-[#C96F91] mt-1">
                  {formatRupiah(stats?.total_sales ?? 0)}
                </p>
              </div>
            </div>

            {/* Sales Chart */}
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft">
              <h2 className="font-heading font-semibold text-base text-[#4A3940] mb-4">
                Grafik Penjualan 14 Hari Terakhir
              </h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesChart}>
                    <defs>
                      <linearGradient id="sellerPinkGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#C96F91" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#E9A0B5" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8D9D6" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#7F6B72' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#7F6B72' }} />
                    <Tooltip
                      formatter={(val) =>
                        formatRupiah(Number(val ?? 0))
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#C96F91"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#sellerPinkGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Best Sellers */}
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
              <h2 className="font-heading font-semibold text-base text-[#4A3940]">
                Produk Terlaris Toko
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {bestSellers.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex items-center gap-3"
                  >
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-white border shrink-0">
                      <ProductImage src={p.primary_image} alt={p.name} className="w-full h-full" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#4A3940] truncate">{p.name}</p>
                      <p className="text-xs text-[#C96F91] font-semibold">
                        {formatRupiah(p.effective_price)}
                      </p>
                      <p className="text-[11px] text-[#7F6B72]">
                        {p.sold_count} terjual • Stok {p.stock}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'products' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Cari produk toko..."
                className="h-10 px-4 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-sm w-full sm:w-72"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                  <tr>
                    <th className="py-3 pr-4">Produk</th>
                    <th className="py-3 pr-4">Kategori</th>
                    <th className="py-3 pr-4">Harga</th>
                    <th className="py-3 pr-4">Stok</th>
                    <th className="py-3 pr-4">Terjual</th>
                    <th className="py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7F0E5]">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F7F0E5] shrink-0">
                            <ProductImage
                              src={p.primary_image}
                              alt={p.name}
                              className="w-full h-full"
                            />
                          </div>
                          <div>
                            <p className="font-semibold text-[#4A3940]">{p.name}</p>
                            <p className="text-[11px] text-[#7F6B72]">{p.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#7F6B72]">{p.category?.name}</td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#C96F91]">
                          {formatRupiah(p.effective_price)}
                        </p>
                        {p.discount_price && (
                          <p className="text-[11px] text-[#7F6B72] line-through">
                            {formatRupiah(p.price)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-semibold">{p.stock}</td>
                      <td className="py-3 pr-4">{p.sold_count}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditProduct(p)}
                            className="p-2 rounded-xl bg-[#F7F0E5] hover:bg-[#E9A0B5]/30 text-[#4A3940]"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600"
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'add-product' && (
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-3xl border border-[#E8D9D6] p-6 sm:p-8 shadow-soft space-y-5 max-w-4xl"
          >
            <h2 className="font-heading font-semibold text-xl text-[#4A3940]">
              {editingProductId ? 'Edit Produk' : 'Tambah Produk Baru'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Produk *</label>
                <input
                  type="text"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Kategori *</label>
                <select
                  required
                  value={prodForm.category_id}
                  onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Harga Normal (Rp) *</label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={prodForm.price}
                  onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Harga Diskon (Opsional)
                </label>
                <input
                  type="number"
                  min={500}
                  value={prodForm.discount_price}
                  onChange={(e) => setProdForm({ ...prodForm, discount_price: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Stok *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={prodForm.stock}
                  onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Berat (gram)</label>
                <input
                  type="number"
                  min={10}
                  value={prodForm.weight_grams}
                  onChange={(e) => setProdForm({ ...prodForm, weight_grams: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Deskripsi Produk *</label>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>
            </div>

            {/* Product Images */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#4A3940]">Foto Produk</label>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#C96F91]" />
                  Upload Gambar
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadProductImg}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-3">
                {prodForm.images.map((url, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden border">
                    <ProductImage src={url} alt="Produk" className="w-full h-full" />
                    {prodForm.images.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setProdForm((p) => ({
                            ...p,
                            images: p.images.filter((_, i) => i !== idx),
                          }))
                        }
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white text-xs"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <input
                type="text"
                placeholder="Atau tempel URL foto produk utama (mis. /images/products/parfum-2.webp)"
                value={prodForm.images[0] || ''}
                onChange={(e) =>
                  setProdForm((p) => ({
                    ...p,
                    images: [e.target.value, ...p.images.slice(1)],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-xs"
              />
            </div>

            {/* Variants */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#4A3940]">Variasi Produk</label>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((v) => [
                      ...v,
                      { size: '', color: '', color_hex: '#E9A0B5', price_override: '', stock: '10' },
                    ])
                  }
                  className="text-xs font-semibold text-[#C96F91] hover:underline"
                >
                  + Tambah Variasi
                </button>
              </div>
              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input
                    type="text"
                    placeholder="Ukuran"
                    value={v.size}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, size: e.target.value } : item))
                      )
                    }
                    className="h-9 px-2.5 rounded-lg bg-[#F7F0E5] border border-[#E8D9D6] text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Warna"
                    value={v.color}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, color: e.target.value } : item))
                      )
                    }
                    className="h-9 px-2.5 rounded-lg bg-[#F7F0E5] border border-[#E8D9D6] text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Hex (#E9A0B5)"
                    value={v.color_hex}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, color_hex: e.target.value } : item
                        )
                      )
                    }
                    className="h-9 px-2.5 rounded-lg bg-[#F7F0E5] border border-[#E8D9D6] text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Stok"
                    value={v.stock}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, stock: e.target.value } : item))
                      )
                    }
                    className="h-9 px-2.5 rounded-lg bg-[#F7F0E5] border border-[#E8D9D6] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                    className="h-9 rounded-lg bg-red-50 text-red-600 text-xs font-medium"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={prodForm.is_flash_sale}
                  onChange={(e) => setProdForm({ ...prodForm, is_flash_sale: e.target.checked })}
                  className="accent-[#C96F91]"
                />
                Ikutkan Flash Sale
              </label>
              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={prodForm.is_active}
                  onChange={(e) => setProdForm({ ...prodForm, is_active: e.target.checked })}
                  className="accent-[#C96F91]"
                />
                Produk Aktif Dijual
              </label>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={busy}
                className="px-7 py-3 rounded-full bg-[#C96F91] text-white text-sm font-medium btn-font shadow-soft"
              >
                {busy ? 'Menyimpan...' : editingProductId ? 'Perbarui Produk' : 'Terbitkan Produk'}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetProductForm();
                  setTab('products');
                }}
                className="px-5 py-3 rounded-full border border-[#E8D9D6] text-sm"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {tab === 'categories' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft">
            <h2 className="font-heading font-semibold text-lg text-[#4A3940] mb-4">
              Kategori Marketplace Aktif
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl bg-[#F7F0E5]/70 border border-[#E8D9D6] space-y-2"
                >
                  <p className="font-heading font-semibold text-sm text-[#4A3940]">{c.name}</p>
                  <p className="text-xs text-[#7F6B72]">{c.description}</p>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-white text-[#C96F91] text-[11px] font-semibold">
                    {c.products_count ?? 0} produk di marketplace
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'stock' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
              Kelola Stok Produk Cepat
            </h2>
            <div className="space-y-3">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-[#F7F0E5]/50 border border-[#E8D9D6] flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border">
                      <ProductImage src={p.primary_image} alt={p.name} className="w-full h-full" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[#4A3940]">{p.name}</p>
                      <p className="text-xs text-[#7F6B72]">
                        Harga: {formatRupiah(p.effective_price)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickStock(p, p.stock - 1)}
                      className="w-8 h-8 rounded-full bg-white border border-[#E8D9D6] font-bold"
                    >
                      -
                    </button>
                    <span className="w-12 text-center font-semibold text-sm">{p.stock}</span>
                    <button
                      type="button"
                      onClick={() => handleQuickStock(p, p.stock + 1)}
                      className="w-8 h-8 rounded-full bg-white border border-[#E8D9D6] font-bold"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickStock(p, p.stock + 10)}
                      className="px-3 py-1.5 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
                    >
                      +10 Stok
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(tab === 'orders' || tab === 'shipping') && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
              {tab === 'orders' ? 'Pesanan Masuk Toko' : 'Manajemen Pengiriman & Resi'}
            </h2>
            {orders.length === 0 ? (
              <p className="text-sm text-[#7F6B72]">Belum ada pesanan masuk.</p>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => {
                  const st = ORDER_STATUS_LABELS[ord.status];
                  return (
                    <div
                      key={ord.id}
                      className="p-5 rounded-2xl bg-[#F7F0E5]/50 border border-[#E8D9D6] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-heading font-semibold text-sm text-[#4A3940]">
                            {ord.order_number} • {ord.recipient_name}
                          </p>
                          <p className="text-xs text-[#7F6B72]">
                            {ord.shipping_address}, {ord.shipping_city} ({ord.courier_service})
                          </p>
                          {ord.shipment?.tracking_number && (
                            <p className="text-xs font-semibold text-[#C96F91] mt-0.5">
                              No. Resi: {ord.shipment.tracking_number}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#C96F91]">
                            {formatRupiah(ord.total_amount)}
                          </span>
                          {st && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.color}`}
                            >
                              {st.label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E8D9D6]/60">
                        {ord.status === 'paid' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleProcessOrder(ord.id, 'pack')}
                            className="px-4 py-1.5 rounded-full bg-sky-600 text-white text-xs font-semibold"
                          >
                            Kemas Pesanan
                          </button>
                        )}
                        {['paid', 'processing'].includes(ord.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setShipOrderTarget(ord);
                              setTrackingNumber('');
                            }}
                            className="px-4 py-1.5 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
                          >
                            Input Resi & Kirim
                          </button>
                        )}
                        {ord.status === 'shipped' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleProcessOrder(ord.id, 'deliver')}
                            className="px-4 py-1.5 rounded-full bg-teal-600 text-white text-xs font-semibold"
                          >
                            Tandai Tiba di Tujuan
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'sales-history' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
              Riwayat Penjualan Terverifikasi
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                  <tr>
                    <th className="py-3 pr-4">No. Pesanan</th>
                    <th className="py-3 pr-4">Pembeli</th>
                    <th className="py-3 pr-4">Total</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7F0E5]">
                  {paidOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 pr-4 font-semibold">{o.order_number}</td>
                      <td className="py-3 pr-4 text-xs">{o.recipient_name}</td>
                      <td className="py-3 pr-4 font-semibold text-[#C96F91]">
                        {formatRupiah(o.total_amount)}
                      </td>
                      <td className="py-3 pr-4 text-xs uppercase">{o.status}</td>
                      <td className="py-3 text-xs text-[#7F6B72]">{formatDateTime(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'reviews' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
              Ulasan Pembeli untuk Toko Anda
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#7F6B72]">Belum ada ulasan produk.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-sm text-[#4A3940]">
                        {r.product?.name} — <span className="text-[#C96F91]">{r.user?.name}</span>
                      </p>
                      <span className="text-xs font-bold text-amber-600">{r.rating} ★</span>
                    </div>
                    <p className="text-xs text-[#4A3940]/85">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'store-profile' && (
          <form
            onSubmit={handleSaveStore}
            className="bg-white rounded-3xl border border-[#E8D9D6] p-6 sm:p-8 shadow-soft space-y-4 max-w-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-semibold text-xl text-[#4A3940]">Profil Toko</h2>
              {store?.verification_status === 'verified' && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Terverifikasi Admin
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Toko</label>
                <input
                  type="text"
                  required
                  value={storeForm.name}
                  onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Telepon Toko</label>
                <input
                  type="text"
                  value={storeForm.phone}
                  onChange={(e) => setStoreForm({ ...storeForm, phone: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Kota</label>
                <input
                  type="text"
                  required
                  value={storeForm.city}
                  onChange={(e) => setStoreForm({ ...storeForm, city: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Provinsi</label>
                <input
                  type="text"
                  value={storeForm.province}
                  onChange={(e) => setStoreForm({ ...storeForm, province: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Deskripsi Toko</label>
                <textarea
                  rows={3}
                  value={storeForm.description}
                  onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })}
                  className="w-full p-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-full bg-[#C96F91] text-white text-sm font-medium btn-font"
            >
              Simpan Profil Toko
            </button>
          </form>
        )}
      </main>

      {/* Ship Modal */}
      {shipOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleShipOrder}
            className="max-w-md w-full bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-card-hover space-y-4"
          >
            <h3 className="font-heading font-semibold text-lg text-[#4A3940]">
              Masukkan Nomor Resi ({shipOrderTarget.order_number})
            </h3>
            <p className="text-xs text-[#7F6B72]">Kurir: {shipOrderTarget.courier_service}</p>
            <input
              type="text"
              required
              minLength={5}
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="Contoh: SCPT-20261130-8899"
              className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShipOrderTarget(null)}
                className="px-4 py-2 rounded-full border border-[#E8D9D6] text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
              >
                Kirim Sekarang
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
