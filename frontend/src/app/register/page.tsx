'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Mail, MapPin, Phone, Sparkles, Store, User as UserIcon } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { User } from '@/types';

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showToast } = useToast();

  const [role, setRole] = useState<'customer' | 'seller'>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeCity, setStoreCity] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: Record<string, string> = {
        name,
        email,
        phone,
        password,
        password_confirmation: passwordConfirmation,
        role,
      };
      if (role === 'seller') {
        payload.store_name = storeName;
        payload.store_city = storeCity || 'Jakarta Selatan';
      }

      const res = await apiFetch<{ token: string; user: User; message: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setSession(res.token, res.user);
      showToast('Registrasi berhasil! Selamat datang di A SHOP.', 'success');
      router.push(role === 'seller' ? '/seller' : '/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Registrasi gagal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-[#E8D9D6] p-7 sm:p-9 shadow-soft space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F0E5] text-[#C96F91] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Bergabung dengan A SHOP
            </div>
            <h1 className="font-heading font-semibold text-2xl text-[#4A3940]">
              Buat Akun Baru
            </h1>
            <p className="text-xs text-[#7F6B72]">
              Pilih peran sebagai Pembeli (Customer) atau Penjual (Seller).
            </p>
          </div>

          {/* Role selector */}
          <div className="grid grid-cols-2 gap-3 p-1.5 rounded-2xl bg-[#F7F0E5] border border-[#E8D9D6]">
            <button
              type="button"
              onClick={() => setRole('customer')}
              className={`py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                role === 'customer'
                  ? 'bg-white text-[#C96F91] shadow-sm'
                  : 'text-[#7F6B72] hover:text-[#4A3940]'
              }`}
            >
              <UserIcon className="w-4 h-4" />
              Customer (Pembeli)
            </button>
            <button
              type="button"
              onClick={() => setRole('seller')}
              className={`py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                role === 'seller'
                  ? 'bg-white text-[#C96F91] shadow-sm'
                  : 'text-[#7F6B72] hover:text-[#4A3940]'
              }`}
            >
              <Store className="w-4 h-4" />
              Seller (Buka Toko)
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">Nama Lengkap</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap"
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">No. Telepon</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A3940] mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91] focus:bg-white"
                />
              </div>
            </div>

            {role === 'seller' && (
              <div className="p-4 rounded-2xl bg-[#F7F0E5] border border-[#E9A0B5]/50 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#4A3940] mb-1">Nama Toko *</label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-[#C96F91] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required={role === 'seller'}
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="Contoh: Rose Beauty Official"
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3940] mb-1">Kota Toko</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#C96F91] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={storeCity}
                      onChange={(e) => setStoreCity(e.target.value)}
                      placeholder="Jakarta Selatan"
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A3940] mb-1">
                  Konfirmasi Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    placeholder="Ulangi password"
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft transition-colors disabled:opacity-50"
            >
              {submitting ? 'Mendaftarkan Akun...' : 'Daftar Sekarang'}
            </button>
          </form>

          <p className="text-center text-xs text-[#7F6B72]">
            Sudah punya akun?{' '}
            <Link href="/login" className="text-[#C96F91] font-semibold hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
