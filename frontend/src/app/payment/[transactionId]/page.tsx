'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FlaskConical,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import CountdownTimer from '@/components/ui/CountdownTimer';
import { apiFetch } from '@/lib/api';
import { formatDateTime, formatRupiah, PAYMENT_STATUS_LABELS } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Order, Payment } from '@/types';

export default function PaymentQrisPage() {
  const params = useParams<{ transactionId: string }>();
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [payment, setPayment] = useState<Payment | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const fetchStatus = useCallback(async () => {
    if (!params.transactionId || !isAuthenticated) return;
    try {
      const res = await apiFetch<{ payment: Payment; orders: Order[] }>(
        `/payments/${params.transactionId}`
      );
      setPayment(res.payment);
      setOrders(res.orders || []);

      if (res.payment.qris_image_url) {
        setQrDataUrl(res.payment.qris_image_url);
      } else if (res.payment.qris_payload) {
        const url = await QRCode.toDataURL(res.payment.qris_payload, {
          width: 280,
          margin: 2,
          color: { dark: '#4A3940', light: '#FFFFFF' },
        });
        setQrDataUrl(url);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat status pembayaran.', 'error');
    } finally {
      setLoading(false);
    }
  }, [params.transactionId, isAuthenticated, showToast]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!authLoading && isAuthenticated) {
      void Promise.resolve().then(() => fetchStatus());
    }
  }, [authLoading, isAuthenticated, fetchStatus, router]);

  // Poll webhook settlement automatically while PENDING
  useEffect(() => {
    if (!payment || payment.status !== 'PENDING') return;
    const interval = setInterval(() => {
      fetchStatus();
    }, 4000);
    return () => clearInterval(interval);
  }, [payment, fetchStatus]);

  const handleSandboxSimulate = async (status: 'PAID' | 'FAILED' | 'EXPIRED') => {
    if (!payment) return;
    setSimulating(true);
    try {
      const res = await apiFetch<{ payment: Payment; message: string }>(
        `/payments/${payment.transaction_id}/sandbox-simulate`,
        {
          method: 'POST',
          body: JSON.stringify({ status }),
        }
      );
      setPayment(res.payment);
      await fetchStatus();
      await refreshUser();
      showToast(`Webhook Sandbox diproses: status kini ${status}.`, status === 'PAID' ? 'success' : 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Simulasi webhook gagal.', 'error');
    } finally {
      setSimulating(false);
    }
  };

  const handleRegenerate = async () => {
    if (!payment) return;
    setSimulating(true);
    try {
      const res = await apiFetch<{ payment: Payment; message: string }>(
        `/payments/${payment.transaction_id}/regenerate`,
        { method: 'POST' }
      );
      showToast(res.message, 'success');
      router.push(`/payment/${res.payment.transaction_id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat QRIS baru.', 'error');
    } finally {
      setSimulating(false);
    }
  };

  const copyText = (val: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(val);
      showToast(`${label} disalin!`, 'success');
    }
  };

  const statusMeta = payment ? PAYMENT_STATUS_LABELS[payment.status] : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {loading || authLoading ? (
          <div className="h-96 rounded-3xl bg-white animate-pulse" />
        ) : !payment ? (
          <div className="bg-white rounded-3xl border border-[#E8D9D6] p-10 text-center shadow-soft">
            <h1 className="font-heading font-semibold text-xl text-[#4A3940] mb-2">
              Transaksi Tidak Ditemukan
            </h1>
            <Link href="/account?tab=orders" className="text-sm text-[#C96F91] underline">
              Lihat Pesanan Saya
            </Link>
          </div>
        ) : (
          <>
            {/* Sandbox Mode Notice */}
            {payment.is_sandbox && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                <FlaskConical className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 space-y-1">
                  <p className="font-semibold">
                    MODE SANDBOX / MOCK QRIS ({payment.gateway_provider.toUpperCase()})
                  </p>
                  <p>
                    Transaksi ini menggunakan adapter sandbox untuk pengujian lokal dan bukan transaksi perbankan nyata.
                    Status pembayaran tidak otomatis berhasil hanya karena QR ditampilkan — status berubah hanya setelah webhook bertanda tangan terverifikasi.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-white rounded-3xl border border-[#E8D9D6] p-6 sm:p-8 shadow-soft">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F7F0E5]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#C96F91]">
                    Pembayaran QRIS Dinamis
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <h1 className="font-heading font-semibold text-xl text-[#4A3940]">
                      {payment.transaction_id}
                    </h1>
                    <button
                      type="button"
                      onClick={() => copyText(payment.transaction_id, 'ID Transaksi')}
                      className="p-1 text-[#7F6B72] hover:text-[#C96F91]"
                      title="Salin ID Transaksi"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {statusMeta && (
                  <span
                    className={`inline-flex items-center px-4 py-1.5 rounded-full text-xs font-bold border ${statusMeta.color}`}
                  >
                    STATUS: {statusMeta.label}
                  </span>
                )}
              </div>

              {/* Status Views */}
              {payment.status === 'PENDING' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8 py-6 items-center">
                  {/* QR Code Card */}
                  <div className="md:col-span-6 flex flex-col items-center">
                    <div className="p-5 rounded-3xl bg-[#F7F0E5] border-2 border-[#E9A0B5] shadow-soft text-center space-y-3">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#C96F91] text-xs font-bold">
                        <QrCode className="w-3.5 h-3.5" />
                        QRIS A SHOP
                      </div>
                      {qrDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={qrDataUrl}
                          alt={`QRIS ${payment.transaction_id}`}
                          className="w-60 h-60 mx-auto rounded-2xl bg-white p-2 border border-[#E8D9D6]"
                        />
                      ) : (
                        <div className="w-60 h-60 mx-auto rounded-2xl bg-white animate-pulse" />
                      )}
                      <p className="text-[11px] text-[#7F6B72] max-w-[240px]">
                        Scan menggunakan aplikasi e-wallet atau mobile banking yang mendukung QRIS.
                      </p>
                    </div>
                  </div>

                  {/* Nominal, Countdown & Sandbox Simulator */}
                  <div className="md:col-span-6 space-y-5">
                    <div className="p-4 rounded-2xl bg-[#F7F0E5] border border-[#E8D9D6]">
                      <p className="text-xs text-[#7F6B72] mb-1">Total Nominal Pembayaran</p>
                      <p className="font-heading font-bold text-3xl text-[#C96F91]">
                        {formatRupiah(payment.amount)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between p-4 rounded-2xl bg-white border border-[#E8D9D6]">
                      <div>
                        <p className="text-xs font-semibold text-[#4A3940]">Batas Waktu Pembayaran</p>
                        <p className="text-[11px] text-[#7F6B72]">
                          Kedaluwarsa: {formatDateTime(payment.expires_at)}
                        </p>
                      </div>
                      <CountdownTimer
                        targetIso={payment.expires_at}
                        onExpire={() => fetchStatus()}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={fetchStatus}
                      className="w-full py-2.5 rounded-xl border border-[#E8D9D6] hover:border-[#C96F91] text-xs font-semibold text-[#4A3940] flex items-center justify-center gap-2 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#C96F91]" />
                      Cek Status Pembayaran Terbaru
                    </button>

                    {payment.is_sandbox && (
                      <div className="p-4 rounded-2xl bg-[#F7F0E5] border border-dashed border-[#C96F91] space-y-2.5">
                        <p className="text-xs font-semibold text-[#4A3940] flex items-center gap-1.5">
                          <FlaskConical className="w-4 h-4 text-[#C96F91]" />
                          Simulator Webhook Pembayaran (Khusus Sandbox)
                        </p>
                        <p className="text-[11px] text-[#7F6B72]">
                          Mengirim webhook bertanda tangan HMAC-SHA512 ke endpoint <code>/api/webhooks/qris</code>.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <button
                            type="button"
                            disabled={simulating}
                            onClick={() => handleSandboxSimulate('PAID')}
                            className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            Simulasi PAID
                          </button>
                          <button
                            type="button"
                            disabled={simulating}
                            onClick={() => handleSandboxSimulate('FAILED')}
                            className="py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            Simulasi FAILED
                          </button>
                          <button
                            type="button"
                            disabled={simulating}
                            onClick={() => handleSandboxSimulate('EXPIRED')}
                            className="py-2 px-3 rounded-xl bg-stone-600 hover:bg-stone-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            Simulasi EXPIRED
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {payment.status === 'PAID' && (
                <div className="py-10 text-center space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h2 className="font-heading font-semibold text-2xl text-[#4A3940]">
                    Pembayaran QRIS Berhasil Dikonfirmasi!
                  </h2>
                  <p className="text-sm text-[#7F6B72] max-w-md mx-auto">
                    Dana sebesar <strong>{formatRupiah(payment.amount)}</strong> telah diterima pada{' '}
                    {formatDateTime(payment.paid_at)}. Penjual akan segera memproses pesanan Anda.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    <Link
                      href="/account?tab=orders"
                      className="px-6 py-3 rounded-full bg-[#C96F91] text-white text-sm font-medium btn-font shadow-soft"
                    >
                      Lihat Status Pesanan
                    </Link>
                    <Link
                      href="/products"
                      className="px-6 py-3 rounded-full bg-[#F7F0E5] text-[#4A3940] border border-[#E8D9D6] text-sm font-medium btn-font"
                    >
                      Lanjut Belanja
                    </Link>
                  </div>
                </div>
              )}

              {(payment.status === 'EXPIRED' || payment.status === 'FAILED') && (
                <div className="py-10 text-center space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                    {payment.status === 'EXPIRED' ? (
                      <AlertTriangle className="w-8 h-8" />
                    ) : (
                      <XCircle className="w-8 h-8" />
                    )}
                  </div>
                  <h2 className="font-heading font-semibold text-2xl text-[#4A3940]">
                    {payment.status === 'EXPIRED'
                      ? 'Kode QRIS Telah Kedaluwarsa'
                      : 'Pembayaran QRIS Gagal'}
                  </h2>
                  <p className="text-sm text-[#7F6B72] max-w-md mx-auto">
                    Stok produk telah dikembalikan secara otomatis. Anda dapat membuat ulang kode QRIS baru untuk melanjutkan pembayaran.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={simulating}
                      onClick={handleRegenerate}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#C96F91] text-white text-sm font-medium btn-font shadow-soft disabled:opacity-50"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Buat Ulang QRIS Baru
                    </button>
                    <Link
                      href="/account?tab=orders"
                      className="px-6 py-3 rounded-full bg-[#F7F0E5] text-[#4A3940] border border-[#E8D9D6] text-sm font-medium btn-font"
                    >
                      Ke Pesanan Saya
                    </Link>
                  </div>
                </div>
              )}

              {/* Order breakdown */}
              {orders.length > 0 && (
                <div className="pt-6 border-t border-[#F7F0E5] space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7F6B72]">
                    Rincian Pesanan Terkait
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-4 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-semibold text-[#4A3940]">
                          <span>{ord.order_number}</span>
                          <span className="text-[#C96F91]">{formatRupiah(ord.total_amount)}</span>
                        </div>
                        <p className="text-[#7F6B72]">
                          Toko: {(ord.seller_store || ord.sellerStore)?.name} • Kurir: {ord.courier_service}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-[#F7F0E5] flex items-center gap-2 text-xs text-[#7F6B72]">
                <ShieldCheck className="w-4 h-4 text-[#C96F91]" />
                <span>Riwayat pembayaran & log webhook tercatat di PostgreSQL.</span>
              </div>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
