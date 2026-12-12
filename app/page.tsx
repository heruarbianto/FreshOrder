"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Search,
  Plus,
  Sparkles,
  Clock,
  Tag,
  Copy,
  ShoppingBag,
  ArrowRight,
  Scale,
  Package,
  Truck,
  ShieldCheck,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { CatalogProduct, ProductSheet } from "@/components/customer/ProductSheet";
import { formatRp } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface Category {
  id: string;
  nama: string;
  slug: string;
  icon: string | null;
  _count: { produk: number };
}

interface VoucherItem {
  id: string;
  kode: string;
  jenis: "PERSEN" | "NOMINAL";
  nilai: number;
  minimum_belanja: number | null;
  maksimal_diskon: number | null;
}

export default function HomePage() {
  const { storeStatus, cartCount, toast } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedTipe, setSelectedTipe] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeProduct, setActiveProduct] = useState<CatalogProduct | null>(null);

  useEffect(() => {
    async function loadInitial() {
      try {
        const [catRes, statusRes] = await Promise.all([
          fetch("/api/categories"),
          fetch("/api/store/status"),
        ]);
        if (catRes.ok) {
          const cj = await catRes.json();
          setCategories(cj.data || []);
        }
        if (statusRes.ok) {
          const sj = await statusRes.json();
          setVouchers(sj.data?.vouchers || []);
        }
      } catch {
        // silent
      }
    }
    loadInitial();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== "all") params.set("category", selectedCategory);
        if (selectedTipe !== "ALL") params.set("tipe", selectedTipe);
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(`/api/products?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const json = await res.json();
          setProducts(json.data || []);
        }
      } catch {
        // aborted or network error
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedCategory, selectedTipe, search]);

  const copyVoucher = (kode: string) => {
    navigator.clipboard?.writeText(kode).catch(() => {});
    toast(`Kode voucher ${kode} disalin! Gunakan saat checkout.`, "success");
  };

  return (
    <CustomerShell>
      <div className="max-w-6xl mx-auto px-4 pt-4 sm:pt-6 space-y-6">
        {/* Hero Banner */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-700 text-white p-5 sm:p-8 shadow-xl shadow-emerald-900/10"
        >
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-lime-400/20 blur-2xl pointer-events-none" />
          <div className="absolute right-12 -bottom-16 w-56 h-56 rounded-full bg-teal-300/15 blur-2xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-lime-300" />
              <span>Dipetik Segar Setiap Pagi • Pengiriman Terjadwal</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Sayur & Sembako Segar,
              <br />
              <span className="text-lime-300">Langsung ke Dapur Anda.</span>
            </h1>

            <p className="text-emerald-50/90 text-xs sm:text-sm max-w-lg leading-relaxed">
              Bisa beli per gram, per nominal rupiah, atau per satuan. Tersedia jadwal
              pengiriman fleksibel, Payment Gateway instan, dan COD terverifikasi.
            </p>

            {/* Search Bar inside Hero */}
            <div className="pt-2">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-4" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari bayam, wortel, beras, telur, bumbu..."
                  className="w-full h-12 pl-11 pr-4 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium shadow-lg focus:outline-none focus:ring-4 focus:ring-lime-300/40"
                />
              </div>
            </div>

            {/* Trust Micro-pills */}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] sm:text-xs text-emerald-100 font-medium">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-lime-300" />
                Jam Buka {storeStatus?.jam_buka ?? "07:00"} - {storeStatus?.jam_tutup ?? "20:00"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-lime-300" />
                Radius {storeStatus?.toko?.radius_pengiriman_km ?? 15} km
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-lime-300" />
                Min. Order {formatRp(storeStatus?.toko?.minimum_order ?? 25000)}
              </span>
            </div>
          </div>
        </motion.section>

        {/* Voucher Strip */}
        {vouchers.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-emerald-600" />
                Promo & Voucher Hari Ini
              </h2>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {vouchers.map((v) => (
                <button
                  key={v.id}
                  onClick={() => copyVoucher(v.kode)}
                  className="shrink-0 group flex items-center gap-3 px-4 py-3 rounded-2xl bg-white border border-dashed border-emerald-300 hover:border-emerald-500 hover:bg-emerald-50/40 transition-all text-left shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 font-extrabold text-xs flex items-center justify-center">
                    {v.jenis === "PERSEN" ? `${v.nilai}%` : "RP"}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-extrabold text-sm text-emerald-800">
                        {v.kode}
                      </span>
                      <Copy className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600" />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {v.jenis === "PERSEN"
                        ? `Diskon ${v.nilai}%${v.maksimal_diskon ? ` s/d ${formatRp(v.maksimal_diskon)}` : ""}`
                        : `Potongan ${formatRp(v.nilai)}`}
                      {v.minimum_belanja ? ` • Min ${formatRp(v.minimum_belanja)}` : ""}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Categories Horizontal Scroll */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">Kategori Segar</h2>
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
              {[
                { key: "ALL", label: "Semua" },
                { key: "WEIGHT", label: "Timbang" },
                { key: "FIXED", label: "Satuan" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setSelectedTipe(tab.key)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                    selectedTipe === tab.key
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`shrink-0 px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border transition-all ${
                selectedCategory === "all"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20"
                  : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300"
              }`}
            >
              🌿 Semua Produk
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.slug)}
                className={`shrink-0 px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border transition-all flex items-center gap-1.5 ${
                  selectedCategory === cat.slug
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20"
                    : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300"
                }`}
              >
                <span>{cat.icon || "🥬"}</span>
                <span>{cat.nama}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Product Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">
              Produk Pilihan{" "}
              <span className="text-xs font-semibold text-slate-400">
                ({products.length} item)
              </span>
            </h2>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-3xl border border-slate-100 overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-slate-200" />
                  <div className="p-3.5 space-y-2.5">
                    <div className="h-3 w-1/2 bg-slate-200 rounded" />
                    <div className="h-4 w-3/4 bg-slate-200 rounded" />
                    <div className="h-5 w-2/3 bg-slate-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-10 text-center space-y-2">
              <div className="text-4xl">🥗</div>
              <h3 className="font-bold text-slate-800">Produk tidak ditemukan</h3>
              <p className="text-sm text-slate-500">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {products.map((product, idx) => {
                const harga = product.harga_aktif?.harga_jual ?? 0;
                const outOfStock = !product.tersedia || product.stok_tersedia <= 0;

                return (
                  <motion.div
                    key={product.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.03, 0.25), duration: 0.28 }}
                    onClick={() => setActiveProduct(product)}
                    className="group cursor-pointer bg-white rounded-3xl border border-emerald-100/80 hover:border-emerald-300 shadow-xs hover:shadow-xl hover:shadow-emerald-900/5 transition-all overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-emerald-50 overflow-hidden">
                      <img
                        src={
                          product.gambar[0]?.url ||
                          `https://picsum.photos/seed/${product.slug}/600/450`
                        }
                        alt={product.nama}
                        className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
                          outOfStock ? "grayscale opacity-60" : ""
                        }`}
                      />
                      <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                        <span className="px-2 py-0.5 rounded-full bg-white/90 backdrop-blur text-[10px] font-bold text-slate-700 shadow-xs flex items-center gap-1">
                          {product.tipe_pembelian === "WEIGHT" ? (
                            <>
                              <Scale className="w-3 h-3 text-emerald-600" />
                              Gram / Rp
                            </>
                          ) : (
                            <>
                              <Package className="w-3 h-3 text-teal-600" />
                              {product.satuan || "Satuan"}
                            </>
                          )}
                        </span>
                      </div>
                      {outOfStock && (
                        <div className="absolute inset-0 bg-slate-900/40 flex items-center justify-center">
                          <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-extrabold">
                            Stok Habis
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <p className="text-[11px] font-semibold text-emerald-700 truncate">
                          {product.kategori.icon} {product.kategori.nama}
                        </p>
                        <h3 className="font-bold text-sm sm:text-base text-slate-900 line-clamp-1 group-hover:text-emerald-700 transition-colors mt-0.5">
                          {product.nama}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Stok: {product.stok_tersedia} {product.satuan_stok}
                        </p>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-1">
                        <div>
                          <p className="font-extrabold font-mono text-sm sm:text-base text-slate-900 leading-none">
                            {formatRp(harga)}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            /{product.tipe_pembelian === "WEIGHT" ? "kg" : product.satuan || "unit"}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveProduct(product);
                          }}
                          className="w-9 h-9 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 active:scale-95 transition-all shrink-0"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Floating Mobile Cart CTA */}
      {cartCount > 0 && (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="md:hidden fixed bottom-20 left-4 right-4 z-30"
        >
          <Link
            href="/cart"
            className="flex items-center justify-between px-4 py-3.5 rounded-2xl bg-emerald-700 text-white shadow-xl shadow-emerald-900/25"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold">{cartCount} produk di keranjang</p>
                <p className="text-[11px] text-emerald-100">Lanjut ke checkout sekarang</p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5" />
          </Link>
        </motion.div>
      )}

      {/* Product Detail & Add-to-Cart Bottom Sheet */}
      <ProductSheet product={activeProduct} onClose={() => setActiveProduct(null)} />
    </CustomerShell>
  );
}
