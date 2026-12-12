"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Minus,
  Plus,
  ShoppingCart,
  Scale,
  Banknote,
  Package,
  Sparkles,
  Loader2,
} from "lucide-react";
import { formatRp } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";
import { useRouter } from "next/navigation";

export interface CatalogProduct {
  id: string;
  nama: string;
  slug: string;
  sku: string | null;
  tipe_pembelian: "FIXED" | "WEIGHT";
  satuan: string | null;
  minimal_gram: number | null;
  maksimal_gram: number | null;
  deskripsi: string | null;
  tersedia: boolean;
  kategori: { id: string; nama: string; icon: string | null; slug: string };
  gambar: { id: string; url: string; alt_text: string | null }[];
  harga_aktif: { harga_jual: number; harga_modal: number } | null;
  stok_tersedia: number;
  satuan_stok: string;
}

const GRAM_PRESETS = [250, 500, 1000, 2000];
const NOMINAL_PRESETS = [5000, 10000, 15000, 20000, 25000];

export function ProductSheet({
  product,
  onClose,
}: {
  product: CatalogProduct | null;
  onClose: () => void;
}) {
  const { user, refreshAuth, toast } = useApp();
  const router = useRouter();

  const [buyMode, setBuyMode] = useState<"WEIGHT" | "NOMINAL">("WEIGHT");
  const [jumlah, setJumlah] = useState(1);
  const [beratGram, setBeratGram] = useState(500);
  const [nominal, setNominal] = useState(10000);
  const [qtyNominal, setQtyNominal] = useState(1);
  const [catatan, setCatatan] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!product) return;
    setBuyMode("WEIGHT");
    setJumlah(1);
    const minG = product.minimal_gram ?? 250;
    setBeratGram(Math.max(minG, 500));
    setNominal(10000);
    setQtyNominal(1);
    setCatatan("");
  }, [product]);

  if (!product) return null;

  const hargaJual = product.harga_aktif?.harga_jual ?? 0;
  const minGram = product.minimal_gram ?? 100;
  const maxGram = product.maksimal_gram ?? 5000;

  let computedSubtotal = 0;
  let estWeightInfo = "";

  if (product.tipe_pembelian === "FIXED") {
    computedSubtotal = hargaJual * jumlah;
  } else if (buyMode === "WEIGHT") {
    computedSubtotal = Math.round((beratGram / 1000) * hargaJual);
  } else {
    computedSubtotal = nominal * qtyNominal;
    if (hargaJual > 0) {
      const estGram = Math.round((computedSubtotal / hargaJual) * 1000);
      estWeightInfo = `± ${estGram >= 1000 ? `${(estGram / 1000).toFixed(2)} kg` : `${estGram} gram`}`;
    }
  }

  const handleAddToCart = async () => {
    if (!user) {
      toast("Silakan login terlebih dahulu untuk mulai berbelanja", "info");
      onClose();
      router.push("/login");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        produk_id: product.id,
        catatan: catatan.trim() || null,
      };
      if (product.tipe_pembelian === "FIXED") {
        payload.jumlah = jumlah;
      } else if (buyMode === "WEIGHT") {
        payload.berat_gram = beratGram;
      } else {
        payload.nominal = nominal;
        payload.qty_nominal = qtyNominal;
      }

      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal menambahkan ke keranjang", "error");
        return;
      }

      await refreshAuth();
      toast(json.message || "Ditambahkan ke keranjang!", "success");
      onClose();
    } catch {
      toast("Terjadi kesalahan jaringan", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        />

        {/* Sheet / Modal */}
        <motion.div
          initial={{ y: "100%", opacity: 0.8 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 360, damping: 34 }}
          className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        >
          {/* Image Header */}
          <div className="relative h-52 sm:h-56 bg-emerald-50 shrink-0">
            <img
              src={product.gambar[0]?.url || "https://picsum.photos/seed/fresh/800/600"}
              alt={product.nama}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
            <button
              onClick={onClose}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur text-slate-800 flex items-center justify-center shadow hover:bg-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-1">
                  {product.kategori.icon} {product.kategori.nama}
                </span>
                <h3 className="text-xl font-extrabold leading-tight">{product.nama}</h3>
              </div>
              <div className="text-right">
                <p className="text-lg font-extrabold font-mono">{formatRp(hargaJual)}</p>
                <p className="text-[11px] text-emerald-100">
                  per {product.tipe_pembelian === "WEIGHT" ? "1 kg" : product.satuan || "unit"}
                </p>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold bg-emerald-50 px-3 py-1 rounded-full">
                <Package className="w-3.5 h-3.5" />
                Stok tersedia: {product.stok_tersedia} {product.satuan_stok}
              </span>
              {product.sku && (
                <span className="font-mono text-slate-400">SKU: {product.sku}</span>
              )}
            </div>

            {product.deskripsi && (
              <p className="text-sm text-slate-600 leading-relaxed">{product.deskripsi}</p>
            )}

            {/* Purchase Mode Config */}
            {product.tipe_pembelian === "WEIGHT" ? (
              <div className="space-y-4">
                {/* Switcher: Per Berat vs Per Nominal */}
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setBuyMode("WEIGHT")}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      buyMode === "WEIGHT"
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    <Scale className="w-4 h-4" />
                    Beli per Berat (g)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuyMode("NOMINAL")}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      buyMode === "NOMINAL"
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    <Banknote className="w-4 h-4" />
                    Beli per Nominal (Rp)
                  </button>
                </div>

                {buyMode === "WEIGHT" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        Pilih Berat ({minGram}g - {maxGram}g)
                      </span>
                      <span className="text-sm font-extrabold font-mono text-emerald-700">
                        {beratGram >= 1000
                          ? `${(beratGram / 1000).toFixed(2)} kg`
                          : `${beratGram} gram`}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {GRAM_PRESETS.filter((g) => g >= minGram && g <= maxGram).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setBeratGram(g)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                            beratGram === g
                              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300"
                          }`}
                        >
                          {g >= 1000 ? `${g / 1000} kg` : `${g}g`}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setBeratGram((v) => Math.max(minGram, v - 100))}
                        className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="range"
                        min={minGram}
                        max={maxGram}
                        step={50}
                        value={beratGram}
                        onChange={(e) => setBeratGram(Number(e.target.value))}
                        className="flex-1 accent-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setBeratGram((v) => Math.min(maxGram, v + 100))}
                        className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        Pilih Nominal Belanja
                      </span>
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        Estimasi {estWeightInfo}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {NOMINAL_PRESETS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setNominal(n)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                            nominal === n
                              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300"
                          }`}
                        >
                          {formatRp(n)}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl">
                      <span className="text-xs font-semibold text-slate-600">
                        Jumlah Bungkus / Paket
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setQtyNominal((q) => Math.max(1, q - 1))}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-extrabold font-mono w-6 text-center">
                          {qtyNominal}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQtyNominal((q) => q + 1)}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl">
                <div>
                  <p className="text-sm font-bold text-slate-800">Jumlah Pembelian</p>
                  <p className="text-xs text-slate-500">
                    Satuan: {product.satuan || "unit"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setJumlah((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-lg font-extrabold font-mono w-8 text-center">
                    {jumlah}
                  </span>
                  <button
                    type="button"
                    onClick={() => setJumlah((q) => q + 1)}
                    className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Catatan untuk staff belanja (opsional)
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Pilih yang masih muda & segar, dipisah plastiknya"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Sticky Footer Action */}
          <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-between gap-4 safe-bottom">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Subtotal</p>
              <p className="text-lg font-extrabold font-mono text-slate-900">
                {formatRp(computedSubtotal)}
              </p>
            </div>
            <button
              type="button"
              disabled={submitting || !product.tersedia || product.stok_tersedia <= 0}
              onClick={handleAddToCart}
              className="flex-1 max-w-[240px] h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <ShoppingCart className="w-4 h-4" />
                  {product.stok_tersedia > 0 ? "Tambah Keranjang" : "Stok Habis"}
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
