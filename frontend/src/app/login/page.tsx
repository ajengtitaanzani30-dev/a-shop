'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { User } from '@/types';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User; message: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(res.token, res.user);
      showToast(`Selamat datang kembali, ${res.user.name}!`, 'success');

      if (res.user.role === 'admin') {
        router.push('/admin');
      } else if (res.user.role === 'seller') {
        router.push('/seller');
      } else {
        router.push('/');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login gagal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Password123!');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E8D9D6] p-7 sm:p-9 shadow-soft space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F0E5] text-[#C96F91] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              A SHOP Account
            </div>
            <h1 className="font-heading font-semibold text-2xl text-[#4A3940]">
              Masuk ke Akun Anda
            </h1>
            <p className="text-xs text-[#7F6B72]">
              Belanja mudah, kelola toko, atau pantau marketplace dalam satu tempat.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#4A3940] mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7F6B72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#4A3940]">Password</label>
                <Link href="/forgot-password" className="text-xs text-[#C96F91] hover:underline">
                  Lupa Password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#7F6B72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7F6B72]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft transition-colors disabled:opacity-50"
            >
              {submitting ? 'Memproses...' : 'Masuk Sekarang'}
            </button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="pt-4 border-t border-[#F7F0E5] space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7F6B72] text-center">
              Akun Demo Pengujian (Password: Password123!)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('customer@ashop.id')}
                className="py-2 px-2 rounded-xl bg-[#F7F0E5] hover:bg-[#E9A0B5]/25 text-xs font-medium text-[#4A3940] transition-colors"
              >
                Customer
              </button>
              <button
                type="button"
                onClick={() => fillDemo('seller.glow@ashop.id')}
                className="py-2 px-2 rounded-xl bg-[#F7F0E5] hover:bg-[#E9A0B5]/25 text-xs font-medium text-[#4A3940] transition-colors"
              >
                Seller
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@ashop.id')}
                className="py-2 px-2 rounded-xl bg-[#F7F0E5] hover:bg-[#E9A0B5]/25 text-xs font-medium text-[#4A3940] transition-colors"
              >
                Admin
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-[#7F6B72]">
            Belum punya akun?{' '}
            <Link href="/register" className="text-[#C96F91] font-semibold hover:underline">
              Daftar Sekarang
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
