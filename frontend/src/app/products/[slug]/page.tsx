'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Zap,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductImage from '@/components/ui/ProductImage';
import ProductCard from '@/components/ui/ProductCard';
import { apiFetch } from '@/lib/api';
import { formatRupiah, formatShortDate } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Product, ProductVariant } from '@/types';

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { isAuthenticated, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!params.slug) return;
    let active = true;
    apiFetch<{ product: Product; related: Product[] }>(`/products/${params.slug}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related || []);
        const firstImg =
          res.product.primary_image || res.product.images?.[0]?.image_url || null;
        setActiveImage(firstImg);
        if (res.product.variants && res.product.variants.length > 0) {
          setSelectedVariant(res.product.variants[0]);
        }
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.slug]);

  const activeStock = useMemo(() => {
    if (!product) return 0;
    return selectedVariant ? selectedVariant.stock : product.stock;
  }, [product, selectedVariant]);

  const effectivePrice = useMemo(() => {
    if (!product) return 0;
    if (selectedVariant?.price_override) return Number(selectedVariant.price_override);
    return product.effective_price;
  }, [product, selectedVariant]);

  const handleAddToCart = async () => {
    if (!product) return;
    if (!isAuthenticated) {
      showToast('Silakan login terlebih dahulu untuk menambahkan ke keranjang.', 'info');
      router.push('/login');
      return;
    }
    if (activeStock < 1) {
      showToast('Stok produk habis.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/cart/items', {
        method: 'POST',
        body: JSON.stringify({
          product_id: product.id,
          product_variant_id: selectedVariant?.id ?? null,
          quantity,
        }),
      });
      await refreshUser();
      showToast('Produk berhasil ditambahkan ke keranjang!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah ke keranjang.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (!isAuthenticated) {
      showToast('Silakan login terlebih dahulu untuk melakukan pembelian.', 'info');
      router.push('/login');
      return;
    }
    if (activeStock < 1) {
      showToast('Stok produk habis.', 'error');
      return;
    }
    const qs = new URLSearchParams({
      buy_now: '1',
      slug: product.slug,
      product_id: String(product.id),
      quantity: String(quantity),
      ...(selectedVariant ? { variant_id: String(selectedVariant.id) } : {}),
    });
    router.push(`/checkout?${qs.toString()}`);
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    if (!isAuthenticated) {
      showToast('Login terlebih dahulu untuk menyimpan wishlist.', 'info');
      return;
    }
    try {
      const res = await apiFetch<{ wishlisted: boolean; message: string }>('/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ product_id: product.id }),
      });
      setWishlisted(res.wishlisted);
      await refreshUser();
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah wishlist.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
        <Navbar />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-12">
          <div className="h-96 rounded-3xl bg-white animate-pulse" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
        <Navbar />
        <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center">
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-10 shadow-soft">
            <h1 className="font-heading font-semibold text-2xl text-[#4A3940] mb-2">
              Produk Tidak Ditemukan
            </h1>
            <p className="text-sm text-[#7F6B72] mb-6">
              Produk yang Anda cari mungkin telah dihapus atau tidak aktif.
            </p>
            <Link
              href="/products"
              className="px-6 py-3 rounded-full bg-[#C96F91] text-white text-sm font-medium"
            >
              Kembali ke Katalog
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const store = product.seller_store || product.sellerStore;
  const gallery = product.images && product.images.length > 0 ? product.images : [];
  const hasDiscount =
    !selectedVariant?.price_override &&
    product.discount_price !== null &&
    product.discount_price !== undefined &&
    product.discount_price < product.price;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#7F6B72] flex items-center gap-2">
          <Link href="/" className="hover:text-[#C96F91]">
            Beranda
          </Link>
          <span>/</span>
          {product.category && (
            <>
              <Link href={`/products?category=${product.category.slug}`} className="hover:text-[#C96F91]">
                {product.category.name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-[#4A3940] font-medium truncate">{product.name}</span>
        </nav>

        {/* Product Main Section */}
        <div className="bg-white rounded-3xl border border-[#E8D9D6] p-5 sm:p-8 shadow-soft">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Gallery */}
            <div className="lg:col-span-5 space-y-3">
              <div className="aspect-square rounded-2xl overflow-hidden bg-[#F7F0E5] border border-[#E8D9D6] relative">
                <ProductImage
                  src={activeImage}
                  alt={product.name}
                  className="w-full h-full"
                />
                {product.is_flash_sale && (
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#4A3940] text-white text-xs font-semibold">
                    <Zap className="w-3.5 h-3.5 text-[#E9A0B5] fill-[#E9A0B5]" />
                    Flash Sale
                  </span>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {gallery.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveImage(img.image_url)}
                      className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                        activeImage === img.image_url
                          ? 'border-[#C96F91] shadow-sm'
                          : 'border-[#E8D9D6] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <ProductImage src={img.image_url} alt={product.name} className="w-full h-full" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Details */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {product.category && (
                    <span className="px-3 py-1 rounded-full bg-[#F7F0E5] text-[#C96F91] text-xs font-semibold">
                      {product.category.name}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleWishlist}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      wishlisted
                        ? 'bg-[#C96F91] text-white border-[#C96F91]'
                        : 'bg-white text-[#4A3940] border-[#E8D9D6] hover:border-[#C96F91]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-current' : ''}`} />
                    {wishlisted ? 'Tersimpan di Wishlist' : 'Simpan Wishlist'}
                  </button>
                </div>

                <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-[#4A3940] leading-snug">
                  {product.name}
                </h1>

                {/* Rating & Sold */}
                <div className="flex flex-wrap items-center gap-4 text-sm text-[#7F6B72]">
                  <div className="flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    <span className="font-semibold text-[#4A3940]">
                      {Number(product.rating_avg || 0).toFixed(1)}
                    </span>
                    <span>({product.review_count} ulasan)</span>
                  </div>
                  <span>•</span>
                  <span>
                    <strong className="text-[#4A3940]">{product.sold_count}</strong> terjual
                  </span>
                  <span>•</span>
                  <span>
                    Stok: <strong className="text-[#4A3940]">{activeStock}</strong>
                  </span>
                </div>

                {/* Price */}
                <div className="p-4 rounded-2xl bg-[#F7F0E5] border border-[#E8D9D6] flex flex-wrap items-baseline gap-3">
                  <span className="font-heading font-bold text-2xl sm:text-3xl text-[#C96F91]">
                    {formatRupiah(effectivePrice)}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="text-base text-[#7F6B72] line-through">
                        {formatRupiah(product.price)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C96F91] text-white text-xs font-semibold">
                        Hemat {product.discount_percentage}%
                      </span>
                    </>
                  )}
                </div>

                {/* Variants */}
                {product.variants && product.variants.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#7F6B72]">
                      Pilih Variasi (Ukuran & Warna)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((v) => {
                        const isSelected = selectedVariant?.id === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            disabled={v.stock < 1}
                            onClick={() => {
                              setSelectedVariant(v);
                              setQuantity(1);
                              if (v.image_url) setActiveImage(v.image_url);
                            }}
                            className={`px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all disabled:opacity-40 ${
                              isSelected
                                ? 'border-[#C96F91] bg-[#E9A0B5]/20 text-[#4A3940] shadow-sm'
                                : 'border-[#E8D9D6] bg-white text-[#4A3940] hover:border-[#C96F91]'
                            }`}
                          >
                            {v.color_hex && (
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: v.color_hex }}
                              />
                            )}
                            <span>
                              {[v.size, v.color].filter(Boolean).join(' • ') || 'Standar'}
                            </span>
                            <span className="text-[11px] text-[#7F6B72]">({v.stock})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quantity */}
                <div className="flex items-center gap-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#7F6B72]">
                    Kuantitas
                  </span>
                  <div className="inline-flex items-center rounded-full border border-[#E8D9D6] bg-[#F7F0E5]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 flex items-center justify-center text-[#4A3940] hover:text-[#C96F91]"
                      aria-label="Kurangi"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                      className="w-9 h-9 flex items-center justify-center text-[#4A3940] hover:text-[#C96F91]"
                      aria-label="Tambah"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-[#F7F0E5]">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={submitting || activeStock < 1}
                  className="flex-1 py-3.5 px-6 rounded-full border-2 border-[#C96F91] text-[#C96F91] hover:bg-[#E9A0B5]/15 font-medium btn-font flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Tambah ke Keranjang
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={submitting || activeStock < 1}
                  className="flex-1 py-3.5 px-6 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" />
                  {activeStock > 0 ? 'Beli Sekarang (QRIS)' : 'Stok Habis'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Store Info + Description */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Seller Store Card */}
          {store && (
            <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft space-y-4 h-fit">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#F7F0E5] border border-[#E8D9D6] shrink-0">
                  <ProductImage src={store.logo_url} alt={store.name} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-heading font-semibold text-base text-[#4A3940] truncate">
                      {store.name}
                    </h3>
                    {store.verification_status === 'verified' && (
                      <CheckCircle2 className="w-4 h-4 text-[#C96F91] shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[#7F6B72] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#E9A0B5]" />
                    {store.city}
                  </p>
                </div>
              </div>

              {store.description && (
                <p className="text-xs text-[#7F6B72] leading-relaxed">{store.description}</p>
              )}

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#F7F0E5] text-center">
                <div className="p-2.5 rounded-2xl bg-[#F7F0E5]">
                  <p className="font-heading font-semibold text-sm text-[#4A3940]">
                    {Number(store.rating_avg || 0).toFixed(1)} ★
                  </p>
                  <p className="text-[11px] text-[#7F6B72]">Rating Toko</p>
                </div>
                <div className="p-2.5 rounded-2xl bg-[#F7F0E5]">
                  <p className="font-heading font-semibold text-sm text-[#4A3940]">
                    {store.total_sales}+
                  </p>
                  <p className="text-[11px] text-[#7F6B72]">Produk Terjual</p>
                </div>
              </div>

              <Link
                href={`/stores/${store.slug}`}
                className="w-full py-2.5 rounded-xl border border-[#E8D9D6] hover:border-[#C96F91] text-xs font-semibold text-[#4A3940] hover:text-[#C96F91] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Store className="w-4 h-4" />
                Kunjungi Toko
              </Link>
            </div>
          )}

          {/* Description & Reviews */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft">
              <h2 className="font-heading font-semibold text-lg text-[#4A3940] mb-3">
                Deskripsi Produk
              </h2>
              <p className="text-sm text-[#4A3940]/90 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
              <div className="mt-4 pt-4 border-t border-[#F7F0E5] flex flex-wrap gap-4 text-xs text-[#7F6B72]">
                <span>SKU: <strong className="text-[#4A3940]">{product.sku || '-'}</strong></span>
                <span>Berat: <strong className="text-[#4A3940]">{product.weight_grams}g</strong></span>
                <span className="inline-flex items-center gap-1 text-[#C96F91]">
                  <ShieldCheck className="w-3.5 h-3.5" /> Garansi Pembayaran Aman QRIS
                </span>
              </div>
            </div>

            {/* Buyer Reviews */}
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 shadow-soft">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-semibold text-lg text-[#4A3940]">
                  Ulasan Pembeli ({product.reviews?.length || 0})
                </h2>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#4A3940]">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  {Number(product.rating_avg || 0).toFixed(1)} / 5.0
                </div>
              </div>

              {product.reviews && product.reviews.length > 0 ? (
                <div className="space-y-4">
                  {product.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-2xl bg-[#F7F0E5]/70 border border-[#E8D9D6]/60 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-[#E9A0B5] text-white text-xs font-semibold flex items-center justify-center">
                            {rev.user?.name?.charAt(0).toUpperCase() || 'U'}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-[#4A3940]">
                              {rev.user?.name || 'Pembeli A SHOP'}
                            </p>
                            <p className="text-[11px] text-[#7F6B72]">
                              {formatShortDate(rev.created_at)} • Pembelian Terverifikasi
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < rev.rating
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-stone-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="text-sm text-[#4A3940] leading-relaxed">{rev.comment}</p>
                      )}

                      {rev.images && rev.images.length > 0 && (
                        <div className="flex gap-2 pt-1">
                          {rev.images.map((imgUrl, idx) => (
                            <div
                              key={idx}
                              className="w-16 h-16 rounded-xl overflow-hidden border border-[#E8D9D6]"
                            >
                              <ProductImage src={imgUrl} alt="Foto ulasan" className="w-full h-full" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#7F6B72]">
                  Belum ada ulasan tertulis untuk produk ini. Jadilah pembeli pertama yang mengulas setelah pesanan selesai!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="pt-4">
            <h2 className="font-heading font-semibold text-xl text-[#4A3940] mb-4">
              Produk Serupa yang Mungkin Kamu Suka
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
