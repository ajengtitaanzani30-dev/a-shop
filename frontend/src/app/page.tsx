'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Copy,
  Flame,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingUp,
  Zap,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductCard from '@/components/ui/ProductCard';
import ProductImage from '@/components/ui/ProductImage';
import CountdownTimer from '@/components/ui/CountdownTimer';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { apiFetch } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import type { Category, Product, Voucher } from '@/types';

interface HomeData {
  categories: Category[];
  flash_sale: Product[];
  best_sellers: Product[];
  new_arrivals: Product[];
  recommended: Product[];
  vouchers: Voucher[];
  flash_sale_ends_at: string;
}

export default function HomePage() {
  const { showToast } = useToast();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<HomeData>('/storefront/home')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Gagal memuat beranda.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const copyVoucher = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      showToast(`Kode voucher ${code} disalin!`, 'success');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#F7F0E5] via-white to-[#E9A0B5]/25 border-b border-[#E8D9D6]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left Hero Copy */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E9A0B5]/60 shadow-sm text-xs font-medium text-[#C96F91]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Pink Season Festival • Diskon hingga 35% + Voucher Eksklusif
                </div>

                <h1 className="font-heading font-semibold text-3xl sm:text-5xl text-[#4A3940] leading-[1.15] tracking-tight">
                  Belanja Elegan untuk Setiap Kebutuhanmu di{' '}
                  <span className="text-[#C96F91]">A SHOP</span>
                </h1>

                <p className="text-base sm:text-lg text-[#7F6B72] max-w-xl leading-relaxed">
                  <em>&ldquo;Everything You Need, All in One Place.&rdquo;</em> — Temukan kurasi
                  terbaik dari fashion, sepatu, parfum signature, skincare, makeup, hingga
                  elektronik dengan pembayaran QRIS instan.
                </p>

                <div className="flex flex-wrap items-center gap-3.5">
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft hover:shadow-card-hover transition-all"
                  >
                    Belanja Sekarang
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/promo"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-[#E8D9D6]/40 text-[#4A3940] border border-[#E8D9D6] font-medium btn-font transition-colors"
                  >
                    <Flame className="w-4 h-4 text-[#C96F91]" />
                    Lihat Flash Sale
                  </Link>
                </div>

                {/* Trust Strip */}
                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#E8D9D6]/80 max-w-lg">
                  <div className="flex items-center gap-2 text-xs text-[#4A3940]">
                    <ShieldCheck className="w-4 h-4 text-[#C96F91] shrink-0" />
                    <span>100% Kurasi Terpercaya</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#4A3940]">
                    <Zap className="w-4 h-4 text-[#C96F91] shrink-0" />
                    <span>Bayar Instan QRIS</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#4A3940]">
                    <HeartHandshake className="w-4 h-4 text-[#C96F91] shrink-0" />
                    <span>Penjual Terverifikasi</span>
                  </div>
                </div>
              </div>

              {/* Right Hero Collage */}
              <div className="lg:col-span-6">
                <div className="grid grid-cols-2 gap-4 relative">
                  <div className="space-y-4">
                    <Link
                      href="/products?category=parfum"
                      className="block rounded-3xl overflow-hidden bg-white border border-[#E8D9D6] shadow-soft group"
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <ProductImage
                          src="/images/products/parfum-2.webp"
                          alt="Koleksi Parfum Signature A SHOP"
                          className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-3 bg-white flex items-center justify-between">
                        <div>
                          <p className="text-[11px] text-[#C96F91] font-semibold">BEST PICK</p>
                          <p className="text-xs font-semibold text-[#4A3940]">Signature Parfum</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#F7F0E5] text-[#C96F91] text-[11px] font-semibold">
                          -20%
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/products?category=skincare"
                      className="block rounded-3xl overflow-hidden bg-white border border-[#E8D9D6] shadow-soft group"
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <ProductImage
                          src="/images/products/skincare-4.jpg"
                          alt="Koleksi Skincare A SHOP"
                          className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-3 bg-white flex items-center justify-between">
                        <div>
                          <p className="text-[11px] text-[#C96F91] font-semibold">GLOW CARE</p>
                          <p className="text-xs font-semibold text-[#4A3940]">Serum & Skincare</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#F7F0E5] text-[#C96F91] text-[11px] font-semibold">
                          Mulai 149rb
                        </span>
                      </div>
                    </Link>
                  </div>

                  <div className="space-y-4 pt-6">
                    <Link
                      href="/products?category=fashion"
                      className="block rounded-3xl overflow-hidden bg-white border border-[#E8D9D6] shadow-soft group"
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <ProductImage
                          src="/images/products/fashion-4.webp"
                          alt="Koleksi Fashion A SHOP"
                          className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-3 bg-white flex items-center justify-between">
                        <div>
                          <p className="text-[11px] text-[#C96F91] font-semibold">NEW SEASON</p>
                          <p className="text-xs font-semibold text-[#4A3940]">Fashion Kurasi</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#C96F91] text-white text-[11px] font-semibold">
                          Hot
                        </span>
                      </div>
                    </Link>

                    {/* Promo Banner Card */}
                    <div className="rounded-3xl bg-gradient-to-br from-[#C96F91] to-[#E9A0B5] p-5 text-white shadow-soft">
                      <p className="text-xs uppercase tracking-widest opacity-90 mb-1">
                        Promo Spesial
                      </p>
                      <h3 className="font-heading font-semibold text-lg leading-snug mb-2">
                        Diskon Ekstra 10% Checkout Pertama
                      </h3>
                      <p className="text-xs opacity-90 mb-3">
                        Salin kode <span className="font-bold underline">ASHOP10</span> saat checkout QRIS.
                      </p>
                      <button
                        type="button"
                        onClick={() => copyVoucher('ASHOP10')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#C96F91] text-xs font-semibold hover:bg-[#F7F0E5] transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Salin Kode
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CATEGORY SECTION (8 KATEGORI) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C96F91]">
                Kategori Pilihan
              </p>
              <h2 className="font-heading font-semibold text-2xl sm:text-3xl text-[#4A3940]">
                Jelajahi 8 Kategori Utama
              </h2>
            </div>
            <Link
              href="/products"
              className="text-sm font-medium text-[#C96F91] hover:underline inline-flex items-center gap-1"
            >
              Lihat Semua <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-36 rounded-2xl bg-white/70 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
              {(data?.categories || []).map((cat) => (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.slug}`}
                  className="group bg-white rounded-2xl p-3 border border-[#E8D9D6] shadow-soft hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300 flex flex-col items-center text-center"
                >
                  <div className="w-full aspect-square rounded-xl overflow-hidden bg-[#F7F0E5] mb-2.5 relative">
                    <ProductImage
                      src={cat.image_url}
                      alt={cat.name}
                      className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 text-[#C96F91] flex items-center justify-center shadow-sm">
                      <CategoryIcon iconName={cat.icon} className="w-3.5 h-3.5" />
                    </div>
                  </div>
                  <h3 className="font-heading font-semibold text-xs text-[#4A3940] line-clamp-2 group-hover:text-[#C96F91] transition-colors">
                    {cat.name}
                  </h3>
                  <span className="text-[11px] text-[#7F6B72] mt-0.5">
                    {cat.products_count ?? 6} produk
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* VOUCHERS STRIP */}
        {data?.vouchers && data.vouchers.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-5 sm:p-6 shadow-soft">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Tag className="w-5 h-5 text-[#C96F91]" />
                  <h3 className="font-heading font-semibold text-base sm:text-lg text-[#4A3940]">
                    Voucher Belanja Tersedia
                  </h3>
                </div>
                <Link href="/promo" className="text-xs font-medium text-[#C96F91] hover:underline">
                  Semua Promo →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {data.vouchers.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl bg-[#F7F0E5] border border-dashed border-[#C96F91]/60 p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E9A0B5]/30 text-[#C96F91] text-xs font-bold tracking-wider mb-1">
                        {v.code}
                      </span>
                      <p className="text-sm font-semibold text-[#4A3940] truncate">{v.name}</p>
                      <p className="text-xs text-[#7F6B72] truncate">
                        Min. belanja {formatRupiah(v.min_purchase)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyVoucher(v.code)}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-[#C96F91] text-[#C96F91] hover:text-white border border-[#E8D9D6] text-xs font-medium transition-colors shrink-0"
                    >
                      Salin
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* FLASH SALE SECTION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="rounded-3xl bg-gradient-to-r from-[#E9A0B5]/25 via-white to-[#F7F0E5] border border-[#E9A0B5]/50 p-5 sm:p-8 shadow-soft">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#C96F91] text-white text-xs font-semibold uppercase tracking-wider">
                  <Zap className="w-4 h-4 fill-current" />
                  Flash Sale
                </div>
                <h2 className="font-heading font-semibold text-xl sm:text-2xl text-[#4A3940]">
                  Penawaran Terbatas Hari Ini
                </h2>
                {data?.flash_sale_ends_at && (
                  <CountdownTimer targetIso={data.flash_sale_ends_at} />
                )}
              </div>
              <Link
                href="/products?flash_sale=1"
                className="text-sm font-medium text-[#C96F91] hover:underline inline-flex items-center gap-1"
              >
                Semua Flash Sale <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-80 rounded-2xl bg-white animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
                {(data?.flash_sale || []).slice(0, 8).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* BEST SELLER SECTION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-end justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#E9A0B5]/25 text-[#C96F91] flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#C96F91]">
                  Paling Laris
                </p>
                <h2 className="font-heading font-semibold text-2xl text-[#4A3940]">
                  Best Seller Pilihan Pelanggan
                </h2>
              </div>
            </div>
            <Link
              href="/products?sort=best_selling"
              className="text-sm font-medium text-[#C96F91] hover:underline inline-flex items-center gap-1"
            >
              Lihat Semua <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {(data?.best_sellers || []).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* NEW ARRIVALS SECTION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-end justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#E9A0B5]/25 text-[#C96F91] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#C96F91]">
                  Koleksi Baru
                </p>
                <h2 className="font-heading font-semibold text-2xl text-[#4A3940]">
                  New Arrivals Minggu Ini
                </h2>
              </div>
            </div>
            <Link
              href="/products?sort=newest"
              className="text-sm font-medium text-[#C96F91] hover:underline inline-flex items-center gap-1"
            >
              Lihat Semua <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {(data?.new_arrivals || []).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* RECOMMENDED PRODUCTS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex items-end justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#E9A0B5]/25 text-[#C96F91] flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#C96F91]">
                  Kurasi Untukmu
                </p>
                <h2 className="font-heading font-semibold text-2xl text-[#4A3940]">
                  Recommended Products
                </h2>
              </div>
            </div>
            <Link
              href="/products"
              className="text-sm font-medium text-[#C96F91] hover:underline inline-flex items-center gap-1"
            >
              Jelajahi Katalog <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {(data?.recommended || []).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
