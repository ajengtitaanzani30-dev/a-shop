import React from 'react';
import Link from 'next/link';
import { Camera, Globe, Mail, MapPin, Phone, PlayCircle, ShieldCheck, Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-[#E8D9D6] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E9A0B5] to-[#C96F91] flex items-center justify-center text-white font-heading font-bold text-lg">
                A
              </div>
              <div>
                <span className="font-heading font-semibold text-xl text-[#4A3940] block">
                  A SHOP
                </span>
                <span className="text-[11px] text-[#C96F91] font-medium">
                  Everything You Need, All in One Place.
                </span>
              </div>
            </Link>
            <p className="text-sm text-[#7F6B72] leading-relaxed">
              Marketplace modern bernuansa elegan dan kurasi produk terpercaya mulai dari fashion,
              kecantikan, rumah tangga, kuliner hingga elektronik.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F7F0E5] border border-[#E8D9D6] text-xs font-medium text-[#4A3940]">
              <ShieldCheck className="w-4 h-4 text-[#C96F91]" />
              Pembayaran QRIS Terverifikasi
            </div>
          </div>

          {/* Tentang & Bantuan */}
          <div>
            <h4 className="font-heading font-semibold text-sm text-[#4A3940] mb-4 uppercase tracking-wider">
              Tentang A SHOP
            </h4>
            <ul className="space-y-2.5 text-sm text-[#7F6B72]">
              <li>
                <Link href="/info/tentang" className="hover:text-[#C96F91] transition-colors">
                  Tentang A SHOP
                </Link>
              </li>
              <li>
                <Link href="/info/bantuan" className="hover:text-[#C96F91] transition-colors">
                  Pusat Bantuan & FAQ
                </Link>
              </li>
              <li>
                <Link href="/info/kebijakan-privasi" className="hover:text-[#C96F91] transition-colors">
                  Kebijakan Privasi
                </Link>
              </li>
              <li>
                <Link href="/info/syarat-ketentuan" className="hover:text-[#C96F91] transition-colors">
                  Syarat & Ketentuan
                </Link>
              </li>
            </ul>
          </div>

          {/* Kategori & Promo */}
          <div>
            <h4 className="font-heading font-semibold text-sm text-[#4A3940] mb-4 uppercase tracking-wider">
              Jelajahi Marketplace
            </h4>
            <ul className="space-y-2.5 text-sm text-[#7F6B72]">
              <li>
                <Link href="/products?category=fashion" className="hover:text-[#C96F91] transition-colors">
                  Fashion & Sepatu
                </Link>
              </li>
              <li>
                <Link href="/products?category=parfum" className="hover:text-[#C96F91] transition-colors">
                  Parfum, Skincare & Makeup
                </Link>
              </li>
              <li>
                <Link href="/products?category=alat-rumah-tangga" className="hover:text-[#C96F91] transition-colors">
                  Alat Rumah Tangga & Makanan
                </Link>
              </li>
              <li>
                <Link href="/products?category=elektronik" className="hover:text-[#C96F91] transition-colors">
                  Elektronik & Promo Flash Sale
                </Link>
              </li>
            </ul>
          </div>

          {/* Kontak & Sosial */}
          <div>
            <h4 className="font-heading font-semibold text-sm text-[#4A3940] mb-4 uppercase tracking-wider">
              Kontak & Media Sosial
            </h4>
            <ul className="space-y-2.5 text-sm text-[#7F6B72]">
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#C96F91] shrink-0" />
                <span>care@ashop.id</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#C96F91] shrink-0" />
                <span>+62 21 5098 8800</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C96F91] shrink-0 mt-0.5" />
                <span>Jl. Senopati No. 88, Kebayoran Baru, Jakarta Selatan</span>
              </li>
            </ul>

            <div className="flex items-center gap-2.5 mt-4">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram A SHOP"
                className="w-9 h-9 rounded-full bg-[#F7F0E5] hover:bg-[#E9A0B5] text-[#4A3940] hover:text-white flex items-center justify-center transition-colors"
              >
                <Camera className="w-4 h-4" />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube A SHOP"
                className="w-9 h-9 rounded-full bg-[#F7F0E5] hover:bg-[#E9A0B5] text-[#4A3940] hover:text-white flex items-center justify-center transition-colors"
              >
                <PlayCircle className="w-4 h-4" />
              </a>
              <Link
                href="/info/kontak"
                aria-label="Hubungi Kami"
                className="w-9 h-9 rounded-full bg-[#F7F0E5] hover:bg-[#E9A0B5] text-[#4A3940] hover:text-white flex items-center justify-center transition-colors"
              >
                <Globe className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#F7F0E5] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7F6B72]">
          <p>© {new Date().getFullYear()} A SHOP Marketplace. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5 text-[#C96F91] font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Everything You Need, All in One Place.
          </p>
        </div>
      </div>
    </footer>
  );
}
