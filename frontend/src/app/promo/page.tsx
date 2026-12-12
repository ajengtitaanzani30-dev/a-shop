'use client';

import React, { useEffect, useState } from 'react';
import { Copy, Sparkles, Tag, Zap } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductCard from '@/components/ui/ProductCard';
import CountdownTimer from '@/components/ui/CountdownTimer';
import { apiFetch } from '@/lib/api';
import { formatRupiah, formatShortDate } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import type { PaginatedResponse, Product, Voucher } from '@/types';

export default function PromoPage() {
  const { showToast } = useToast();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [flashProducts, setFlashProducts] = useState<Product[]>([]);
  const [flashEndsAt, setFlashEndsAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ vouchers: Voucher[] }>('/vouchers/public'),
      apiFetch<PaginatedResponse<Product>>('/products?flash_sale=1&per_page=24'),
      apiFetch<{ flash_sale_ends_at: string }>('/storefront/home'),
    ])
      .then(([vRes, pRes, hRes]) => {
        setVouchers(vRes.vouchers || []);
        setFlashProducts(pRes.data || []);
        setFlashEndsAt(hRes.flash_sale_ends_at || null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const copyCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      showToast(`Kode voucher ${code} berhasil disalin!`, 'success');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        <div className="rounded-3xl bg-gradient-to-r from-[#C96F91] via-[#E9A0B5] to-[#C96F91] p-8 sm:p-10 text-white shadow-soft">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold mb-3">
            <Sparkles className="w-4 h-4" />
            A SHOP Promo & Festival
          </div>
          <h1 className="font-heading font-semibold text-3xl sm:text-4xl mb-2">
            Klaim Voucher & Kejar Flash Sale
          </h1>
          <p className="text-sm sm:text-base opacity-95 max-w-2xl">
            Dapatkan potongan harga eksklusif dan penawaran terbatas di seluruh kategori produk A SHOP.
          </p>
        </div>

        {/* Vouchers */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#C96F91]" />
            <h2 className="font-heading font-semibold text-2xl text-[#4A3940]">
              Voucher Diskon Aktif
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {vouchers.map((v) => (
              <div
                key={v.id}
                className="bg-white rounded-3xl border border-dashed border-[#C96F91] p-5 shadow-soft flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-[#E9A0B5]/25 text-[#C96F91] text-xs font-bold tracking-wider">
                      {v.code}
                    </span>
                    <span className="text-xs text-[#7F6B72]">
                      Berlaku s/d {formatShortDate(v.expires_at)}
                    </span>
                  </div>
                  <h3 className="font-heading font-semibold text-base text-[#4A3940]">{v.name}</h3>
                  <p className="text-xs text-[#7F6B72]">{v.description}</p>
                </div>
                <div className="pt-3 border-t border-[#F7F0E5] flex items-center justify-between">
                  <span className="text-xs font-medium text-[#4A3940]">
                    Min. {formatRupiah(v.min_purchase)}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyCode(v.code)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white text-xs font-medium transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Salin Kode
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Flash Sale */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#4A3940] text-white text-xs font-semibold">
                <Zap className="w-4 h-4 text-[#E9A0B5] fill-[#E9A0B5]" />
                Flash Sale
              </div>
              <h2 className="font-heading font-semibold text-2xl text-[#4A3940]">
                Produk Diskon Terbatas
              </h2>
            </div>
            {flashEndsAt && <CountdownTimer targetIso={flashEndsAt} />}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-80 rounded-2xl bg-white animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
              {flashProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
