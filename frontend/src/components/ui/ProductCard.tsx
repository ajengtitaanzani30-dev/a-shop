'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Heart, MapPin, ShoppingBag, Star, Zap } from 'lucide-react';
import type { Product } from '@/types';
import { formatRupiah } from '@/lib/format';
import ProductImage from './ProductImage';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiFetch } from '@/lib/api';

interface ProductCardProps {
  product: Product;
  initialWishlisted?: boolean;
  onWishlistChange?: (productId: number, wishlisted: boolean) => void;
}

export default function ProductCard({
  product,
  initialWishlisted = false,
  onWishlistChange,
}: ProductCardProps) {
  const { isAuthenticated, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [busy, setBusy] = useState(false);

  const store = product.seller_store || product.sellerStore;
  const imgUrl = product.primary_image || product.images?.[0]?.image_url;
  const hasDiscount =
    product.discount_price !== null &&
    product.discount_price !== undefined &&
    product.discount_price > 0 &&
    product.discount_price < product.price;

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      showToast('Silakan login terlebih dahulu untuk menyimpan wishlist.', 'info');
      return;
    }

    setBusy(true);
    try {
      const res = await apiFetch<{ wishlisted: boolean; message: string }>('/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ product_id: product.id }),
      });
      setWishlisted(res.wishlisted);
      onWishlistChange?.(product.id, res.wishlisted);
      await refreshUser();
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui wishlist.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      showToast('Silakan login terlebih dahulu untuk menambahkan ke keranjang.', 'info');
      return;
    }
    if (product.stock < 1) {
      showToast('Stok produk sedang habis.', 'error');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ product_id: product.id, quantity: 1 }),
      });
      await refreshUser();
      showToast(`${product.name} ditambahkan ke keranjang.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambahkan ke keranjang.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group bg-white rounded-2xl border border-[#E8D9D6]/80 overflow-hidden shadow-soft hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300 flex flex-col"
    >
      <div className="relative aspect-[4/4] bg-[#F7F0E5] overflow-hidden">
        <ProductImage
          src={imgUrl}
          alt={product.name}
          className="w-full h-full group-hover:scale-105 transition-transform duration-500"
        />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {hasDiscount && product.discount_percentage > 0 && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#C96F91] text-white shadow-sm">
              -{product.discount_percentage}%
            </span>
          )}
          {product.is_flash_sale && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#4A3940] text-[#F7F0E5] shadow-sm">
              <Zap className="w-3 h-3 text-[#E9A0B5] fill-[#E9A0B5]" />
              Flash Sale
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          disabled={busy}
          aria-label="Simpan ke wishlist"
          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-200 ${
            wishlisted
              ? 'bg-[#C96F91] text-white shadow-md'
              : 'bg-white/85 text-[#4A3940] hover:bg-[#E9A0B5] hover:text-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Quick Add Overlay */}
        <div className="absolute inset-x-3 bottom-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 hidden sm:block">
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={busy || product.stock < 1}
            className="w-full py-2 px-3 rounded-xl bg-white/95 hover:bg-[#C96F91] text-[#4A3940] hover:text-white border border-[#E8D9D6] text-xs font-medium btn-font flex items-center justify-center gap-1.5 shadow-sm transition-colors disabled:opacity-50"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {product.stock > 0 ? 'Tambah ke Keranjang' : 'Stok Habis'}
          </button>
        </div>
      </div>

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          {product.category && (
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#C96F91] mb-1">
              {product.category.name}
            </p>
          )}
          <h3 className="font-heading font-semibold text-sm sm:text-[15px] text-[#4A3940] line-clamp-2 leading-snug group-hover:text-[#C96F91] transition-colors">
            {product.name}
          </h3>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="font-heading font-semibold text-base sm:text-lg text-[#C96F91]">
              {formatRupiah(product.effective_price)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-[#7F6B72] line-through">
                {formatRupiah(product.price)}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-[#7F6B72] pt-1 border-t border-[#F7F0E5]">
            <div className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="font-medium text-[#4A3940]">
                {Number(product.rating_avg || 0).toFixed(1)}
              </span>
              <span>•</span>
              <span>{product.sold_count} terjual</span>
            </div>
          </div>

          {store && (
            <div className="flex items-center gap-1 text-[11px] text-[#7F6B72] truncate">
              <MapPin className="w-3 h-3 text-[#E9A0B5] shrink-0" />
              <span className="truncate font-medium text-[#4A3940]/80">{store.name}</span>
              <span>•</span>
              <span className="truncate">{store.city}</span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
