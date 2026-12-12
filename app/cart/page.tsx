"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  AlertTriangle,
  Loader2,
  Store,
  CheckCircle2,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { useApp } from "@/components/AppProvider";
import { formatRp } from "@/components/ui/Badges";

interface CartItem {
  id: string;
  produk_id: string;
  jumlah: number | null;
  berat_gram: number | null;
  nominal: number | null;
  qty_nominal: number | null;
  harga_satuan: number;
  subtotal: number;
  catatan: string | null;
  stok_tersedia: number;
  stok_dibutuhkan: number;
  stok_cukup: boolean;
  produk: {
    id: string;
    nama: string;
    slug: string;
    tipe_pembelian: "FIXED" | "WEIGHT";
    satuan: string | null;
    minimal_gram: number | null;
    maksimal_gram: number | null;
    gambar: { url: string }[];
    kategori: { nama: string; icon: string | null };
  };
}

export default function CartPage() {
  const router = useRouter();
  const { user, loadingUser, storeStatus, refreshAuth, toast } = useApp();
  const [items, setItems] = useState<CartItem[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [hasStockIssue, setHasStockIssue] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadCart = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setItems(json.data?.items || []);
        setSubtotal(json.data?.subtotal || 0);
        setHasStockIssue(Boolean(json.data?.hasStockIssue));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!loadingUser && !user) {
      router.push("/login");
      return;
    }
    if (user) loadCart();
  }, [user, loadingUser, router]);

  const updateItem = async (item: CartItem, delta: number) => {
    setBusyId(item.id);
    try {
      const payload: Record<string, unknown> = {};
      if (item.produk.tipe_pembelian === "FIXED") {
        const nextQty = (item.jumlah ?? 1) + delta;
        if (nextQty <= 0) {
          await removeItem(item.id);
          return;
        }
        payload.jumlah = nextQty;
      } else if (item.nominal) {
        const nextQty = (item.qty_nominal ?? 1) + delta;
        if (nextQty <= 0) {
          await removeItem(item.id);
          return;
        }
        payload.nominal = item.nominal;
        payload.qty_nominal = nextQty;
      } else {
        const step = 100;
        const minG = item.produk.minimal_gram ?? 100;
        const maxG = item.produk.maksimal_gram ?? 5000;
        const nextGram = (item.berat_gram ?? minG) + delta * step;
        if (nextGram < minG) {
          toast(`Minimal berat ${minG} gram`, "info");
          return;
        }
        if (nextGram > maxG) {
          toast(`Maksimal berat ${maxG} gram`, "info");
          return;
        }
        payload.berat_gram = nextGram;
      }

      const res = await fetch(`/api/cart/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal memperbarui jumlah", "error");
        return;
      }
      await loadCart();
      await refreshAuth();
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/cart/items/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast("Item dihapus dari keranjang", "info");
        await loadCart();
        await refreshAuth();
      }
    } finally {
      setBusyId(null);
    }
  };

  const minOrder = storeStatus?.toko?.minimum_order ?? 25000;
  const minOrderProgress = Math.min(100, Math.round((subtotal / Math.max(1, minOrder)) * 100));
  const meetsMinOrder = subtotal >= minOrder;
  const storeOpen = storeStatus?.isOpen ?? true;

  return (
    <CustomerShell>
      <div className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Keranjang Belanja
            </h1>
            <p className="text-xs text-slate-500">
              Periksa item belanjaan segar Anda sebelum lanjut ke checkout
            </p>
          </div>
          <Link
            href="/"
            className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl hover:bg-emerald-100"
          >
            + Tambah Produk
          </Link>
        </div>

        {/* Minimum Order Progress Card */}
        {items.length > 0 && (
          <div
            className={`p-4 rounded-2xl border ${
              meetsMinOrder
                ? "bg-emerald-50/70 border-emerald-200"
                : "bg-amber-50/80 border-amber-200"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold mb-2">
              <span className="flex items-center gap-1.5">
                {meetsMinOrder ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
                {meetsMinOrder
                  ? "Minimum order terpenuhi! Siap checkout."
                  : `Tambah ${formatRp(minOrder - subtotal)} lagi untuk memenuhi minimum order (${formatRp(minOrder)})`}
              </span>
              <span className="font-mono">{minOrderProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-white overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${minOrderProgress}%` }}
                className={`h-full rounded-full ${
                  meetsMinOrder ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
            </div>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Keranjang Masih Kosong</h2>
              <p className="text-sm text-slate-500 mt-1">
                Yuk pilih sayuran, buah, dan sembako segar hari ini!
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/20"
            >
              Mulai Belanja <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-5 items-start">
            {/* Cart Items List */}
            <div className="lg:col-span-2 space-y-3">
              {items.map((item) => {
                const qtyLabel =
                  item.produk.tipe_pembelian === "FIXED"
                    ? `${item.jumlah} ${item.produk.satuan || "unit"}`
                    : item.nominal
                    ? `${formatRp(item.nominal)} × ${item.qty_nominal} pkt`
                    : (item.berat_gram ?? 0) >= 1000
                    ? `${((item.berat_gram ?? 0) / 1000).toFixed(2)} kg`
                    : `${item.berat_gram} gram`;

                return (
                  <motion.div
                    key={item.id}
                    layout
                    className={`bg-white rounded-3xl p-4 border transition-all flex gap-3.5 ${
                      item.stok_cukup
                        ? "border-slate-200/80"
                        : "border-rose-300 bg-rose-50/40"
                    }`}
                  >
                    <img
                      src={
                        item.produk.gambar[0]?.url ||
                        `https://picsum.photos/seed/${item.produk.slug}/200/200`
                      }
                      alt={item.produk.nama}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shrink-0 bg-emerald-50"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-emerald-700">
                            {item.produk.kategori.icon} {item.produk.kategori.nama}
                          </p>
                          <h3 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                            {item.produk.nama}
                          </h3>
                          {item.catatan && (
                            <p className="text-[11px] text-slate-500 italic mt-0.5">
                              Catatan: &ldquo;{item.catatan}&rdquo;
                            </p>
                          )}
                          {!item.stok_cukup && (
                            <p className="text-[11px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Stok kurang (tersedia: {item.stok_tersedia})
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={busyId === item.id}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2 bg-slate-100 rounded-xl p-1">
                          <button
                            disabled={busyId === item.id}
                            onClick={() => updateItem(item, -1)}
                            className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shadow-xs hover:bg-slate-50"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-extrabold font-mono px-1.5 text-slate-800">
                            {qtyLabel}
                          </span>
                          <button
                            disabled={busyId === item.id}
                            onClick={() => updateItem(item, 1)}
                            className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="font-extrabold font-mono text-sm sm:text-base text-slate-900">
                          {formatRp(item.subtotal)}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Summary Sidebar */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4 sticky top-20 shadow-xs">
              <h2 className="font-extrabold text-base text-slate-900">Ringkasan Belanja</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Total Item</span>
                  <span className="font-bold text-slate-900">{items.length} produk</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal Produk</span>
                  <span className="font-extrabold font-mono text-slate-900">
                    {formatRp(subtotal)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 pt-1">
                  Ongkos kirim, biaya layanan, dan potongan voucher akan dihitung pada halaman
                  checkout.
                </p>
              </div>

              {!storeOpen && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                  <Store className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{storeStatus?.reason || "Toko sedang tutup"}</span>
                </div>
              )}

              {hasStockIssue && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  Beberapa item melebihi stok tersedia. Kurangi jumlah atau hapus item tersebut.
                </div>
              )}

              <button
                type="button"
                disabled={!storeOpen || !meetsMinOrder || hasStockIssue}
                onClick={() => router.push("/checkout")}
                className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
              >
                Lanjut Checkout <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </CustomerShell>
  );
}
