'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductImage from '@/components/ui/ProductImage';
import { apiFetch } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { CartItem, CartResponse } from '@/types';

export default function CartPage() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadCart = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<CartResponse>('/cart');
      setCart(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat keranjang.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    if (!authLoading) {
      void Promise.resolve().then(() => loadCart());
    }
  }, [authLoading, loadCart]);

  const groupedByStore = useMemo(() => {
    const map = new Map<number, { store: CartItem['store']; items: CartItem[] }>();
    for (const item of cart?.items || []) {
      const group = map.get(item.store.id);
      if (group) {
        group.items.push(item);
      } else {
        map.set(item.store.id, { store: item.store, items: [item] });
      }
    }
    return Array.from(map.values());
  }, [cart]);

  const allSelected = useMemo(() => {
    if (!cart || cart.items.length === 0) return false;
    return cart.items.every((i) => i.is_selected);
  }, [cart]);

  const handleToggleAll = async () => {
    try {
      const res = await apiFetch<CartResponse>('/cart/select-all', {
        method: 'POST',
        body: JSON.stringify({ is_selected: !allSelected }),
      });
      setCart(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui pilihan.', 'error');
    }
  };

  const handleUpdateItem = async (
    itemId: number,
    payload: { quantity?: number; is_selected?: boolean }
  ) => {
    setBusyId(itemId);
    try {
      const res = await apiFetch<CartResponse>(`/cart/items/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setCart(res);
      await refreshUser();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui item.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveItem = async (itemId: number) => {
    setBusyId(itemId);
    try {
      const res = await apiFetch<CartResponse>(`/cart/items/${itemId}`, {
        method: 'DELETE',
      });
      setCart(res);
      await refreshUser();
      showToast('Produk dihapus dari keranjang.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus produk.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-[#E9A0B5]/25 text-[#C96F91] flex items-center justify-center">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-[#4A3940]">
              Keranjang Belanja
            </h1>
            <p className="text-xs text-[#7F6B72]">
              Pilih produk yang ingin Anda checkout dengan QRIS.
            </p>
          </div>
        </div>

        {!authLoading && !isAuthenticated ? (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-12 text-center shadow-soft max-w-xl mx-auto">
            <ShoppingBag className="w-12 h-12 text-[#E9A0B5] mx-auto mb-3" />
            <h2 className="font-heading font-semibold text-xl text-[#4A3940] mb-2">
              Login untuk Melihat Keranjang Anda
            </h2>
            <p className="text-sm text-[#7F6B72] mb-6">
              Keranjang belanja tersimpan aman di akun Anda sehingga bisa diakses kapan saja.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#C96F91] text-white font-medium btn-font"
            >
              Masuk Sekarang <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : loading ? (
          <div className="h-72 rounded-3xl bg-white animate-pulse" />
        ) : !cart || cart.items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-12 text-center shadow-soft max-w-xl mx-auto">
            <ShoppingBag className="w-12 h-12 text-[#E9A0B5] mx-auto mb-3" />
            <h2 className="font-heading font-semibold text-xl text-[#4A3940] mb-2">
              Keranjang Masih Kosong
            </h2>
            <p className="text-sm text-[#7F6B72] mb-6">
              Yuk jelajahi katalog A SHOP dan temukan produk favoritmu!
            </p>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#C96F91] text-white font-medium btn-font"
            >
              Mulai Belanja <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Cart Items */}
            <div className="lg:col-span-8 space-y-4">
              <div className="bg-white rounded-2xl border border-[#E8D9D6] px-5 py-3.5 shadow-soft flex items-center justify-between">
                <label className="inline-flex items-center gap-3 cursor-pointer text-sm font-medium text-[#4A3940]">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={handleToggleAll}
                    className="w-4 h-4 accent-[#C96F91] rounded"
                  />
                  Pilih Semua Produk ({cart.items.length})
                </label>
                <span className="text-xs text-[#7F6B72]">
                  {cart.summary.selected_items} item terpilih
                </span>
              </div>

              {groupedByStore.map(({ store, items }) => (
                <div
                  key={store.id}
                  className="bg-white rounded-3xl border border-[#E8D9D6] p-5 shadow-soft space-y-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#F7F0E5]">
                    <Link
                      href={`/stores/${store.slug}`}
                      className="inline-flex items-center gap-2 font-heading font-semibold text-sm text-[#4A3940] hover:text-[#C96F91]"
                    >
                      <Store className="w-4 h-4 text-[#C96F91]" />
                      {store.name}
                    </Link>
                    <span className="text-xs text-[#7F6B72] inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#E9A0B5]" />
                      {store.city}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b last:border-b-0 last:pb-0 border-[#F7F0E5]"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.is_selected}
                            disabled={busyId === item.id}
                            onChange={() =>
                              handleUpdateItem(item.id, { is_selected: !item.is_selected })
                            }
                            className="w-4 h-4 accent-[#C96F91] shrink-0"
                          />
                          <Link
                            href={`/products/${item.product_slug}`}
                            className="w-20 h-20 rounded-2xl overflow-hidden bg-[#F7F0E5] border border-[#E8D9D6] shrink-0"
                          >
                            <ProductImage
                              src={item.product_image}
                              alt={item.product_name}
                              className="w-full h-full"
                            />
                          </Link>
                          <div className="min-w-0 flex-1 space-y-1">
                            <Link
                              href={`/products/${item.product_slug}`}
                              className="font-heading font-semibold text-sm text-[#4A3940] hover:text-[#C96F91] line-clamp-2"
                            >
                              {item.product_name}
                            </Link>
                            {item.variant_label && (
                              <p className="text-xs text-[#7F6B72]">Variasi: {item.variant_label}</p>
                            )}
                            <div className="flex items-baseline gap-2">
                              <span className="font-semibold text-sm text-[#C96F91]">
                                {formatRupiah(item.unit_price)}
                              </span>
                              {item.original_price > item.unit_price && (
                                <span className="text-xs text-[#7F6B72] line-through">
                                  {formatRupiah(item.original_price)}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#7F6B72]">
                              Stok tersedia: {item.available_stock}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 pl-7 sm:pl-0">
                          <div className="inline-flex items-center rounded-full border border-[#E8D9D6] bg-[#F7F0E5]">
                            <button
                              type="button"
                              disabled={busyId === item.id || item.quantity <= 1}
                              onClick={() =>
                                handleUpdateItem(item.id, { quantity: item.quantity - 1 })
                              }
                              className="w-8 h-8 flex items-center justify-center text-[#4A3940] disabled:opacity-40"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={
                                busyId === item.id || item.quantity >= item.available_stock
                              }
                              onClick={() =>
                                handleUpdateItem(item.id, { quantity: item.quantity + 1 })
                              }
                              className="w-8 h-8 flex items-center justify-center text-[#4A3940] disabled:opacity-40"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-right min-w-[100px]">
                            <p className="font-heading font-semibold text-sm text-[#4A3940]">
                              {formatRupiah(item.line_total)}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label="Hapus produk"
                            className="p-2 rounded-xl text-[#7F6B72] hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <aside className="lg:col-span-4">
              <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-5 sticky top-28">
                <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                  Ringkasan Belanja
                </h2>

                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between text-[#7F6B72]">
                    <span>Produk terpilih</span>
                    <span className="font-medium text-[#4A3940]">
                      {cart.summary.selected_items} item
                    </span>
                  </div>
                  <div className="flex justify-between text-[#7F6B72]">
                    <span>Subtotal produk</span>
                    <span className="font-medium text-[#4A3940]">
                      {formatRupiah(cart.summary.selected_subtotal)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-[#F7F0E5] flex justify-between items-baseline">
                    <span className="font-heading font-semibold text-[#4A3940]">Total Estimasi</span>
                    <span className="font-heading font-bold text-xl text-[#C96F91]">
                      {formatRupiah(cart.summary.estimated_total)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={cart.summary.selected_items < 1}
                  onClick={() => router.push('/checkout')}
                  className="w-full py-3.5 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  Lanjut ke Checkout
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="p-3.5 rounded-2xl bg-[#F7F0E5] text-xs text-[#7F6B72] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C96F91] shrink-0 mt-0.5" />
                  <span>
                    Stok dan harga tervalidasi otomatis saat checkout. Pembayaran menggunakan QRIS
                    dinamis.
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
