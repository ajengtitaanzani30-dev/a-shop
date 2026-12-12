'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FolderKanban,
  Home,
  LayoutDashboard,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ProductImage from '@/components/ui/ProductImage';
import { apiFetch } from '@/lib/api';
import {
  formatDateTime,
  formatRupiah,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type {
  Category,
  Order,
  PaginatedResponse,
  Payment,
  Product,
  SellerStore,
  User,
  Voucher,
} from '@/types';

type AdminTab =
  | 'dashboard'
  | 'users'
  | 'sellers'
  | 'verify-stores'
  | 'products'
  | 'categories'
  | 'orders'
  | 'payments'
  | 'vouchers'
  | 'reports'
  | 'audit-logs'
  | 'settings';

interface WebhookLog {
  id: number;
  gateway_provider: string;
  event_type: string;
  external_id?: string | null;
  signature_valid: boolean;
  processing_status: string;
  error_message?: string | null;
  created_at: string;
}

interface RefundRow {
  id: number;
  amount: number;
  reason: string;
  status: string;
  created_at: string;
  user?: User;
  order?: Order;
}

interface AuditRow {
  id: number;
  action: string;
  entity_type?: string | null;
  entity_id?: number | null;
  ip_address?: string | null;
  created_at: string;
  user?: User | null;
}

interface SettingRow {
  id: number;
  key: string;
  value: string;
  type: string;
  group: string;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [dashStats, setDashStats] = useState<Record<string, number> | null>(null);
  const [revenueChart, setRevenueChart] = useState<Array<{ date: string; revenue: number }>>([]);
  const [categoryStats, setCategoryStats] = useState<Array<{ name: string; products_count: number }>>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);

  const [usersList, setUsersList] = useState<User[]>([]);
  const [storesList, setStoresList] = useState<SellerStore[]>([]);
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [ordersList, setOrdersList] = useState<Order[]>([]);
  const [paymentsList, setPaymentsList] = useState<Payment[]>([]);
  const [webhooksList, setWebhooksList] = useState<WebhookLog[]>([]);
  const [refundsList, setRefundsList] = useState<RefundRow[]>([]);
  const [vouchersList, setVouchersList] = useState<Voucher[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [settingsList, setSettingsList] = useState<SettingRow[]>([]);
  const [qrisRuntime, setQrisRuntime] = useState<{
    driver: string;
    is_sandbox: boolean;
    expiry_minutes: number;
  } | null>(null);

  // Sales report state
  const [reportFrom, setReportFrom] = useState(() =>
    new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
  );
  const [reportTo, setReportTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [salesReport, setSalesReport] = useState<{
    summary: {
      orders_count: number;
      gross_sales: number;
      total_discounts: number;
      total_shipping: number;
    };
    by_store: Array<{
      store_name: string;
      orders_count: number;
      gross_sales: number;
      shipping_total: number;
      discount_total: number;
    }>;
  } | null>(null);

  // Forms
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [voucherForm, setVoucherForm] = useState({
    code: '',
    name: '',
    discount_type: 'percentage' as 'percentage' | 'fixed',
    discount_value: '10',
    min_purchase: '100000',
    max_discount: '50000',
  });
  const [busy, setBusy] = useState(false);

  const loadTab = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'admin') return;
    try {
      if (tab === 'dashboard') {
        const res = await apiFetch<{
          stats: Record<string, number>;
          revenue_chart: Array<{ date: string; revenue: number }>;
          category_stats: Array<{ name: string; products_count: number }>;
          recent_orders: Order[];
        }>('/admin/dashboard');
        setDashStats(res.stats);
        setRevenueChart(res.revenue_chart || []);
        setCategoryStats(res.category_stats || []);
        setRecentOrders(res.recent_orders || []);
      } else if (tab === 'users') {
        const res = await apiFetch<PaginatedResponse<User>>('/admin/users');
        setUsersList(res.data || []);
      } else if (tab === 'sellers' || tab === 'verify-stores') {
        const qs = tab === 'verify-stores' ? '?verification_status=pending' : '';
        const res = await apiFetch<PaginatedResponse<SellerStore>>(`/admin/stores${qs}`);
        setStoresList(res.data || []);
      } else if (tab === 'products') {
        const res = await apiFetch<PaginatedResponse<Product>>('/admin/products');
        setProductsList(res.data || []);
      } else if (tab === 'categories') {
        const res = await apiFetch<{ categories: Category[] }>('/admin/categories');
        setCategoriesList(res.categories || []);
      } else if (tab === 'orders') {
        const res = await apiFetch<PaginatedResponse<Order>>('/admin/orders');
        setOrdersList(res.data || []);
      } else if (tab === 'payments') {
        const res = await apiFetch<{
          payments: PaginatedResponse<Payment>;
          webhooks: WebhookLog[];
          refunds: RefundRow[];
        }>('/admin/payments');
        setPaymentsList(res.payments?.data || []);
        setWebhooksList(res.webhooks || []);
        setRefundsList(res.refunds || []);
      } else if (tab === 'vouchers') {
        const res = await apiFetch<{ vouchers: Voucher[] }>('/admin/vouchers');
        setVouchersList(res.vouchers || []);
      } else if (tab === 'reports') {
        const res = await apiFetch<{
          summary: {
            orders_count: number;
            gross_sales: number;
            total_discounts: number;
            total_shipping: number;
          };
          by_store: Array<{
            store_name: string;
            orders_count: number;
            gross_sales: number;
            shipping_total: number;
            discount_total: number;
          }>;
        }>(`/admin/reports/sales?from=${reportFrom}&to=${reportTo}`);
        setSalesReport(res);
      } else if (tab === 'audit-logs') {
        const res = await apiFetch<PaginatedResponse<AuditRow>>('/admin/audit-logs');
        setAuditLogs(res.data || []);
      } else if (tab === 'settings') {
        const res = await apiFetch<{
          settings: SettingRow[];
          qris_runtime: { driver: string; is_sandbox: boolean; expiry_minutes: number };
        }>('/admin/settings');
        setSettingsList(res.settings || []);
        setQrisRuntime(res.qris_runtime);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat data admin.', 'error');
    }
  }, [isAuthenticated, user, tab, reportFrom, reportTo, showToast]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (user?.role === 'admin') {
      void Promise.resolve().then(() => loadTab());
    }
  }, [authLoading, isAuthenticated, user, router, loadTab]);

  if (authLoading) {
    return <div className="min-h-screen bg-[#F7F0E5] p-8 text-sm">Memuat Admin Center...</div>;
  }

  if (user && user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#F7F0E5] flex items-center justify-center p-4">
        <div className="max-w-md bg-white rounded-3xl border border-[#E8D9D6] p-8 text-center shadow-soft space-y-4">
          <h1 className="font-heading font-semibold text-xl text-[#4A3940]">Akses Ditolak (403)</h1>
          <p className="text-sm text-[#7F6B72]">
            Halaman ini hanya dapat diakses oleh Administrator marketplace A SHOP.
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

  const toggleUserActive = async (u: User) => {
    try {
      await apiFetch(`/admin/users/${u.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      showToast(`Status akun ${u.name} diperbarui.`, 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status.', 'error');
    }
  };

  const handleVerifyStore = async (storeId: number, status: 'verified' | 'rejected') => {
    setBusy(true);
    try {
      await apiFetch(`/admin/stores/${storeId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ verification_status: status }),
      });
      showToast(`Toko berhasil diubah menjadi ${status}.`, 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal verifikasi toko.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleProduct = async (p: Product, field: 'is_active' | 'is_featured') => {
    try {
      await apiFetch(`/admin/products/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify({ [field]: !p[field] }),
      });
      showToast('Produk diperbarui.', 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui produk.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc }),
      });
      setCatName('');
      setCatDesc('');
      showToast('Kategori baru ditambahkan!', 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat kategori.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    try {
      await apiFetch(`/admin/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      showToast('Status pesanan diperbarui.', 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status pesanan.', 'error');
    }
  };

  const handleProcessRefund = async (refundId: number, status: 'processed' | 'rejected') => {
    try {
      await apiFetch(`/admin/refunds/${refundId}/process`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      showToast(`Refund ${status}.`, 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses refund.', 'error');
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/admin/vouchers', {
        method: 'POST',
        body: JSON.stringify({
          code: voucherForm.code,
          name: voucherForm.name,
          discount_type: voucherForm.discount_type,
          discount_value: Number(voucherForm.discount_value),
          min_purchase: Number(voucherForm.min_purchase || 0),
          max_discount: voucherForm.max_discount ? Number(voucherForm.max_discount) : null,
        }),
      });
      setVoucherForm({
        code: '',
        name: '',
        discount_type: 'percentage',
        discount_value: '10',
        min_purchase: '100000',
        max_discount: '50000',
      });
      showToast('Voucher berhasil dibuat!', 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat voucher.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteVoucher = async (id: number) => {
    try {
      await apiFetch(`/admin/vouchers/${id}`, { method: 'DELETE' });
      showToast('Voucher dihapus.', 'info');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus voucher.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          settings: settingsList.map((s) => ({ key: s.key, value: s.value })),
        }),
      });
      showToast('Pengaturan sistem disimpan!', 'success');
      await loadTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportSalesCsv = () => {
    if (!salesReport) return;
    const rows = [
      ['Nama Toko', 'Jumlah Pesanan', 'Gross Sales', 'Ongkir', 'Diskon'],
      ...salesReport.by_store.map((r) => [
        r.store_name,
        String(r.orders_count),
        String(r.gross_sales),
        String(r.shipping_total),
        String(r.discount_total),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ashop-sales-${reportFrom}-to-${reportTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const menus: Array<{ key: AdminTab; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'users', label: 'Manajemen Pengguna', icon: <Users className="w-4 h-4" /> },
    { key: 'sellers', label: 'Manajemen Seller', icon: <Store className="w-4 h-4" /> },
    { key: 'verify-stores', label: 'Verifikasi Toko', icon: <BadgeCheck className="w-4 h-4" /> },
    { key: 'products', label: 'Manajemen Produk', icon: <Package className="w-4 h-4" /> },
    { key: 'categories', label: 'Manajemen Kategori', icon: <FolderKanban className="w-4 h-4" /> },
    { key: 'orders', label: 'Manajemen Pesanan', icon: <ClipboardList className="w-4 h-4" /> },
    { key: 'payments', label: 'Monitoring Pembayaran', icon: <CreditCard className="w-4 h-4" /> },
    { key: 'vouchers', label: 'Manajemen Voucher', icon: <Tag className="w-4 h-4" /> },
    { key: 'reports', label: 'Laporan Penjualan', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'audit-logs', label: 'Log Aktivitas', icon: <Activity className="w-4 h-4" /> },
    { key: 'settings', label: 'Pengaturan Sistem', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F7F0E5] flex flex-col lg:flex-row">
      {/* Admin Sidebar */}
      <aside className="lg:w-72 bg-white border-b lg:border-b-0 lg:border-r border-[#E8D9D6] p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#C96F91] to-[#4A3940] text-white font-heading font-bold flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-heading font-semibold text-sm text-[#4A3940]">A SHOP Admin</p>
              <p className="text-[11px] text-[#C96F91]">Marketplace Control</p>
            </div>
          </Link>

          <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            {menus.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setTab(m.key)}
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

        <div className="hidden lg:block pt-5 border-t border-[#F7F0E5]">
          <Link
            href="/"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-[#7F6B72] hover:bg-[#F7F0E5]"
          >
            <Home className="w-4 h-4 text-[#C96F91]" />
            Kembali ke Storefront
          </Link>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 p-5 sm:p-8 space-y-6 overflow-x-hidden">
        <div>
          <h1 className="font-heading font-semibold text-2xl text-[#4A3940]">
            {menus.find((m) => m.key === tab)?.label}
          </h1>
          <p className="text-xs text-[#7F6B72]">
            Akses penuh administrasi marketplace A SHOP • Database PostgreSQL
          </p>
        </div>

        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                <p className="text-[11px] text-[#7F6B72]">Total Customer</p>
                <p className="font-heading font-bold text-2xl text-[#4A3940] mt-1">
                  {dashStats?.total_customers ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                <p className="text-[11px] text-[#7F6B72]">Total Seller</p>
                <p className="font-heading font-bold text-2xl text-[#4A3940] mt-1">
                  {dashStats?.total_sellers ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                <p className="text-[11px] text-[#7F6B72]">Total Produk</p>
                <p className="font-heading font-bold text-2xl text-[#4A3940] mt-1">
                  {dashStats?.total_products ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                <p className="text-[11px] text-[#7F6B72]">Transaksi Lunas</p>
                <p className="font-heading font-bold text-2xl text-emerald-700 mt-1">
                  {dashStats?.total_transactions ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                <p className="text-[11px] text-[#7F6B72]">Menunggu Bayar</p>
                <p className="font-heading font-bold text-2xl text-amber-600 mt-1">
                  {dashStats?.pending_payment_orders ?? 0}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                <p className="text-[11px] text-[#7F6B72]">Total Penjualan</p>
                <p className="font-heading font-bold text-base text-[#C96F91] mt-1">
                  {formatRupiah(dashStats?.total_sales ?? 0)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft">
                <h2 className="font-heading font-semibold text-base text-[#4A3940] mb-4">
                  Tren Penjualan Marketplace (14 Hari)
                </h2>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={revenueChart}>
                      <defs>
                        <linearGradient id="adminPink" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#C96F91" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#E9A0B5" stopOpacity={0} />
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
                        fill="url(#adminPink)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft">
                <h2 className="font-heading font-semibold text-base text-[#4A3940] mb-4">
                  Distribusi Produk per Kategori
                </h2>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8D9D6" />
                      <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#7F6B72' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#7F6B72' }} />
                      <Tooltip />
                      <Bar dataKey="products_count" fill="#E9A0B5" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-3">
              <h2 className="font-heading font-semibold text-base text-[#4A3940]">
                Pesanan Marketplace Terbaru
              </h2>
              <div className="space-y-2.5">
                {recentOrders.map((o) => (
                  <div
                    key={o.id}
                    className="p-3.5 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#4A3940]">{o.order_number}</span> —{' '}
                      <span>{o.user?.name}</span> ({o.seller_store?.name || o.sellerStore?.name})
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-[#C96F91]">
                        {formatRupiah(o.total_amount)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-[#E8D9D6] uppercase text-[10px] font-semibold">
                        {o.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                <tr>
                  <th className="py-3 pr-4">Nama</th>
                  <th className="py-3 pr-4">Email</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F7F0E5]">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-semibold">{u.name}</td>
                    <td className="py-3 pr-4 text-xs text-[#7F6B72]">{u.email}</td>
                    <td className="py-3 pr-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F7F0E5] text-[#C96F91] text-xs font-semibold uppercase">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {u.is_active ? (
                        <span className="text-emerald-700 font-semibold">Aktif</span>
                      ) : (
                        <span className="text-red-600 font-semibold">Nonaktif</span>
                      )}
                    </td>
                    <td className="py-3">
                      {u.id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u)}
                          className="px-3 py-1 rounded-full border border-[#E8D9D6] hover:border-[#C96F91] text-xs font-medium"
                        >
                          {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(tab === 'sellers' || tab === 'verify-stores') && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            {storesList.length === 0 ? (
              <p className="text-sm text-[#7F6B72]">Tidak ada toko dalam daftar ini.</p>
            ) : (
              <div className="space-y-3">
                {storesList.map((st) => (
                  <div
                    key={st.id}
                    className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border">
                        <ProductImage src={st.logo_url} alt={st.name} className="w-full h-full" />
                      </div>
                      <div>
                        <p className="font-heading font-semibold text-sm text-[#4A3940]">
                          {st.name}
                        </p>
                        <p className="text-xs text-[#7F6B72]">
                          Pemilik: {st.user?.name} ({st.user?.email}) • {st.city}
                        </p>
                        <span
                          className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            st.verification_status === 'verified'
                              ? 'bg-emerald-100 text-emerald-700'
                              : st.verification_status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {st.verification_status}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {st.verification_status !== 'verified' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyStore(st.id, 'verified')}
                          className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verifikasi
                        </button>
                      )}
                      {st.verification_status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyStore(st.id, 'rejected')}
                          className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-red-600 text-white text-xs font-semibold"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Tolak
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'products' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                <tr>
                  <th className="py-3 pr-4">Produk</th>
                  <th className="py-3 pr-4">Toko</th>
                  <th className="py-3 pr-4">Harga</th>
                  <th className="py-3 pr-4">Stok</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F7F0E5]">
                {productsList.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4 font-semibold">{p.name}</td>
                    <td className="py-3 pr-4 text-xs text-[#7F6B72]">
                      {(p.seller_store || p.sellerStore)?.name}
                    </td>
                    <td className="py-3 pr-4 text-[#C96F91] font-semibold">
                      {formatRupiah(p.effective_price)}
                    </td>
                    <td className="py-3 pr-4">{p.stock}</td>
                    <td className="py-3 pr-4 text-xs">
                      {p.is_active ? 'Aktif' : 'Nonaktif'}
                    </td>
                    <td className="py-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleProduct(p, 'is_active')}
                        className="px-3 py-1 rounded-full border border-[#E8D9D6] text-xs"
                      >
                        {p.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleProduct(p, 'is_featured')}
                        className={`px-3 py-1 rounded-full text-xs ${
                          p.is_featured ? 'bg-[#C96F91] text-white' : 'bg-[#F7F0E5]'
                        }`}
                      >
                        Featured
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateCategory}
              className="lg:col-span-4 bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4 h-fit"
            >
              <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                Tambah Kategori Baru
              </h2>
              <input
                type="text"
                required
                placeholder="Nama kategori"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
              />
              <textarea
                rows={3}
                placeholder="Deskripsi kategori"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5 inline mr-1" /> Simpan Kategori
              </button>
            </form>

            <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-3">
              {categoriesList.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex items-center justify-between"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#4A3940]">{c.name}</p>
                    <p className="text-xs text-[#7F6B72]">
                      {c.products_count ?? 0} produk • slug: {c.slug}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                <tr>
                  <th className="py-3 pr-4">No. Pesanan</th>
                  <th className="py-3 pr-4">Pembeli</th>
                  <th className="py-3 pr-4">Toko</th>
                  <th className="py-3 pr-4">Total</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Ubah Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F7F0E5]">
                {ordersList.map((o) => {
                  const st = ORDER_STATUS_LABELS[o.status];
                  return (
                    <tr key={o.id}>
                      <td className="py-3 pr-4 font-semibold">{o.order_number}</td>
                      <td className="py-3 pr-4 text-xs">{o.user?.name}</td>
                      <td className="py-3 pr-4 text-xs">
                        {(o.seller_store || o.sellerStore)?.name}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#C96F91]">
                        {formatRupiah(o.total_amount)}
                      </td>
                      <td className="py-3 pr-4">
                        {st && (
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.color}`}>
                            {st.label}
                          </span>
                        )}
                      </td>
                      <td className="py-3">
                        <select
                          value={o.status}
                          onChange={(e) => handleUpdateOrderStatus(o.id, e.target.value)}
                          className="h-8 px-2 rounded-lg bg-[#F7F0E5] border border-[#E8D9D6] text-xs"
                        >
                          {Object.keys(ORDER_STATUS_LABELS).map((k) => (
                            <option key={k} value={k}>
                              {ORDER_STATUS_LABELS[k].label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'payments' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft overflow-x-auto">
              <h2 className="font-heading font-semibold text-lg text-[#4A3940] mb-4">
                Transaksi QRIS Marketplace
              </h2>
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                  <tr>
                    <th className="py-3 pr-4">Transaction ID</th>
                    <th className="py-3 pr-4">Pembeli</th>
                    <th className="py-3 pr-4">Nominal</th>
                    <th className="py-3 pr-4">Provider</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7F0E5]">
                  {paymentsList.map((p) => {
                    const st = PAYMENT_STATUS_LABELS[p.status];
                    return (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-semibold text-xs">{p.transaction_id}</td>
                        <td className="py-3 pr-4 text-xs">{p.user?.name}</td>
                        <td className="py-3 pr-4 font-semibold text-[#C96F91]">
                          {formatRupiah(p.amount)}
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          {p.gateway_provider} {p.is_sandbox ? '(Sandbox)' : ''}
                        </td>
                        <td className="py-3 pr-4">
                          {st && (
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${st.color}`}>
                              {st.label}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-xs text-[#7F6B72]">{formatDateTime(p.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {refundsList.length > 0 && (
              <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-3">
                <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                  Permintaan Refund
                </h2>
                {refundsList.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-sm text-[#4A3940]">
                        {r.order?.order_number} • {r.user?.name} ({formatRupiah(r.amount)})
                      </p>
                      <p className="text-[#7F6B72]">Alasan: {r.reason}</p>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-white text-[10px] font-bold uppercase">
                        {r.status}
                      </span>
                    </div>
                    {r.status === 'requested' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleProcessRefund(r.id, 'processed')}
                          className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Proses Refund
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProcessRefund(r.id, 'rejected')}
                          className="px-3.5 py-1.5 rounded-full bg-red-600 text-white text-xs font-semibold"
                        >
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-3">
              <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                Log Webhook QRIS Terbaru
              </h2>
              {webhooksList.length === 0 ? (
                <p className="text-xs text-[#7F6B72]">Belum ada webhook tercatat.</p>
              ) : (
                <div className="space-y-2">
                  {webhooksList.map((w) => (
                    <div
                      key={w.id}
                      className="p-3 rounded-xl bg-[#F7F0E5]/60 border border-[#E8D9D6] text-xs flex flex-wrap justify-between gap-2"
                    >
                      <span>
                        <strong>{w.event_type}</strong> • {w.external_id || '-'} (
                        {w.signature_valid ? 'Signature Valid' : 'Invalid Signature'})
                      </span>
                      <span className="text-[#7F6B72]">
                        {w.processing_status} • {formatDateTime(w.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'vouchers' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateVoucher}
              className="lg:col-span-4 bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-3.5 h-fit"
            >
              <h2 className="font-heading font-semibold text-lg text-[#4A3940]">Buat Voucher Baru</h2>
              <input
                type="text"
                required
                placeholder="Kode (mis. ROSE20)"
                value={voucherForm.code}
                onChange={(e) =>
                  setVoucherForm({ ...voucherForm, code: e.target.value.toUpperCase() })
                }
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm uppercase"
              />
              <input
                type="text"
                required
                placeholder="Nama Voucher"
                value={voucherForm.name}
                onChange={(e) => setVoucherForm({ ...voucherForm, name: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
              />
              <select
                value={voucherForm.discount_type}
                onChange={(e) =>
                  setVoucherForm({
                    ...voucherForm,
                    discount_type: e.target.value as 'percentage' | 'fixed',
                  })
                }
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
              >
                <option value="percentage">Persentase (%)</option>
                <option value="fixed">Nominal Tetap (Rp)</option>
              </select>
              <input
                type="number"
                required
                placeholder="Nilai diskon"
                value={voucherForm.discount_value}
                onChange={(e) => setVoucherForm({ ...voucherForm, discount_value: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
              />
              <input
                type="number"
                placeholder="Minimal belanja (Rp)"
                value={voucherForm.min_purchase}
                onChange={(e) => setVoucherForm({ ...voucherForm, min_purchase: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
              >
                Simpan Voucher
              </button>
            </form>

            <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-3">
              {vouchersList.map((v) => (
                <div
                  key={v.id}
                  className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#C96F91] text-white text-xs font-bold">
                      {v.code}
                    </span>
                    <p className="font-semibold text-sm text-[#4A3940] mt-1">{v.name}</p>
                    <p className="text-xs text-[#7F6B72]">
                      Min. {formatRupiah(v.min_purchase)} • Terpakai {v.used_count}x
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteVoucher(v.id)}
                    className="p-2 rounded-xl text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'reports' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Dari Tanggal</label>
                  <input
                    type="date"
                    value={reportFrom}
                    onChange={(e) => setReportFrom(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Sampai Tanggal</label>
                  <input
                    type="date"
                    value={reportTo}
                    onChange={(e) => setReportTo(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={exportSalesCsv}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4A3940] hover:bg-[#C96F91] text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-4 h-4" />
                Ekspor CSV
              </button>
            </div>

            {salesReport && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                    <p className="text-xs text-[#7F6B72]">Pesanan Terbayar</p>
                    <p className="font-heading font-bold text-2xl text-[#4A3940]">
                      {salesReport.summary.orders_count}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                    <p className="text-xs text-[#7F6B72]">Omzet Penjualan</p>
                    <p className="font-heading font-bold text-xl text-[#C96F91]">
                      {formatRupiah(salesReport.summary.gross_sales)}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                    <p className="text-xs text-[#7F6B72]">Total Diskon Voucher</p>
                    <p className="font-heading font-bold text-xl text-[#4A3940]">
                      {formatRupiah(salesReport.summary.total_discounts)}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E8D9D6] p-5 shadow-soft">
                    <p className="text-xs text-[#7F6B72]">Total Ongkir</p>
                    <p className="font-heading font-bold text-xl text-[#4A3940]">
                      {formatRupiah(salesReport.summary.total_shipping)}
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                      <tr>
                        <th className="py-3 pr-4">Toko Penjual</th>
                        <th className="py-3 pr-4">Jumlah Pesanan</th>
                        <th className="py-3 pr-4">Gross Sales</th>
                        <th className="py-3">Ongkos Kirim</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F7F0E5]">
                      {salesReport.by_store.map((s, idx) => (
                        <tr key={idx}>
                          <td className="py-3 pr-4 font-semibold">{s.store_name}</td>
                          <td className="py-3 pr-4">{s.orders_count}</td>
                          <td className="py-3 pr-4 font-semibold text-[#C96F91]">
                            {formatRupiah(s.gross_sales)}
                          </td>
                          <td className="py-3">{formatRupiah(s.shipping_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'audit-logs' && (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                <tr>
                  <th className="py-3 pr-4">Aksi</th>
                  <th className="py-3 pr-4">Pengguna</th>
                  <th className="py-3 pr-4">Entitas</th>
                  <th className="py-3 pr-4">IP Address</th>
                  <th className="py-3">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F7F0E5]">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 pr-4 font-semibold text-xs text-[#C96F91]">{log.action}</td>
                    <td className="py-3 pr-4 text-xs">{log.user?.email || 'System / Webhook'}</td>
                    <td className="py-3 pr-4 text-xs">
                      {log.entity_type} #{log.entity_id ?? '-'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#7F6B72]">{log.ip_address || '-'}</td>
                    <td className="py-3 text-xs text-[#7F6B72]">{formatDateTime(log.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-3xl border border-[#E8D9D6] p-6 sm:p-8 shadow-soft space-y-5 max-w-3xl"
          >
            {qrisRuntime && (
              <div className="p-4 rounded-2xl bg-[#F7F0E5] border border-[#E9A0B5] text-xs space-y-1">
                <p className="font-semibold text-[#4A3940]">
                  Runtime Payment Gateway QRIS: {qrisRuntime.driver.toUpperCase()} (
                  {qrisRuntime.is_sandbox ? 'Mode Sandbox / Mock' : 'Live Production'})
                </p>
                <p className="text-[#7F6B72]">
                  Masa berlaku QRIS: {qrisRuntime.expiry_minutes} menit. Konfigurasi driver diatur di{' '}
                  <code>backend/.env</code> (<code>QRIS_DRIVER</code>).
                </p>
              </div>
            )}

            <div className="space-y-3.5">
              {settingsList.map((s, idx) => (
                <div key={s.id}>
                  <label className="block text-xs font-semibold text-[#4A3940] mb-1">
                    {s.key} <span className="text-[#7F6B72] font-normal">({s.group})</span>
                  </label>
                  <input
                    type="text"
                    value={s.value}
                    onChange={(e) =>
                      setSettingsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row))
                      )
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-7 py-3 rounded-full bg-[#C96F91] text-white text-sm font-medium btn-font shadow-soft"
            >
              Simpan Pengaturan Sistem
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
