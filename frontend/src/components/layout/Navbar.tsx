'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiFetch } from '@/lib/api';
import type { Category } from '@/types';
import { CategoryIcon } from '@/components/ui/CategoryIcon';

export default function Navbar() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [showCatMenu, setShowCatMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ categories: Category[] }>('/categories')
      .then((res) => {
        if (active) setCategories(res.categories || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setMobileMenuOpen(false);
    if (q) {
      router.push(`/products?q=${encodeURIComponent(q)}`);
    } else {
      router.push('/products');
    }
  };

  const handleLogout = async () => {
    setShowProfileMenu(false);
    setMobileMenuOpen(false);
    await logout();
    showToast('Anda telah keluar dari akun A SHOP.', 'info');
    router.push('/');
  };

  const cartCount = user?.counts?.cart ?? 0;
  const wishlistCount = user?.counts?.wishlist ?? 0;
  const unreadNotif = user?.counts?.unread_notifications ?? 0;

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-lg border-b border-[#E8D9D6]">
      {/* Top subtle ribbon */}
      <div className="bg-gradient-to-r from-[#E9A0B5] via-[#C96F91] to-[#E9A0B5] text-white text-xs py-1.5 px-4 text-center font-medium tracking-wide">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          A SHOP Pink Festival — Gunakan kode <strong className="underline">ASHOP10</strong> untuk diskon 10% • Pembayaran QRIS Instan
        </span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-18 py-3 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E9A0B5] to-[#C96F91] flex items-center justify-center text-white font-heading font-bold text-lg shadow-sm group-hover:scale-105 transition-transform">
              A
            </div>
            <div className="leading-tight">
              <span className="font-heading font-semibold text-xl tracking-tight text-[#4A3940] block">
                A SHOP
              </span>
              <span className="text-[10px] tracking-widest uppercase text-[#C96F91] hidden sm:block">
                Everything You Need
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#4A3940]">
            <Link href="/" className="hover:text-[#C96F91] transition-colors">
              Beranda
            </Link>

            <div
              className="relative"
              onMouseEnter={() => setShowCatMenu(true)}
              onMouseLeave={() => setShowCatMenu(false)}
            >
              <button
                type="button"
                onClick={() => setShowCatMenu((v) => !v)}
                className="inline-flex items-center gap-1 hover:text-[#C96F91] transition-colors py-2"
              >
                Kategori
                <ChevronDown className="w-4 h-4" />
              </button>

              {showCatMenu && (
                <div className="absolute left-0 top-full pt-1 w-72 z-50">
                  <div className="bg-white rounded-2xl border border-[#E8D9D6] shadow-card-hover p-2.5 grid grid-cols-1 gap-1">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/products?category=${cat.slug}`}
                        onClick={() => setShowCatMenu(false)}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#F7F0E5] transition-colors"
                      >
                        <div className="w-8 h-8 rounded-xl bg-[#E9A0B5]/20 text-[#C96F91] flex items-center justify-center shrink-0">
                          <CategoryIcon iconName={cat.icon} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#4A3940] truncate">{cat.name}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link href="/products" className="hover:text-[#C96F91] transition-colors">
              Produk
            </Link>
            <Link
              href="/promo"
              className="inline-flex items-center gap-1 text-[#C96F91] hover:text-[#4A3940] transition-colors font-semibold"
            >
              Promo
            </Link>
          </nav>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari parfum, skincare, fashion, elektronik..."
              className="w-full h-10 pl-4 pr-11 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-sm text-[#4A3940] placeholder:text-[#7F6B72] focus:outline-none focus:border-[#C96F91] focus:bg-white transition-all"
            />
            <button
              type="submit"
              aria-label="Cari produk"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white flex items-center justify-center transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Right actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/account?tab=wishlist"
              className="relative p-2.5 rounded-full hover:bg-[#F7F0E5] text-[#4A3940] hover:text-[#C96F91] transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C96F91] text-white text-[10px] font-semibold flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              className="relative p-2.5 rounded-full hover:bg-[#F7F0E5] text-[#4A3940] hover:text-[#C96F91] transition-colors"
              aria-label="Keranjang Belanja"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C96F91] text-white text-[10px] font-semibold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {isAuthenticated && user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowProfileMenu((v) => !v)}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-[#F7F0E5] hover:bg-[#E8D9D6]/70 border border-[#E8D9D6] transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#E9A0B5] to-[#C96F91] text-white text-xs font-semibold flex items-center justify-center">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden sm:block text-xs font-medium text-[#4A3940] max-w-[110px] truncate">
                    {user.name.split(' ')[0]}
                  </span>
                  {unreadNotif > 0 && (
                    <span className="w-2 h-2 rounded-full bg-[#C96F91]" />
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-[#7F6B72]" />
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-[#E8D9D6] shadow-card-hover p-2 z-50">
                    <div className="px-3 py-2 border-b border-[#F7F0E5] mb-1">
                      <p className="text-sm font-semibold text-[#4A3940] truncate">{user.name}</p>
                      <p className="text-xs text-[#7F6B72] truncate">{user.email}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#F7F0E5] text-[#C96F91]">
                        {user.role}
                      </span>
                    </div>

                    <Link
                      href="/account"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#4A3940] hover:bg-[#F7F0E5] transition-colors"
                    >
                      <UserIcon className="w-4 h-4 text-[#C96F91]" />
                      Akun & Pesanan Saya
                    </Link>

                    <Link
                      href="/account?tab=notifications"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-xl text-sm text-[#4A3940] hover:bg-[#F7F0E5] transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bell className="w-4 h-4 text-[#C96F91]" />
                        Notifikasi
                      </span>
                      {unreadNotif > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#C96F91] text-white text-[10px] font-semibold">
                          {unreadNotif}
                        </span>
                      )}
                    </Link>

                    {(user.role === 'seller' || user.role === 'admin') && (
                      <Link
                        href="/seller"
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#4A3940] hover:bg-[#F7F0E5] transition-colors"
                      >
                        <Store className="w-4 h-4 text-[#C96F91]" />
                        Seller Dashboard
                      </Link>
                    )}

                    {user.role === 'admin' && (
                      <Link
                        href="/admin"
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#4A3940] hover:bg-[#F7F0E5] transition-colors"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#C96F91]" />
                        Admin Control Center
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full mt-1 pt-2 border-t border-[#F7F0E5] flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Keluar
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-full text-sm font-medium btn-font text-[#4A3940] border border-[#E8D9D6] hover:border-[#C96F91] hover:text-[#C96F91] transition-colors"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 rounded-full text-sm font-medium btn-font bg-[#C96F91] hover:bg-[#b55b7d] text-white shadow-sm transition-colors"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl hover:bg-[#F7F0E5] text-[#4A3940]"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleSearch} className="md:hidden pb-3 relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari produk impianmu di A SHOP..."
            className="w-full h-10 pl-4 pr-11 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-sm text-[#4A3940] focus:outline-none focus:border-[#C96F91]"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1 w-8 h-8 rounded-full bg-[#C96F91] text-white flex items-center justify-center"
            aria-label="Cari"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-[#E8D9D6] px-4 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-2 text-sm font-medium">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl bg-[#F7F0E5] text-[#4A3940]"
            >
              Beranda
            </Link>
            <Link
              href="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl bg-[#F7F0E5] text-[#4A3940]"
            >
              Semua Produk
            </Link>
            <Link
              href="/promo"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl bg-[#E9A0B5]/25 text-[#C96F91] font-semibold"
            >
              Promo & Flash Sale
            </Link>
            <Link
              href="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl bg-[#F7F0E5] text-[#4A3940]"
            >
              Keranjang ({cartCount})
            </Link>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7F6B72] mb-2">
              Kategori Populer
            </p>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-1.5 rounded-full text-xs bg-[#F7F0E5] border border-[#E8D9D6] text-[#4A3940]"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>

          {!isAuthenticated ? (
            <div className="flex gap-2 pt-2 border-t border-[#F7F0E5]">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-[#E8D9D6] text-center text-sm font-medium"
              >
                Login
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#C96F91] text-white text-center text-sm font-medium"
              >
                Register
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F7F0E5]">
              <Link
                href="/account"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7F0E5] text-xs font-medium"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-[#C96F91]" />
                Akun Saya
              </Link>
              {(user?.role === 'seller' || user?.role === 'admin') && (
                <Link
                  href="/seller"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7F0E5] text-xs font-medium"
                >
                  <Store className="w-3.5 h-3.5 text-[#C96F91]" />
                  Seller
                </Link>
              )}
              {user?.role === 'admin' && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7F0E5] text-xs font-medium"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C96F91]" />
                  Admin
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-2 rounded-xl bg-red-50 text-red-600 text-xs font-medium"
              >
                Logout
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
