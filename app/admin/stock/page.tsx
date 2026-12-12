"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowUpDown, Loader2, X, RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface StockRow {
  id: string;
  produk_id: string;
  jumlah_stok: number;
  stok_reserved: number;
  stok_tersedia: number;
  satuan_stok: string;
  diupdate_pada: string;
  produk: { nama: string; sku: string | null; kategori: { nama: string; icon: string | null } };
}

interface MutationRow {
  id: string;
  tipe_mutasi: "MASUK" | "KELUAR" | "RESERVED" | "RELEASE" | "KOREKSI" | "RETUR";
  jumlah: number;
  keterangan: string;
  referensi_tipe: string | null;
  dibuat_pada: string;
  produk: { nama: string; sku: string | null };
  user: { nama: string; role: string } | null;
}

const MUTATION_BADGE: Record<string, string> = {
  MASUK: "bg-emerald-100 text-emerald-800",
  RETUR: "bg-teal-100 text-teal-800",
  KELUAR: "bg-rose-100 text-rose-800",
  RESERVED: "bg-amber-100 text-amber-800",
  RELEASE: "bg-sky-100 text-sky-800",
  KOREKSI: "bg-violet-100 text-violet-800",
};

export default function AdminStockPage() {
  const { toast } = useApp();
  const [stocks, setStocks] = useState<StockRow[]>([]);
  const [mutations, setMutations] = useState<MutationRow[]>([]);
  const [tipeFilter, setTipeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const [mutatingStock, setMutatingStock] = useState<StockRow | null>(null);
  const [tipeMutasi, setTipeMutasi] = useState<"MASUK" | "KELUAR" | "KOREKSI" | "RETUR">(
    "MASUK"
  );
  const [jumlah, setJumlah] = useState(10);
  const [keterangan, setKeterangan] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/stock?tipe=${tipeFilter}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setStocks(json.data?.stocks || []);
        setMutations(json.data?.mutations || []);
      }
    } finally {
      setLoading(false);
    }
  }, [tipeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitMutation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mutatingStock) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produk_id: mutatingStock.produk_id,
          tipe_mutasi: tipeMutasi,
          jumlah: Number(jumlah),
          keterangan,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal mencatat mutasi stok", "error");
        return;
      }
      toast(json.message, "success");
      setMutatingStock(null);
      setKeterangan("");
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Manajemen Stok & Mutasi"
      subtitle="Pantau stok fisik, stok reservasi pesanan, dan riwayat lengkap 6 tipe mutasi stok"
      actions={
        <button
          onClick={loadData}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      }
    >
      {loading ? (
        <div className="py-16 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Stock Inventory Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-extrabold text-sm text-slate-900">
                Posisi Stok Produk Real-Time
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3 text-right">Stok Fisik</th>
                    <th className="px-4 py-3 text-right">Stok Reserved</th>
                    <th className="px-4 py-3 text-right">Stok Tersedia</th>
                    <th className="px-4 py-3">Terakhir Update</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stocks.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {s.produk.kategori.icon} {s.produk.nama}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400">
                          {s.produk.sku || "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {s.jumlah_stok} {s.satuan_stok}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-700 font-bold">
                        {s.stok_reserved} {s.satuan_stok}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`font-mono font-extrabold px-2.5 py-0.5 rounded-full ${
                            s.stok_tersedia <= 10
                              ? "bg-rose-100 text-rose-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {s.stok_tersedia} {s.satuan_stok}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateId(s.diupdate_pada)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            setMutatingStock(s);
                            setTipeMutasi("MASUK");
                            setJumlah(10);
                            setKeterangan("");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <ArrowUpDown className="w-3 h-3" /> Mutasi Stok
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Log StokMutasi */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-extrabold text-sm text-slate-900">
                Riwayat Mutasi Stok (Audit Trail)
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {["ALL", "MASUK", "KELUAR", "RESERVED", "RELEASE", "KOREKSI", "RETUR"].map(
                  (t) => (
                    <button
                      key={t}
                      onClick={() => setTipeFilter(t)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        tipeFilter === t
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {t}
                    </button>
                  )
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3 text-right">Jumlah</th>
                    <th className="px-4 py-3">Keterangan & Ref</th>
                    <th className="px-4 py-3">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mutations.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDateId(m.dibuat_pada)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">{m.produk.nama}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            MUTATION_BADGE[m.tipe_mutasi] || "bg-slate-100"
                          }`}
                        >
                          {m.tipe_mutasi}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">{m.jumlah}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {m.keterangan}
                        {m.referensi_tipe && (
                          <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                            [{m.referensi_tipe}]
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{m.user?.nama || "Sistem"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Mutate Stock Modal */}
      {mutatingStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setMutatingStock(null)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <form
            onSubmit={submitMutation}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-extrabold text-base text-slate-900">
                  Mutasi Stok: {mutatingStock.produk.nama}
                </h2>
                <p className="text-xs text-slate-500">
                  Fisik: {mutatingStock.jumlah_stok} • Reserved: {mutatingStock.stok_reserved} •
                  Tersedia: {mutatingStock.stok_tersedia} {mutatingStock.satuan_stok}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMutatingStock(null)}
                className="p-2 rounded-xl bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { key: "MASUK", label: "MASUK (+ Stok)" },
                { key: "KELUAR", label: "KELUAR (- Stok)" },
                { key: "KOREKSI", label: "KOREKSI (Set Audit)" },
                { key: "RETUR", label: "RETUR (+ Kembali)" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() =>
                    setTipeMutasi(t.key as "MASUK" | "KELUAR" | "KOREKSI" | "RETUR")
                  }
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                    tipeMutasi === t.key
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600">
                  {tipeMutasi === "KOREKSI"
                    ? `Total Stok Fisik Baru (${mutatingStock.satuan_stok})`
                    : `Jumlah Mutasi (${mutatingStock.satuan_stok})`}
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={jumlah}
                  onChange={(e) => setJumlah(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Keterangan / Alasan</label>
                <input
                  required
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Contoh: Belanja pagi dari pasar induk"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
            >
              {saving ? "Memproses..." : `Catat Mutasi ${tipeMutasi}`}
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
