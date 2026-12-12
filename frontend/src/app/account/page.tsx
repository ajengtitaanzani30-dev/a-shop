'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  CreditCard,
  Heart,
  LayoutDashboard,
  Lock,
  MapPin,
  Package,
  Plus,
  QrCode,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductImage from '@/components/ui/ProductImage';
import ProductCard from '@/components/ui/ProductCard';
import { apiFetch, uploadImageFile } from '@/lib/api';
import {
  formatDateTime,
  formatRupiah,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type {
  Address,
  AppNotification,
  Order,
  OrderItem,
  PaginatedResponse,
  Payment,
  WishlistItem,
} from '@/types';

type TabKey =
  | 'overview'
  | 'profile'
  | 'addresses'
  | 'wishlist'
  | 'orders'
  | 'transactions'
  | 'reviews'
  | 'notifications';

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, loading: authLoading, refreshUser } = useAuth();
  const { showToast } = useToast();

  const activeTab = (searchParams.get('tab') as TabKey) || 'overview';

  // Dashboard Overview
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [recentPayments, setRecentPayments] = useState<Payment[]>([]);

  // Profile (null means use current user value until edited)
  const [profName, setProfName] = useState<string | null>(null);
  const [profPhone, setProfPhone] = useState<string | null>(null);
  const [profGender, setProfGender] = useState<string | null>(null);
  const [profBirth, setProfBirth] = useState<string | null>(null);
  const [profBio, setProfBio] = useState<string | null>(null);
  const [profAvatar, setProfAvatar] = useState<string | null>(null);
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confPass, setConfPass] = useState('');

  // Addresses
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Rumah',
    recipient_name: '',
    phone: '',
    province: 'DKI Jakarta',
    city: '',
    district: '',
    postal_code: '',
    full_address: '',
    is_default: true,
  });

  // Wishlist, Orders, Transactions, Reviews, Notifications
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState('');
  const [transactions, setTransactions] = useState<Payment[]>([]);
  const [eligibleReviewItems, setEligibleReviewItems] = useState<OrderItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<OrderItem | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);

  // Refund modal state
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const [busy, setBusy] = useState(false);

  const loadTabData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      if (activeTab === 'overview') {
        const res = await apiFetch<{
          stats: Record<string, number>;
          recent_orders: Order[];
          recent_payments: Payment[];
        }>('/customer/dashboard');
        setStats(res.stats);
        setRecentOrders(res.recent_orders || []);
        setRecentPayments(res.recent_payments || []);
      } else if (activeTab === 'addresses') {
        const res = await apiFetch<{ addresses: Address[] }>('/customer/addresses');
        setAddresses(res.addresses || []);
      } else if (activeTab === 'wishlist') {
        const res = await apiFetch<{ items: WishlistItem[] }>('/wishlist');
        setWishlist(res.items || []);
      } else if (activeTab === 'orders') {
        const qs = orderFilter ? `?status=${orderFilter}` : '';
        const res = await apiFetch<PaginatedResponse<Order>>(`/orders${qs}`);
        setOrders(res.data || []);
      } else if (activeTab === 'transactions') {
        const res = await apiFetch<PaginatedResponse<Payment>>('/transactions');
        setTransactions(res.data || []);
      } else if (activeTab === 'reviews') {
        const res = await apiFetch<{ items: OrderItem[] }>('/reviews/eligible');
        setEligibleReviewItems(res.items || []);
      } else if (activeTab === 'notifications') {
        const res = await apiFetch<PaginatedResponse<AppNotification>>('/notifications');
        setNotifications(res.data || []);
      }
    } catch {
      // handled per action
    }
  }, [activeTab, isAuthenticated, orderFilter]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      void Promise.resolve().then(() => loadTabData());
    }
  }, [authLoading, isAuthenticated, loadTabData]);

  const resolvedName = profName ?? user?.name ?? '';
  const resolvedPhone = profPhone ?? user?.phone ?? '';
  const resolvedGender = profGender ?? user?.profile?.gender ?? 'female';
  const resolvedBirth = profBirth ?? (user?.profile?.birth_date ? user.profile.birth_date.slice(0, 10) : '');
  const resolvedBio = profBio ?? user?.profile?.bio ?? '';
  const resolvedAvatar = profAvatar ?? user?.profile?.avatar_url ?? '';

  const switchTab = (tab: TabKey) => {
    router.replace(`/account?tab=${tab}`);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: resolvedName,
          phone: resolvedPhone,
          gender: resolvedGender,
          birth_date: resolvedBirth || null,
          bio: resolvedBio,
          avatar_url: resolvedAvatar || null,
        }),
      });
      await refreshUser();
      showToast('Profil berhasil diperbarui!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadImageFile(file, 'avatars');
      setProfAvatar(res.url);
      showToast('Foto profil diunggah. Klik Simpan Profil.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload foto gagal.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          current_password: currPass,
          password: newPass,
          password_confirmation: confPass,
        }),
      });
      setCurrPass('');
      setNewPass('');
      setConfPass('');
      showToast('Password berhasil diubah!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah password.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/customer/addresses', {
        method: 'POST',
        body: JSON.stringify(addrForm),
      });
      setShowAddrForm(false);
      setAddrForm({
        label: 'Rumah',
        recipient_name: '',
        phone: '',
        province: 'DKI Jakarta',
        city: '',
        district: '',
        postal_code: '',
        full_address: '',
        is_default: false,
      });
      await loadTabData();
      showToast('Alamat tersimpan!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan alamat.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/customer/addresses/${id}`, { method: 'DELETE' });
      await loadTabData();
      showToast('Alamat dihapus.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus alamat.', 'error');
    }
  };

  const handleConfirmReceived = async (orderId: number) => {
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>(`/orders/${orderId}/confirm-received`, {
        method: 'POST',
      });
      showToast(res.message, 'success');
      await loadTabData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyelesaikan pesanan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrder) return;
    setBusy(true);
    try {
      await apiFetch('/customer/refunds', {
        method: 'POST',
        body: JSON.stringify({ order_id: refundOrder.id, reason: refundReason }),
      });
      setRefundOrder(null);
      setRefundReason('');
      showToast('Permintaan refund dikirim ke admin.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengajukan refund.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadReviewImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadImageFile(file, 'reviews');
      setReviewImages((prev) => [...prev, res.url].slice(0, 4));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload foto ulasan gagal.', 'error');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setBusy(true);
    try {
      await apiFetch('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          order_item_id: reviewTarget.id,
          rating: reviewRating,
          comment: reviewComment,
          images: reviewImages,
        }),
      });
      setReviewTarget(null);
      setReviewComment('');
      setReviewImages([]);
      setReviewRating(5);
      await loadTabData();
      showToast('Ulasan Anda berhasil diterbitkan!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulasan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkRead = async (id?: number) => {
    try {
      if (id) {
        await apiFetch(`/notifications/${id}/read`, { method: 'POST' });
      } else {
        await apiFetch('/notifications/read-all', { method: 'POST' });
      }
      await loadTabData();
      await refreshUser();
    } catch {
      // ignore
    }
  };

  if (authLoading || !user) {
    return (
      <main className="flex-1 max-w-7xl mx-auto p-8">
        <div className="h-80 rounded-3xl bg-white animate-pulse" />
      </main>
    );
  }

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'Dashboard Akun', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'orders', label: 'Pesanan Saya', icon: <Package className="w-4 h-4" /> },
    { key: 'transactions', label: 'Riwayat Transaksi QRIS', icon: <CreditCard className="w-4 h-4" /> },
    { key: 'wishlist', label: 'Wishlist Saya', icon: <Heart className="w-4 h-4" /> },
    { key: 'reviews', label: 'Ulasan Produk', icon: <Star className="w-4 h-4" /> },
    { key: 'addresses', label: 'Buku Alamat', icon: <MapPin className="w-4 h-4" /> },
    { key: 'notifications', label: 'Notifikasi', icon: <Bell className="w-4 h-4" /> },
    { key: 'profile', label: 'Profil & Keamanan', icon: <UserIcon className="w-4 h-4" /> },
  ];

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-5 shadow-soft">
            <div className="flex items-center gap-3 pb-4 border-b border-[#F7F0E5]">
              <div className="w-12 h-12 rounded-2xl overflow-hidden bg-gradient-to-br from-[#E9A0B5] to-[#C96F91] text-white font-heading font-bold text-lg flex items-center justify-center shrink-0">
                {user.profile?.avatar_url ? (
                  <ProductImage
                    src={user.profile.avatar_url}
                    alt={user.name}
                    className="w-full h-full"
                  />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="font-heading font-semibold text-sm text-[#4A3940] truncate">
                  {user.name}
                </p>
                <p className="text-xs text-[#7F6B72] truncate">{user.email}</p>
              </div>
            </div>

            <nav className="mt-4 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => switchTab(item.key)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    activeTab === item.key
                      ? 'bg-[#C96F91] text-white shadow-sm'
                      : 'text-[#4A3940] hover:bg-[#F7F0E5]'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
              <Link
                href="/cart"
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#4A3940] hover:bg-[#F7F0E5] transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-[#C96F91]" />
                Keranjang Belanja
              </Link>
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <section className="lg:col-span-9 space-y-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                  <p className="text-xs text-[#7F6B72]">Total Pesanan</p>
                  <p className="font-heading font-bold text-2xl text-[#4A3940] mt-1">
                    {stats?.total_orders ?? 0}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                  <p className="text-xs text-[#7F6B72]">Menunggu Bayar</p>
                  <p className="font-heading font-bold text-2xl text-amber-600 mt-1">
                    {stats?.pending_payment ?? 0}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                  <p className="text-xs text-[#7F6B72]">Dalam Pengiriman</p>
                  <p className="font-heading font-bold text-2xl text-indigo-600 mt-1">
                    {stats?.in_delivery ?? 0}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#E8D9D6] p-4 shadow-soft">
                  <p className="text-xs text-[#7F6B72]">Total Belanja</p>
                  <p className="font-heading font-bold text-lg text-[#C96F91] mt-1">
                    {formatRupiah(stats?.total_spent ?? 0)}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                    Pesanan Terbaru
                  </h2>
                  <button
                    type="button"
                    onClick={() => switchTab('orders')}
                    className="text-xs font-medium text-[#C96F91] hover:underline"
                  >
                    Lihat Semua →
                  </button>
                </div>

                {recentOrders.length === 0 ? (
                  <p className="text-sm text-[#7F6B72]">Belum ada pesanan.</p>
                ) : (
                  <div className="space-y-3">
                    {recentOrders.map((ord) => {
                      const st = ORDER_STATUS_LABELS[ord.status];
                      return (
                        <div
                          key={ord.id}
                          className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-heading font-semibold text-sm text-[#4A3940]">
                              {ord.order_number}
                            </p>
                            <p className="text-xs text-[#7F6B72]">
                              {(ord.seller_store || ord.sellerStore)?.name} •{' '}
                              {formatDateTime(ord.created_at)}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-sm text-[#C96F91]">
                              {formatRupiah(ord.total_amount)}
                            </span>
                            {st && (
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${st.color}`}
                              >
                                {st.label}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
                <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                  Transaksi QRIS Terakhir
                </h2>
                {recentPayments.length === 0 ? (
                  <p className="text-sm text-[#7F6B72]">Belum ada transaksi QRIS.</p>
                ) : (
                  <div className="space-y-2.5">
                    {recentPayments.map((pay) => {
                      const pst = PAYMENT_STATUS_LABELS[pay.status];
                      return (
                        <div
                          key={pay.id}
                          className="p-3.5 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <Link
                              href={`/payment/${pay.transaction_id}`}
                              className="font-semibold text-[#4A3940] hover:text-[#C96F91]"
                            >
                              {pay.transaction_id}
                            </Link>
                            <p className="text-[#7F6B72]">{formatDateTime(pay.created_at)}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-[#4A3940]">
                              {formatRupiah(pay.amount)}
                            </span>
                            {pst && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${pst.color}`}
                              >
                                {pst.label}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-heading font-semibold text-xl text-[#4A3940]">Pesanan Saya</h2>
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="h-9 px-3 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-xs"
                >
                  <option value="">Semua Status</option>
                  <option value="pending_payment">Menunggu Pembayaran</option>
                  <option value="paid">Sudah Dibayar</option>
                  <option value="processing">Sedang Dikemas</option>
                  <option value="shipped">Dalam Pengiriman</option>
                  <option value="delivered">Tiba di Tujuan</option>
                  <option value="completed">Selesai</option>
                  <option value="expired">Kedaluwarsa</option>
                </select>
              </div>

              {orders.length === 0 ? (
                <p className="text-sm text-[#7F6B72] py-8 text-center">
                  Belum ada pesanan pada kategori ini.
                </p>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => {
                    const st = ORDER_STATUS_LABELS[ord.status];
                    const store = ord.seller_store || ord.sellerStore;
                    return (
                      <div
                        key={ord.id}
                        className="rounded-2xl border border-[#E8D9D6] p-5 space-y-4 bg-[#F7F0E5]/35"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8D9D6]/70">
                          <div className="text-xs space-y-0.5">
                            <p className="font-heading font-semibold text-sm text-[#4A3940]">
                              {ord.order_number} • {store?.name}
                            </p>
                            <p className="text-[#7F6B72]">
                              Kurir: {ord.courier_service}
                              {ord.shipment?.tracking_number && (
                                <span className="ml-2 text-[#C96F91] font-semibold">
                                  Resi: {ord.shipment.tracking_number}
                                </span>
                              )}
                            </p>
                          </div>
                          {st && (
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold border ${st.color}`}
                            >
                              {st.label}
                            </span>
                          )}
                        </div>

                        <div className="space-y-2.5">
                          {(ord.items || []).map((item) => (
                            <div key={item.id} className="flex items-center gap-3 text-sm">
                              <div className="w-14 h-14 rounded-xl overflow-hidden bg-white border border-[#E8D9D6] shrink-0">
                                <ProductImage
                                  src={item.product_image}
                                  alt={item.product_name}
                                  className="w-full h-full"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-[#4A3940] truncate">
                                  {item.product_name}
                                </p>
                                <p className="text-xs text-[#7F6B72]">
                                  {item.quantity} × {formatRupiah(item.final_unit_price)}
                                  {item.variant_name ? ` (${item.variant_name})` : ''}
                                </p>
                              </div>
                              <p className="font-semibold text-[#4A3940]">
                                {formatRupiah(item.subtotal)}
                              </p>
                            </div>
                          ))}
                        </div>

                        {ord.shipment?.tracking_history && ord.shipment.tracking_history.length > 0 && (
                          <div className="p-3 rounded-xl bg-white border border-[#E8D9D6] text-xs space-y-1.5">
                            <p className="font-semibold text-[#4A3940] flex items-center gap-1.5">
                              <Truck className="w-3.5 h-3.5 text-[#C96F91]" />
                              Status Pengiriman Terbaru:
                            </p>
                            <p className="text-[#7F6B72]">
                              {
                                ord.shipment.tracking_history[
                                  ord.shipment.tracking_history.length - 1
                                ]?.title
                              }{' '}
                              —{' '}
                              {
                                ord.shipment.tracking_history[
                                  ord.shipment.tracking_history.length - 1
                                ]?.description
                              }
                            </p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8D9D6]/70">
                          <div className="text-sm">
                            Total:{' '}
                            <strong className="text-[#C96F91] text-base">
                              {formatRupiah(ord.total_amount)}
                            </strong>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {ord.status === 'pending_payment' && ord.payment && (
                              <Link
                                href={`/payment/${ord.payment.transaction_id}`}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                Bayar QRIS Sekarang
                              </Link>
                            )}
                            {['shipped', 'delivered'].includes(ord.status) && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleConfirmReceived(ord.id)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Pesanan Diterima
                              </button>
                            )}
                            {ord.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => switchTab('reviews')}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#C96F91] text-[#C96F91] text-xs font-semibold"
                              >
                                <Star className="w-3.5 h-3.5" />
                                Beri Ulasan
                              </button>
                            )}
                            {['paid', 'processing', 'delivered', 'completed'].includes(ord.status) && (
                              <button
                                type="button"
                                onClick={() => setRefundOrder(ord)}
                                className="px-3.5 py-2 rounded-full bg-white border border-[#E8D9D6] text-xs font-medium text-[#7F6B72] hover:text-red-600"
                              >
                                Ajukan Refund
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'transactions' && (
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
              <h2 className="font-heading font-semibold text-xl text-[#4A3940]">
                Riwayat Transaksi Pembayaran QRIS
              </h2>
              {transactions.length === 0 ? (
                <p className="text-sm text-[#7F6B72] py-6">Belum ada transaksi.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-[#7F6B72] border-b border-[#E8D9D6]">
                      <tr>
                        <th className="py-3 pr-4">ID Transaksi</th>
                        <th className="py-3 pr-4">Nominal</th>
                        <th className="py-3 pr-4">Gateway</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Tanggal</th>
                        <th className="py-3">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F7F0E5]">
                      {transactions.map((tx) => {
                        const st = PAYMENT_STATUS_LABELS[tx.status];
                        return (
                          <tr key={tx.id}>
                            <td className="py-3 pr-4 font-semibold text-xs text-[#4A3940]">
                              {tx.transaction_id}
                            </td>
                            <td className="py-3 pr-4 font-semibold text-[#C96F91]">
                              {formatRupiah(tx.amount)}
                            </td>
                            <td className="py-3 pr-4 text-xs text-[#7F6B72]">
                              {tx.gateway_provider} {tx.is_sandbox ? '(Sandbox)' : ''}
                            </td>
                            <td className="py-3 pr-4">
                              {st && (
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.color}`}
                                >
                                  {st.label}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-4 text-xs text-[#7F6B72]">
                              {formatDateTime(tx.created_at)}
                            </td>
                            <td className="py-3">
                              <Link
                                href={`/payment/${tx.transaction_id}`}
                                className="text-xs font-semibold text-[#C96F91] hover:underline"
                              >
                                Detail QRIS
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'wishlist' && (
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-5">
              <h2 className="font-heading font-semibold text-xl text-[#4A3940]">
                Wishlist Saya ({wishlist.length})
              </h2>
              {wishlist.length === 0 ? (
                <p className="text-sm text-[#7F6B72] py-6">
                  Belum ada produk di wishlist Anda.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {wishlist.map((w) => (
                    <ProductCard
                      key={w.id}
                      product={w.product}
                      initialWishlisted={true}
                      onWishlistChange={(_, isW) => {
                        if (!isW) {
                          setWishlist((prev) => prev.filter((item) => item.id !== w.id));
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-5">
              <div>
                <h2 className="font-heading font-semibold text-xl text-[#4A3940]">
                  Ulasan Produk
                </h2>
                <p className="text-xs text-[#7F6B72] mt-1">
                  Hanya produk dari pesanan yang telah selesai/diterima yang dapat diulas.
                </p>
              </div>

              {eligibleReviewItems.length === 0 ? (
                <p className="text-sm text-[#7F6B72] py-6">
                  Belum ada produk dari pesanan selesai untuk diulas.
                </p>
              ) : (
                <div className="space-y-3">
                  {eligibleReviewItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-white border border-[#E8D9D6]">
                          <ProductImage
                            src={item.product_image}
                            alt={item.product_name}
                            className="w-full h-full"
                          />
                        </div>
                        <div>
                          <p className="font-heading font-semibold text-sm text-[#4A3940]">
                            {item.product_name}
                          </p>
                          <p className="text-xs text-[#7F6B72]">
                            Pesanan {item.order?.order_number}
                          </p>
                        </div>
                      </div>

                      {item.review ? (
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-0.5 text-amber-400">
                            {Array.from({ length: item.review.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                            ))}
                          </div>
                          <p className="text-xs text-[#7F6B72] max-w-xs truncate">
                            {item.review.comment}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReviewTarget(item)}
                          className="px-4 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
                        >
                          Tulis Ulasan
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'addresses' && (
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-semibold text-xl text-[#4A3940]">
                  Buku Alamat Pengiriman
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddrForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Alamat
                </button>
              </div>

              {showAddrForm && (
                <form
                  onSubmit={handleAddAddress}
                  className="p-5 rounded-2xl bg-[#F7F0E5] border border-[#E8D9D6] grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                >
                  <input
                    type="text"
                    required
                    placeholder="Label (Rumah / Kantor)"
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    className="h-10 px-3 rounded-xl bg-white border border-[#E8D9D6] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Nama Penerima"
                    value={addrForm.recipient_name}
                    onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })}
                    className="h-10 px-3 rounded-xl bg-white border border-[#E8D9D6] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Nomor Telepon"
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    className="h-10 px-3 rounded-xl bg-white border border-[#E8D9D6] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Kota / Kabupaten"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="h-10 px-3 rounded-xl bg-white border border-[#E8D9D6] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Provinsi"
                    value={addrForm.province}
                    onChange={(e) => setAddrForm({ ...addrForm, province: e.target.value })}
                    className="h-10 px-3 rounded-xl bg-white border border-[#E8D9D6] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Kode Pos"
                    value={addrForm.postal_code}
                    onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                    className="h-10 px-3 rounded-xl bg-white border border-[#E8D9D6] text-sm"
                  />
                  <textarea
                    required
                    rows={2}
                    placeholder="Alamat lengkap"
                    value={addrForm.full_address}
                    onChange={(e) => setAddrForm({ ...addrForm, full_address: e.target.value })}
                    className="sm:col-span-2 p-3 rounded-xl bg-white border border-[#E8D9D6] text-sm"
                  />
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddrForm(false)}
                      className="px-4 py-2 rounded-full bg-white border border-[#E8D9D6] text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
                    >
                      Simpan Alamat
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-semibold text-[#4A3940]">
                          {addr.label}
                        </span>
                        {addr.is_default && (
                          <span className="px-2 py-0.5 rounded-full bg-[#C96F91] text-white text-[10px] font-semibold">
                            Utama
                          </span>
                        )}
                      </div>
                      <p className="font-medium text-xs text-[#4A3940]">
                        {addr.recipient_name} • {addr.phone}
                      </p>
                      <p className="text-xs text-[#7F6B72]">
                        {addr.full_address}, {addr.city}, {addr.province} {addr.postal_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="p-2 rounded-xl text-[#7F6B72] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-semibold text-xl text-[#4A3940]">Notifikasi</h2>
                <button
                  type="button"
                  onClick={() => handleMarkRead()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C96F91] hover:underline"
                >
                  <CheckCheck className="w-4 h-4" />
                  Tandai Semua Dibaca
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#7F6B72] py-6">Belum ada notifikasi.</p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleMarkRead(n.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-colors ${
                        n.read_at
                          ? 'bg-white border-[#E8D9D6]/60'
                          : 'bg-[#F7F0E5] border-[#E9A0B5]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-heading font-semibold text-sm text-[#4A3940]">
                          {n.title}
                        </p>
                        <span className="text-[11px] text-[#7F6B72]">
                          {formatDateTime(n.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-[#7F6B72] mt-1">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveProfile}
                className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4"
              >
                <h2 className="font-heading font-semibold text-xl text-[#4A3940]">Edit Profil</h2>

                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#F7F0E5] border border-[#E8D9D6]">
                    <ProductImage src={resolvedAvatar} alt={resolvedName} className="w-full h-full" />
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F7F0E5] hover:bg-[#E9A0B5]/25 border border-[#E8D9D6] text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#C96F91]" />
                    Unggah Foto Profil
                    <input type="file" accept="image/*" onChange={handleUploadAvatar} className="hidden" />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      required
                      value={resolvedName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">No. Telepon</label>
                    <input
                      type="text"
                      value={resolvedPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Jenis Kelamin</label>
                    <select
                      value={resolvedGender}
                      onChange={(e) => setProfGender(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                    >
                      <option value="female">Perempuan</option>
                      <option value="male">Laki-laki</option>
                      <option value="other">Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal Lahir</label>
                    <input
                      type="date"
                      value={resolvedBirth}
                      onChange={(e) => setProfBirth(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Bio</label>
                    <textarea
                      rows={2}
                      value={resolvedBio}
                      onChange={(e) => setProfBio(e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-full bg-[#C96F91] text-white text-sm font-medium btn-font"
                >
                  Simpan Perubahan Profil
                </button>
              </form>

              <form
                onSubmit={handleChangePassword}
                className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#C96F91]" />
                  <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                    Ubah Password
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <input
                    type="password"
                    required
                    placeholder="Password saat ini"
                    value={currPass}
                    onChange={(e) => setCurrPass(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Password baru"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Konfirmasi password baru"
                    value={confPass}
                    onChange={(e) => setConfPass(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-full bg-[#4A3940] hover:bg-[#C96F91] text-white text-sm font-medium btn-font transition-colors"
                >
                  Perbarui Password
                </button>
              </form>
            </div>
          )}
        </section>
      </div>

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReview}
            className="max-w-md w-full bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-card-hover space-y-4"
          >
            <h3 className="font-heading font-semibold text-lg text-[#4A3940]">
              Ulas {reviewTarget.product_name}
            </h3>

            <div>
              <p className="text-xs font-semibold mb-1.5">Rating (1 - 5 Bintang)</p>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= reviewRating ? 'text-amber-400 fill-amber-400' : 'text-stone-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Komentar</label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Ceritakan pengalaman Anda dengan produk ini..."
                className="w-full p-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
              />
            </div>

            <div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#C96F91]" />
                Unggah Foto Ulasan (Opsional)
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadReviewImage}
                  className="hidden"
                />
              </label>
              {reviewImages.length > 0 && (
                <div className="flex gap-2 mt-2">
                  {reviewImages.map((u, idx) => (
                    <div key={idx} className="w-12 h-12 rounded-lg overflow-hidden border">
                      <ProductImage src={u} alt="Preview" className="w-full h-full" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2 rounded-full border border-[#E8D9D6] text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
              >
                Kirim Ulasan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Refund Modal */}
      {refundOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRefund}
            className="max-w-md w-full bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-card-hover space-y-4"
          >
            <h3 className="font-heading font-semibold text-lg text-[#4A3940]">
              Ajukan Refund ({refundOrder.order_number})
            </h3>
            <textarea
              required
              minLength={10}
              rows={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Jelaskan alasan pengajuan pengembalian dana..."
              className="w-full p-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundOrder(null)}
                className="px-4 py-2 rounded-full border border-[#E8D9D6] text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-full bg-[#C96F91] text-white text-xs font-semibold"
              >
                Kirim Pengajuan
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

export default function AccountPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />
      <Suspense fallback={<div className="flex-1 p-8 text-center text-sm">Memuat akun...</div>}>
        <AccountContent />
      </Suspense>
      <Footer />
    </div>
  );
}
