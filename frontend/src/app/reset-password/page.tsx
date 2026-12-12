'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KeyRound, Lock, Mail } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          token,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });
      showToast(res.message, 'success');
      router.push('/login');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset password gagal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md w-full bg-white rounded-3xl border border-[#E8D9D6] p-8 shadow-soft space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F7F0E5] text-[#C96F91] flex items-center justify-center">
          <KeyRound className="w-6 h-6" />
        </div>
        <h1 className="font-heading font-semibold text-2xl text-[#4A3940]">Reset Password</h1>
        <p className="text-xs text-[#7F6B72]">
          Masukkan token reset dan kata sandi baru Anda.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#4A3940] mb-1">Email</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4A3940] mb-1">Token Reset</label>
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Tempel token reset di sini"
            className="w-full h-11 px-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4A3940] mb-1">Password Baru</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4A3940] mb-1">Konfirmasi Password Baru</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#7F6B72] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={8}
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft disabled:opacity-50"
        >
          {submitting ? 'Menyimpan...' : 'Perbarui Password'}
        </button>
      </form>

      <p className="text-center text-xs text-[#7F6B72]">
        <Link href="/login" className="text-[#C96F91] font-semibold hover:underline">
          Kembali ke Login
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Suspense fallback={<div className="text-sm">Memuat...</div>}>
          <ResetPasswordForm />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
