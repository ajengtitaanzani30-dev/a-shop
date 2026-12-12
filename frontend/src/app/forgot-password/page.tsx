'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, KeyRound, Mail } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

export default function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; dev_reset_token?: string; notice?: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        }
      );
      showToast(res.message, 'success');
      if (res.dev_reset_token) {
        setDevToken(res.dev_reset_token);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat token reset.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E8D9D6] p-8 shadow-soft space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F7F0E5] text-[#C96F91] flex items-center justify-center">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-heading font-semibold text-2xl text-[#4A3940]">Lupa Password</h1>
            <p className="text-xs text-[#7F6B72]">
              Masukkan email terdaftar Anda untuk membuat token pemulihan kata sandi.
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
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F7F0E5] border border-[#E8D9D6] text-sm focus:outline-none focus:border-[#C96F91]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-[#C96F91] hover:bg-[#b55b7d] text-white font-medium btn-font shadow-soft disabled:opacity-50"
            >
              {submitting ? 'Memproses...' : 'Kirim Token Reset'}
            </button>
          </form>

          {devToken && (
            <div className="p-4 rounded-2xl bg-[#F7F0E5] border border-[#E9A0B5] space-y-2">
              <p className="text-xs font-semibold text-[#C96F91]">
                Token Reset (Mode Pengembangan Lokal):
              </p>
              <code className="block p-2 rounded-lg bg-white text-[11px] break-all border border-[#E8D9D6]">
                {devToken}
              </code>
              <Link
                href={`/reset-password?email=${encodeURIComponent(email)}&token=${encodeURIComponent(devToken)}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C96F91] hover:underline"
              >
                Lanjut ke Halaman Reset Password <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          <p className="text-center text-xs text-[#7F6B72]">
            Sudah punya token?{' '}
            <Link href="/reset-password" className="text-[#C96F91] font-semibold hover:underline">
              Reset Password
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
