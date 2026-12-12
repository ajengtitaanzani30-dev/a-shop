export const FALLBACK_IMAGE = '/images/fallback-product.svg';

export function formatRupiah(amount: number | string | null | undefined): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function resolveImageUrl(url?: string | null): string {
  if (!url || url.trim() === '') return FALLBACK_IMAGE;
  return url;
}

export const ORDER_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending_payment: { label: 'Menunggu Pembayaran', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  paid: { label: 'Sudah Dibayar', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  processing: { label: 'Sedang Dikemas', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  shipped: { label: 'Dalam Pengiriman', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  delivered: { label: 'Tiba di Tujuan', color: 'bg-teal-100 text-teal-800 border-teal-200' },
  completed: { label: 'Selesai', color: 'bg-rose-100 text-[#9B3B61] border-[#E9A0B5]' },
  cancelled: { label: 'Dibatalkan', color: 'bg-stone-100 text-stone-700 border-stone-200' },
  expired: { label: 'Kedaluwarsa', color: 'bg-red-100 text-red-700 border-red-200' },
  refunded: { label: 'Dana Dikembalikan', color: 'bg-purple-100 text-purple-800 border-purple-200' },
};

export const PAYMENT_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  PENDING: { label: 'PENDING', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  PAID: { label: 'PAID', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  FAILED: { label: 'FAILED', color: 'bg-red-100 text-red-700 border-red-200' },
  EXPIRED: { label: 'EXPIRED', color: 'bg-stone-200 text-stone-700 border-stone-300' },
  REFUNDED: { label: 'REFUNDED', color: 'bg-purple-100 text-purple-800 border-purple-200' },
};
