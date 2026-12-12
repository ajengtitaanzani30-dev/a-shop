'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2, MapPin, Package, Star } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProductImage from '@/components/ui/ProductImage';
import ProductCard from '@/components/ui/ProductCard';
import { apiFetch } from '@/lib/api';
import type { PaginatedResponse, Product, SellerStore } from '@/types';

export default function StoreDetailPage() {
  const params = useParams<{ slug: string }>();
  const [store, setStore] = useState<SellerStore | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params.slug) return;
    let active = true;
    apiFetch<{ store: SellerStore; products: PaginatedResponse<Product> }>(`/stores/${params.slug}`)
      .then((res) => {
        if (!active) return;
        setStore(res.store);
        setProducts(res.products?.data || []);
      })
      .catch(() => {
        if (active) setStore(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.slug]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {loading ? (
          <div className="h-56 rounded-3xl bg-white animate-pulse" />
        ) : !store ? (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-12 text-center shadow-soft">
            <h1 className="font-heading font-semibold text-2xl text-[#4A3940] mb-2">
              Toko Tidak Ditemukan
            </h1>
            <Link href="/products" className="text-sm font-medium text-[#C96F91] underline">
              Kembali ke Katalog
            </Link>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 sm:p-8 shadow-soft flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="w-20 h-20 rounded-3xl overflow-hidden bg-[#F7F0E5] border border-[#E8D9D6] shrink-0">
                  <ProductImage src={store.logo_url} alt={store.name} className="w-full h-full" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h1 className="font-heading font-semibold text-2xl text-[#4A3940]">
                      {store.name}
                    </h1>
                    {store.verification_status === 'verified' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E9A0B5]/25 text-[#C96F91] text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Official Verified
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#7F6B72] max-w-xl">{store.description}</p>
                  <p className="text-xs text-[#7F6B72] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C96F91]" />
                    {store.city}
                    {store.province ? `, ${store.province}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="px-4 py-3 rounded-2xl bg-[#F7F0E5] text-center">
                  <div className="flex items-center justify-center gap-1 font-heading font-semibold text-base text-[#4A3940]">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    {Number(store.rating_avg || 0).toFixed(1)}
                  </div>
                  <p className="text-[11px] text-[#7F6B72]">Rating</p>
                </div>
                <div className="px-4 py-3 rounded-2xl bg-[#F7F0E5] text-center">
                  <div className="flex items-center justify-center gap-1 font-heading font-semibold text-base text-[#4A3940]">
                    <Package className="w-4 h-4 text-[#C96F91]" />
                    {store.products_count ?? products.length}
                  </div>
                  <p className="text-[11px] text-[#7F6B72]">Produk</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
