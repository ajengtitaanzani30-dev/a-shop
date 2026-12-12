'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Filter, Search, SlidersHorizontal, Star, X, Zap } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductCard from '@/components/ui/ProductCard';
import { apiFetch } from '@/lib/api';
import type { Category, PaginatedResponse, Product } from '@/types';

function CatalogContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [categories, setCategories] = useState<Category[]>([]);
  const [productsData, setProductsData] = useState<PaginatedResponse<Product> | null>(null);
  const [loading, setLoading] = useState(true);

  const urlQ = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const urlMinPrice = searchParams.get('min_price') || '';
  const urlMaxPrice = searchParams.get('max_price') || '';
  const minRating = searchParams.get('min_rating') || '';
  const sort = searchParams.get('sort') || 'recommended';
  const flashSale = searchParams.get('flash_sale') === '1';
  const page = Number(searchParams.get('page') || 1);

  const [qDraft, setQDraft] = useState<string | null>(null);
  const [minPriceDraft, setMinPriceDraft] = useState<string | null>(null);
  const [maxPriceDraft, setMaxPriceDraft] = useState<string | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const q = qDraft ?? urlQ;
  const minPrice = minPriceDraft ?? urlMinPrice;
  const maxPrice = maxPriceDraft ?? urlMaxPrice;

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/categories')
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (urlQ.trim()) params.set('q', urlQ.trim());
      if (category) params.set('category', category);
      if (urlMinPrice) params.set('min_price', urlMinPrice);
      if (urlMaxPrice) params.set('max_price', urlMaxPrice);
      if (minRating) params.set('min_rating', minRating);
      if (sort) params.set('sort', sort);
      if (flashSale) params.set('flash_sale', '1');
      params.set('page', String(page));
      params.set('per_page', '12');

      const res = await apiFetch<PaginatedResponse<Product>>(`/products?${params.toString()}`);
      setProductsData(res);
    } catch {
      setProductsData(null);
    } finally {
      setLoading(false);
    }
  }, [urlQ, category, urlMinPrice, urlMaxPrice, minRating, sort, flashSale, page]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchProducts());
  }, [fetchProducts]);

  const applyUrlFilters = (overrides: Record<string, string | number | boolean | null> = {}) => {
    const next: Record<string, string | number | boolean | null> = {
      q,
      category,
      min_price: minPrice,
      max_price: maxPrice,
      min_rating: minRating,
      sort,
      flash_sale: flashSale ? '1' : '',
      page: 1,
      ...overrides,
    };

    const params = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v !== null && v !== undefined && String(v) !== '' && v !== false) {
        params.set(k, String(v));
      }
    });
    router.push(`/products?${params.toString()}`);
  };

  const resetAll = () => {
    setQDraft(null);
    setMinPriceDraft(null);
    setMaxPriceDraft(null);
    router.push('/products');
  };

  const FilterPanel = (
    <div className="bg-white rounded-3xl border border-[#E8D9D6] p-5 shadow-soft space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-heading font-semibold text-[#4A3940]">
          <SlidersHorizontal className="w-4 h-4 text-[#C96F91]" />
          Filter Produk
        </div>
        <button
          type="button"
          onClick={resetAll}
          className="text-xs font-medium text-[#C96F91] hover:underline"
        >
          Reset
        </button>
      </div>

      {/* Category Filter */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#7F6B72] mb-2.5">
          Kategori
        </label>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => applyUrlFilters({ category: '' })}
            className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-colors ${
              category === ''
                ? 'bg-[#C96F91] text-white font-medium'
                : 'hover:bg-[#F7F0E5] text-[#4A3940]'
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => applyUrlFilters({ category: cat.slug })}
              className={`w-full text-left px-3 py-2 rounded-xl text-sm flex items-center justify-between transition-colors ${
                category === cat.slug
                  ? 'bg-[#C96F91] text-white font-medium'
                  : 'hover:bg-[#F7F0E5] text-[#4A3940]'
              }`}
            >
              <span className="truncate">{cat.name}</span>
              <span className="text-xs opacity-75">{cat.products_count ?? ''}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Price Filter */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#7F6B72] mb-2.5">
          Rentang Harga (Rp)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            value={minPrice}
            onChange={(e) => setMinPriceDraft(e.target.value)}
            placeholder="Min"
            className="w-full px-3 py-2 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-xs focus:outline-none focus:border-[#C96F91]"
          />
          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPriceDraft(e.target.value)}
            placeholder="Maks"
            className="w-full px-3 py-2 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-xs focus:outline-none focus:border-[#C96F91]"
          />
        </div>
        <button
          type="button"
          onClick={() => applyUrlFilters({ min_price: minPrice, max_price: maxPrice })}
          className="mt-2.5 w-full py-2 rounded-xl bg-[#F7F0E5] hover:bg-[#E9A0B5] hover:text-white text-[#4A3940] text-xs font-semibold transition-colors"
        >
          Terapkan Harga
        </button>
      </div>

      {/* Rating Filter */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#7F6B72] mb-2.5">
          Minimal Rating
        </label>
        <div className="space-y-1.5">
          {[
            { label: 'Semua Rating', value: '' },
            { label: '4.5 ★ ke atas', value: '4.5' },
            { label: '4.0 ★ ke atas', value: '4.0' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => applyUrlFilters({ min_rating: opt.value })}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center gap-2 transition-colors ${
                minRating === opt.value
                  ? 'bg-[#C96F91] text-white font-medium'
                  : 'hover:bg-[#F7F0E5] text-[#4A3940]'
              }`}
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Flash Sale Toggle */}
      <div className="pt-2 border-t border-[#F7F0E5]">
        <button
          type="button"
          onClick={() => applyUrlFilters({ flash_sale: !flashSale ? '1' : '' })}
          className={`w-full py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
            flashSale
              ? 'bg-[#4A3940] text-white border-[#4A3940]'
              : 'bg-[#F7F0E5] text-[#4A3940] border-[#E8D9D6] hover:border-[#C96F91]'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-[#E9A0B5] fill-[#E9A0B5]" />
          Hanya Produk Flash Sale
        </button>
      </div>
    </div>
  );

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header & Search/Sort */}
      <div className="bg-white rounded-3xl border border-[#E8D9D6] p-5 sm:p-6 shadow-soft mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-[#4A3940]">
              Katalog Produk A SHOP
            </h1>
            <p className="text-sm text-[#7F6B72] mt-1">
              {productsData ? `Menampilkan ${productsData.total} produk terkurasi` : 'Memuat katalog...'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyUrlFilters({ q });
              }}
              className="relative flex-1 sm:w-64"
            >
              <input
                type="text"
                value={q}
                onChange={(e) => setQDraft(e.target.value)}
                placeholder="Cari nama produk / toko..."
                className="w-full h-10 pl-4 pr-10 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
              />
              <button
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#C96F91]"
                aria-label="Cari"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            <select
              value={sort}
              onChange={(e) => applyUrlFilters({ sort: e.target.value })}
              className="h-10 px-4 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-sm text-[#4A3940] focus:outline-none focus:border-[#C96F91]"
            >
              <option value="recommended">Urutkan: Rekomendasi</option>
              <option value="best_selling">Paling Laris</option>
              <option value="newest">Produk Terbaru</option>
              <option value="price_asc">Harga Termurah</option>
              <option value="price_desc">Harga Tertinggi</option>
              <option value="rating">Rating Tertinggi</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFilterOpen((v) => !v)}
              className="lg:hidden h-10 px-4 rounded-full bg-[#C96F91] text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Filter className="w-4 h-4" />
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="lg:hidden mb-6 relative">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(false)}
            className="absolute top-4 right-4 z-10 p-1.5 rounded-full bg-[#F7F0E5]"
          >
            <X className="w-4 h-4" />
          </button>
          {FilterPanel}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="hidden lg:block lg:col-span-3">{FilterPanel}</aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-80 rounded-2xl bg-white/80 animate-pulse" />
              ))}
            </div>
          ) : productsData && productsData.data.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
                {productsData.data.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {productsData.last_page > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  {Array.from({ length: productsData.last_page }).map((_, idx) => {
                    const p = idx + 1;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => applyUrlFilters({ page: p })}
                        className={`w-10 h-10 rounded-full text-sm font-semibold transition-colors ${
                          p === productsData.current_page
                            ? 'bg-[#C96F91] text-white shadow-sm'
                            : 'bg-white text-[#4A3940] border border-[#E8D9D6] hover:bg-[#F7F0E5]'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-12 text-center shadow-soft">
              <p className="font-heading font-semibold text-lg text-[#4A3940] mb-2">
                Produk tidak ditemukan
              </p>
              <p className="text-sm text-[#7F6B72] mb-5">
                Coba ubah kata kunci pencarian atau reset filter kategori & harga Anda.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="px-6 py-2.5 rounded-full bg-[#C96F91] text-white text-sm font-medium btn-font"
              >
                Lihat Semua Produk
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ProductsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />
      <Suspense fallback={<div className="flex-1 max-w-7xl mx-auto p-8 text-sm">Memuat katalog...</div>}>
        <CatalogContent />
      </Suspense>
      <Footer />
    </div>
  );
}
