'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  MapPin,
  QrCode,
  ShieldCheck,
  Tag,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductImage from '@/components/ui/ProductImage';
import { apiFetch } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type {
  Address,
  CartResponse,
  CourierOption,
  Payment,
  Product,
  Voucher,
} from '@/types';

interface CheckoutItemLine {
  key: string;
  product_id: number;
  product_variant_id?: number | null;
  product_name: string;
  product_image?: string | null;
  variant_label?: string | null;
  store_id: number;
  store_name: string;
  unit_price: number;
  quantity: number;
  weight_grams: number;
  line_total: number;
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, loading: authLoading, refreshUser } = useAuth();
  const { showToast } = useToast();

  const isBuyNow = searchParams.get('buy_now') === '1';
  const buyNowSlug = searchParams.get('slug') || '';
  const buyNowProductId = Number(searchParams.get('product_id') || 0);
  const buyNowVariantId = searchParams.get('variant_id') ? Number(searchParams.get('variant_id')) : null;
  const buyNowQty = Math.max(1, Number(searchParams.get('quantity') || 1));

  const [items, setItems] = useState<CheckoutItemLine[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [couriers, setCouriers] = useState<CourierOption[]>([]);
  const [publicVouchers, setPublicVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);

  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostalCode, setShippingPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [courierCode, setCourierCode] = useState('sicepat');

  const [voucherCode, setVoucherCode] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<Voucher | null>(null);
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [validatingVoucher, setValidatingVoucher] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [addrRes, courierRes, voucherRes] = await Promise.all([
          apiFetch<{ addresses: Address[] }>('/customer/addresses'),
          apiFetch<{ couriers: CourierOption[] }>('/checkout/couriers'),
          apiFetch<{ vouchers: Voucher[] }>('/vouchers/public'),
        ]);

        if (!active) return;

        setAddresses(addrRes.addresses || []);
        setCouriers(courierRes.couriers || []);
        setPublicVouchers(voucherRes.vouchers || []);

        const defaultAddr = addrRes.addresses?.find((a) => a.is_default) || addrRes.addresses?.[0];
        if (defaultAddr) {
          setRecipientName(defaultAddr.recipient_name);
          setRecipientPhone(defaultAddr.phone);
          setShippingAddress(defaultAddr.full_address);
          setShippingCity(defaultAddr.city);
          setShippingPostalCode(defaultAddr.postal_code);
        } else if (user) {
          setRecipientName(user.name);
          setRecipientPhone(user.phone || '');
        }

        if (isBuyNow && buyNowSlug) {
          const pRes = await apiFetch<{ product: Product }>(`/products/${buyNowSlug}`);
          const p = pRes.product;
          const variant = buyNowVariantId
            ? p.variants?.find((v) => v.id === buyNowVariantId)
            : null;
          const unitPrice = variant?.price_override ?? p.effective_price;
          const store = p.seller_store || p.sellerStore;
          setItems([
            {
              key: `bn-${p.id}`,
              product_id: p.id,
              product_variant_id: variant?.id ?? null,
              product_name: p.name,
              product_image: variant?.image_url ?? p.primary_image ?? p.images?.[0]?.image_url,
              variant_label: variant
                ? [variant.size, variant.color].filter(Boolean).join(' / ')
                : null,
              store_id: p.seller_store_id,
              store_name: store?.name || 'Toko A SHOP',
              unit_price: Number(unitPrice),
              quantity: buyNowQty,
              weight_grams: p.weight_grams,
              line_total: Number(unitPrice) * buyNowQty,
            },
          ]);
        } else {
          const cartRes = await apiFetch<CartResponse>('/cart');
          const selected = (cartRes.items || []).filter((i) => i.is_selected);
          setItems(
            selected.map((i) => ({
              key: String(i.id),
              product_id: i.product_id,
              product_variant_id: i.product_variant_id,
              product_name: i.product_name,
              product_image: i.product_image,
              variant_label: i.variant_label,
              store_id: i.store.id,
              store_name: i.store.name,
              unit_price: i.unit_price,
              quantity: i.quantity,
              weight_grams: 300,
              line_total: i.line_total,
            }))
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat halaman checkout.', 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, isAuthenticated, isBuyNow, buyNowSlug, buyNowVariantId, buyNowQty, router, showToast, user]);

  const subtotal = useMemo(() => items.reduce((sum, i) => sum + i.line_total, 0), [items]);

  const storeCount = useMemo(() => {
    return new Set(items.map((i) => i.store_id)).size;
  }, [items]);

  const selectedCourier = useMemo(
    () => couriers.find((c) => c.code === courierCode) || couriers[0],
    [couriers, courierCode]
  );

  const shippingCost = useMemo(() => {
    if (!selectedCourier || items.length === 0) return 0;
    const byStore = new Map<number, number>();
    for (const i of items) {
      byStore.set(i.store_id, (byStore.get(i.store_id) || 0) + i.weight_grams * i.quantity);
    }
    let totalShip = 0;
    for (const grams of byStore.values()) {
      const kg = Math.max(1, Math.ceil(grams / 1000));
      totalShip += selectedCourier.base_cost + (kg - 1) * selectedCourier.per_kg;
    }
    return totalShip;
  }, [items, selectedCourier]);

  const grandTotal = Math.max(0, subtotal + shippingCost - voucherDiscount);

  const handleSelectAddress = (addr: Address) => {
    setRecipientName(addr.recipient_name);
    setRecipientPhone(addr.phone);
    setShippingAddress(addr.full_address);
    setShippingCity(addr.city);
    setShippingPostalCode(addr.postal_code);
  };

  const handleApplyVoucher = async (codeToTry?: string) => {
    const code = (codeToTry ?? voucherCode).trim().toUpperCase();
    if (!code) return;
    setVoucherCode(code);
    setValidatingVoucher(true);
    try {
      const res = await apiFetch<{ valid: boolean; voucher: Voucher; discount_amount: number }>(
        '/vouchers/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code, subtotal }),
        }
      );
      setAppliedVoucher(res.voucher);
      setVoucherDiscount(res.discount_amount);
      showToast(`Voucher ${res.voucher.code} berhasil diterapkan!`, 'success');
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherDiscount(0);
      showToast(err instanceof Error ? err.message : 'Voucher tidak valid.', 'error');
    } finally {
      setValidatingVoucher(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      showToast('Tidak ada produk untuk di-checkout.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        recipient_name: recipientName,
        recipient_phone: recipientPhone,
        shipping_address: shippingAddress,
        shipping_city: shippingCity,
        shipping_postal_code: shippingPostalCode,
        courier_code: courierCode,
        voucher_code: appliedVoucher?.code || null,
        notes: notes || null,
        payment_method: 'QRIS',
      };

      if (isBuyNow && buyNowProductId) {
        payload.buy_now = {
          product_id: buyNowProductId,
          product_variant_id: buyNowVariantId,
          quantity: buyNowQty,
        };
      }

      const res = await apiFetch<{ payment: Payment; message: string }>('/checkout', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      await refreshUser();
      showToast('Pesanan dibuat! Silakan pindai QRIS untuk membayar.', 'success');
      router.push(`/payment/${res.payment.transaction_id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout gagal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || authLoading) {
    return (
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-10">
        <div className="h-96 rounded-3xl bg-white animate-pulse" />
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-3xl border border-[#E8D9D6] p-10 shadow-soft">
          <h1 className="font-heading font-semibold text-2xl text-[#4A3940] mb-2">
            Belum Ada Produk Dipilih
          </h1>
          <p className="text-sm text-[#7F6B72] mb-6">
            Silakan pilih produk di keranjang atau klik Beli Sekarang dari halaman produk.
          </p>
          <Link
            href="/cart"
            className="px-6 py-3 rounded-full bg-[#C96F91] text-white text-sm font-medium"
          >
            Kembali ke Keranjang
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-[#4A3940]">
          Checkout & Pembayaran QRIS
        </h1>
        <p className="text-xs text-[#7F6B72] mt-1">
          Lengkapi alamat pengiriman dan konfirmasi pesanan Anda.
        </p>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Address Section */}
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#C96F91]" />
                <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                  Alamat Pengiriman
                </h2>
              </div>
              <Link href="/account?tab=addresses" className="text-xs font-medium text-[#C96F91] hover:underline">
                Kelola Alamat
              </Link>
            </div>

            {addresses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => handleSelectAddress(addr)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                      shippingAddress === addr.full_address
                        ? 'border-[#C96F91] bg-[#E9A0B5]/20 text-[#4A3940]'
                        : 'border-[#E8D9D6] bg-[#F7F0E5] text-[#4A3940] hover:border-[#C96F91]'
                    }`}
                  >
                    {addr.label} • {addr.city}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">
                  Nama Penerima *
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">
                  Nomor Telepon *
                </label>
                <input
                  type="text"
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">
                  Alamat Lengkap *
                </label>
                <textarea
                  required
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Nama jalan, nomor rumah, RT/RW, kecamatan"
                  className="w-full p-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">
                  Kota / Kabupaten *
                </label>
                <input
                  type="text"
                  required
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">Kode Pos *</label>
                <input
                  type="text"
                  required
                  value={shippingPostalCode}
                  onChange={(e) => setShippingPostalCode(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                />
              </div>
            </div>
          </div>

          {/* Items Summary */}
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
              Produk yang Dibeli ({items.length})
            </h2>
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6]/60"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-white border border-[#E8D9D6] shrink-0">
                    <ProductImage
                      src={item.product_image}
                      alt={item.product_name}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-[#C96F91]">{item.store_name}</p>
                    <p className="font-heading font-semibold text-sm text-[#4A3940] truncate">
                      {item.product_name}
                    </p>
                    {item.variant_label && (
                      <p className="text-xs text-[#7F6B72]">Variasi: {item.variant_label}</p>
                    )}
                    <p className="text-xs text-[#7F6B72]">
                      {item.quantity} × {formatRupiah(item.unit_price)}
                    </p>
                  </div>
                  <div className="font-heading font-semibold text-sm text-[#4A3940]">
                    {formatRupiah(item.line_total)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Courier Selection */}
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4">
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#C96F91]" />
              <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                Pilih Kurir Pengiriman
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {couriers.map((c) => {
                const selected = courierCode === c.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setCourierCode(c.code)}
                    className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between ${
                      selected
                        ? 'border-[#C96F91] bg-[#E9A0B5]/15 shadow-sm'
                        : 'border-[#E8D9D6] bg-[#F7F0E5]/50 hover:border-[#C96F91]'
                    }`}
                  >
                    <div>
                      <p className="font-heading font-semibold text-sm text-[#4A3940]">{c.name}</p>
                      <p className="text-xs text-[#7F6B72]">Estimasi {c.eta}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-sm text-[#C96F91]">
                        {formatRupiah(c.base_cost * Math.max(1, storeCount))}
                      </p>
                      {storeCount > 1 && (
                        <p className="text-[10px] text-[#7F6B72]">{storeCount} toko</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A3940] mb-1">
                Catatan untuk Penjual (Opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Tolong bungkus kado bernuansa pink"
                className="w-full h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
              />
            </div>
          </div>

          {/* Payment Method: QRIS ONLY */}
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-3">
            <div className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#C96F91]" />
              <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                Metode Pembayaran
              </h2>
            </div>

            <div className="p-4 rounded-2xl border-2 border-[#C96F91] bg-[#E9A0B5]/15 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white border border-[#E8D9D6] flex items-center justify-center text-[#C96F91]">
                  <QrCode className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-semibold text-sm text-[#4A3940]">
                      QRIS Dinamis (Satu Metode Pembayaran Resmi)
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#C96F91]" />
                  </div>
                  <p className="text-xs text-[#7F6B72]">
                    Mendukung seluruh e-wallet & mobile banking Indonesia dengan verifikasi otomatis.
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#C96F91] text-white text-xs font-semibold">
                QRIS
              </span>
            </div>
          </div>
        </div>

        {/* Summary & Voucher */}
        <aside className="lg:col-span-4">
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-5 sticky top-28">
            <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
              Ringkasan Pembayaran
            </h2>

            {/* Voucher */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold text-[#4A3940] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#C96F91]" />
                Kode Voucher Diskon
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: ASHOP10"
                  className="flex-1 h-10 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-xs font-semibold uppercase focus:outline-none focus:border-[#C96F91]"
                />
                <button
                  type="button"
                  disabled={validatingVoucher}
                  onClick={() => handleApplyVoucher()}
                  className="px-4 h-10 rounded-xl bg-[#4A3940] hover:bg-[#C96F91] text-white text-xs font-semibold transition-colors"
                >
                  Pakai
                </button>
              </div>
              {publicVouchers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {publicVouchers.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleApplyVoucher(v.code)}
                      className="px-2.5 py-1 rounded-full bg-[#F7F0E5] hover:bg-[#E9A0B5]/30 border border-dashed border-[#C96F91] text-[11px] font-semibold text-[#C96F91]"
                    >
                      {v.code}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#F7F0E5] text-sm">
              <div className="flex justify-between text-[#7F6B72]">
                <span>Subtotal Produk</span>
                <span className="font-medium text-[#4A3940]">{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#7F6B72]">
                <span>Biaya Pengiriman</span>
                <span className="font-medium text-[#4A3940]">{formatRupiah(shippingCost)}</span>
              </div>
              {voucherDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon ({appliedVoucher?.code})</span>
                  <span className="font-semibold">-{formatRupiah(voucherDiscount)}</span>
                </div>
              )}
              <div className="pt-3 border-t border-[#F7F0E5] flex justify-between items-baseline">
                <span className="font-heading font-semibold text-[#4A3940]">Total Pembayaran</span>
                <span className="font-heading font-bold text-2xl text-[#C96F91]">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <QrCode className="w-4 h-4" />
              {submitting ? 'Membuat QRIS...' : 'Buat Pesanan & Bayar QRIS'}
            </button>

            <div className="flex items-start gap-2 text-[11px] text-[#7F6B72]">
              <ShieldCheck className="w-4 h-4 text-[#C96F91] shrink-0 mt-0.5" />
              <span>
                Transaksi diproses dalam database PostgreSQL dengan validasi stok & harga sisi server.
              </span>
            </div>
          </div>
        </aside>
      </form>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />
      <Suspense fallback={<div className="flex-1 p-8 text-center text-sm">Memuat checkout...</div>}>
        <CheckoutContent />
      </Suspense>
      <Footer />
    </div>
  );
}
