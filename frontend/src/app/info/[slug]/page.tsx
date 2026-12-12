import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

const INFO_CONTENT: Record<string, { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }> = {
  tentang: {
    title: 'Tentang A SHOP',
    subtitle: 'Everything You Need, All in One Place.',
    sections: [
      {
        heading: 'Visi Marketplace Modern & Elegan',
        body: 'A SHOP hadir sebagai destinasi belanja online terkurasi yang memadukan kelengkapan produk dari 8 kategori utama — Fashion, Sepatu, Parfum, Skincare, Makeup, Alat Rumah Tangga, Makanan, dan Elektronik — dalam antarmuka minimalis bernuansa pink dan ivory.',
      },
      {
        heading: 'Keamanan Transaksi & Penjual Terverifikasi',
        body: 'Setiap penjual di A SHOP melalui proses verifikasi admin, dan seluruh transaksi pembayaran difasilitasi melalui QRIS dinamis dengan verifikasi webhook otomatis.',
      },
    ],
  },
  bantuan: {
    title: 'Pusat Bantuan & FAQ',
    subtitle: 'Panduan berbelanja, pembayaran QRIS, dan pengiriman di A SHOP.',
    sections: [
      {
        heading: 'Bagaimana cara membayar dengan QRIS?',
        body: 'Saat checkout, sistem akan menghasilkan kode QRIS dinamis unik sesuai total pesanan Anda beserta batas waktu pembayaran. Setelah Anda menyelesaikan pembayaran, status pesanan diperbarui secara otomatis melalui webhook payment gateway.',
      },
      {
        heading: 'Kapan saya bisa memberikan ulasan produk?',
        body: 'Untuk menjaga keaslian ulasan, hanya pembeli yang telah menyelesaikan pesanan (status Tiba di Tujuan / Selesai) yang dapat memberikan rating 1–5 bintang beserta komentar dan foto.',
      },
    ],
  },
  kontak: {
    title: 'Hubungi A SHOP',
    subtitle: 'Tim layanan pelanggan kami siap membantu Anda setiap hari.',
    sections: [
      {
        heading: 'Layanan Pelanggan',
        body: 'Email: care@ashop.id | Telepon: +62 21 5098 8800 | Jam Operasional: Senin–Minggu 08.00–21.00 WIB.',
      },
      {
        heading: 'Kantor Operasional',
        body: 'Jl. Senopati No. 88, Kebayoran Baru, Jakarta Selatan 12160, Indonesia.',
      },
    ],
  },
  'kebijakan-privasi': {
    title: 'Kebijakan Privasi',
    subtitle: 'Perlindungan data pribadi pengguna di platform A SHOP.',
    sections: [
      {
        heading: 'Pengumpulan & Penggunaan Data',
        body: 'Data profil, alamat pengiriman, dan riwayat transaksi digunakan semata-mata untuk memproses pesanan, pengiriman kurir, verifikasi pembayaran QRIS, dan peningkatan layanan marketplace.',
      },
      {
        heading: 'Keamanan Akun',
        body: 'Kata sandi pengguna disimpan menggunakan algoritma hashing yang kuat dan seluruh komunikasi API terautentikasi dilindungi menggunakan token akses.',
      },
    ],
  },
  'syarat-ketentuan': {
    title: 'Syarat & Ketentuan',
    subtitle: 'Ketentuan penggunaan layanan bagi Customer dan Seller di A SHOP.',
    sections: [
      {
        heading: 'Transaksi & Pembatalan Otomatis',
        body: 'Pesanan yang tidak dibayar melalui QRIS hingga batas waktu berakhir akan otomatis berstatus EXPIRED dan stok produk dikembalikan ke inventaris toko.',
      },
      {
        heading: 'Kewajiban Penjual',
        body: 'Penjual wajib menjaga keakuratan stok, harga, dan deskripsi produk serta memperbarui nomor resi pengiriman tepat waktu.',
      },
    ],
  },
};

export default async function InfoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const content = INFO_CONTENT[slug] || INFO_CONTENT.tentang;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5]">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C96F91] hover:underline mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
        </Link>

        <div className="bg-white rounded-3xl border border-[#E8D9D6] p-8 sm:p-10 shadow-soft space-y-6">
          <div className="border-b border-[#F7F0E5] pb-5">
            <h1 className="font-heading font-semibold text-3xl text-[#4A3940]">{content.title}</h1>
            <p className="text-sm text-[#C96F91] mt-1 font-medium">{content.subtitle}</p>
          </div>

          <div className="space-y-5">
            {content.sections.map((sec, idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-[#F7F0E5]/60 border border-[#E8D9D6]/60">
                <h2 className="font-heading font-semibold text-lg text-[#4A3940] mb-2">
                  {sec.heading}
                </h2>
                <p className="text-sm text-[#4A3940]/85 leading-relaxed">{sec.body}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#F7F0E5] flex flex-wrap gap-5 text-xs text-[#7F6B72]">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#C96F91]" /> care@ashop.id
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-[#C96F91]" /> +62 21 5098 8800
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#C96F91]" /> Jakarta Selatan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#C96F91]" /> A SHOP Verified
            </span>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
