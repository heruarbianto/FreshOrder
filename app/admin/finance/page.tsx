"use client";

import React, { useEffect, useState } from "react";
import { Plus, FileBarChart2, RotateCcw, Loader2, X } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatRp, formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface FinanceData {
  summary: {
    totalPesananLunas: number;
    totalPendapatan: number;
    totalModal: number;
    labaKotor: number;
    totalOngkir: number;
    totalBiayaLayanan: number;
    totalPengeluaran: number;
    labaBersih: number;
  };
  pengeluaran: {
    id: string;
    judul: string;
    kategori: string;
    jumlah: number;
    catatan: string | null;
    tanggal_pengeluaran: string;
    user: { nama: string };
  }[];
  laporanPendapatan: {
    id: string;
    tanggal_laporan: string;
    total_pesanan: number;
    total_pendapatan: number;
    total_modal: number;
    total_keuntungan: number;
    total_ongkir: number;
  }[];
  laporanLabaRugi: {
    id: string;
    tanggal_laporan: string;
    total_pemasukan: number;
    total_pengeluaran: number;
    laba_bersih: number;
  }[];
  refunds: {
    id: string;
    jumlah_refund: number;
    alasan: string;
    status_refund: string;
    direfund_pada: string | null;
    dibuat_pada: string;
    pembayaran: {
      pesanan: {
        nomor_invoice: string;
        user: { nama: string; no_hp: string };
      };
    };
  }[];
}

export default function AdminFinancePage() {
  const { toast } = useApp();
  const [data, setData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"EXPENSES" | "REPORTS" | "REFUNDS">("EXPENSES");
  const [showExpModal, setShowExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    judul: "",
    kategori: "Belanja Pasar",
    jumlah: 0,
    catatan: "",
  });
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/finance", { cache: "no-store" });
      if (res.ok) setData((await res.json()).data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE_EXPENSE", ...expForm }),
      });
      if (res.ok) {
        toast("Pengeluaran operasional dicatat", "success");
        setShowExpModal(false);
        setExpForm({ judul: "", kategori: "Belanja Pasar", jumlah: 0, catatan: "" });
        load();
      }
    } finally {
      setBusy(false);
    }
  };

  const generateReport = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "GENERATE_REPORT" }),
      });
      const json = await res.json();
      toast(json.message || "Laporan digenerate", res.ok ? "success" : "error");
      if (res.ok) load();
    } finally {
      setBusy(false);
    }
  };

  const processRefund = async (refund_id: string) => {
    if (!confirm("Konfirmasi pengembalian dana (refund) ini sebagai COMPLETED?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "PROCESS_REFUND", refund_id }),
      });
      const json = await res.json();
      toast(json.message || "Refund diproses", res.ok ? "success" : "error");
      if (res.ok) load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Keuangan, Laporan & Refund"
      subtitle="Rekap pendapatan, modal, pengeluaran operasional, laporan laba rugi, dan antrean refund"
      actions={
        <div className="flex gap-2">
          <button
            disabled={busy}
            onClick={generateReport}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <FileBarChart2 className="w-4 h-4" /> Generate Laporan Hari Ini
          </button>
          <button
            onClick={() => setShowExpModal(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Catat Pengeluaran
          </button>
        </div>
      }
    >
      {loading || !data ? (
        <div className="py-16 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <p className="text-xs font-bold text-slate-500">Total Pendapatan Lunas</p>
              <p className="text-xl font-extrabold font-mono text-emerald-700 mt-2">
                {formatRp(data.summary.totalPendapatan)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {data.summary.totalPesananLunas} pesanan lunas
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <p className="text-xs font-bold text-slate-500">Total Modal Produk</p>
              <p className="text-xl font-extrabold font-mono text-slate-800 mt-2">
                {formatRp(data.summary.totalModal)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Laba kotor: {formatRp(data.summary.labaKotor)}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <p className="text-xs font-bold text-slate-500">Pengeluaran Operasional</p>
              <p className="text-xl font-extrabold font-mono text-rose-600 mt-2">
                {formatRp(data.summary.totalPengeluaran)}
              </p>
            </div>
            <div className="bg-emerald-950 text-white rounded-2xl p-5">
              <p className="text-xs font-bold text-emerald-300">Laba Bersih</p>
              <p className="text-xl font-extrabold font-mono mt-2">
                {formatRp(data.summary.labaBersih)}
              </p>
              <p className="text-[11px] text-emerald-200/80 mt-1">
                Ongkir: {formatRp(data.summary.totalOngkir)}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            {[
              { key: "EXPENSES", label: `Pengeluaran (${data.pengeluaran.length})` },
              { key: "REPORTS", label: `Arsip Laporan (${data.laporanPendapatan.length})` },
              {
                key: "REFUNDS",
                label: `Antrean Refund (${data.refunds.filter((r) => r.status_refund === "PENDING").length})`,
              },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key as "EXPENSES" | "REPORTS" | "REFUNDS")}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  tab === t.key
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "EXPENSES" && (
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Judul</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Dicatat Oleh</th>
                    <th className="px-4 py-3 text-right">Jumlah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.pengeluaran.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateId(e.tanggal_pengeluaran)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {e.judul}
                        {e.catatan && (
                          <p className="text-[11px] font-normal text-slate-400">{e.catatan}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">{e.kategori}</td>
                      <td className="px-4 py-3 text-slate-500">{e.user.nama}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-rose-600">
                        {formatRp(e.jumlah)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "REPORTS" && (
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Tanggal Laporan</th>
                    <th className="px-4 py-3 text-right">Pesanan</th>
                    <th className="px-4 py-3 text-right">Pendapatan</th>
                    <th className="px-4 py-3 text-right">Modal</th>
                    <th className="px-4 py-3 text-right">Keuntungan</th>
                    <th className="px-4 py-3 text-right">Ongkir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.laporanPendapatan.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-bold">
                        {formatDateId(r.tanggal_laporan)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{r.total_pesanan}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatRp(r.total_pendapatan)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatRp(r.total_modal)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700">
                        {formatRp(r.total_keuntungan)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatRp(r.total_ongkir)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "REFUNDS" && (
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Alasan</th>
                    <th className="px-4 py-3 text-right">Jumlah Refund</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.refunds.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-bold">
                        {r.pembayaran.pesanan.nomor_invoice}
                      </td>
                      <td className="px-4 py-3">{r.pembayaran.pesanan.user.nama}</td>
                      <td className="px-4 py-3 text-slate-600">{r.alasan}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatRp(r.jumlah_refund)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.status_refund === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {r.status_refund}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.status_refund === "PENDING" && (
                          <button
                            disabled={busy}
                            onClick={() => processRefund(r.id)}
                            className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" /> Selesaikan Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {showExpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowExpModal(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <form
            onSubmit={addExpense}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base">Catat Pengeluaran Operasional</h2>
              <button
                type="button"
                onClick={() => setShowExpModal(false)}
                className="p-2 rounded-xl bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600">Judul Pengeluaran</label>
                <input
                  required
                  value={expForm.judul}
                  onChange={(e) => setExpForm({ ...expForm, judul: e.target.value })}
                  placeholder="Contoh: Bensin Kurir / Plastik Kemasan"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Kategori</label>
                <select
                  value={expForm.kategori}
                  onChange={(e) => setExpForm({ ...expForm, kategori: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                >
                  <option>Belanja Pasar</option>
                  <option>Operasional Kurir</option>
                  <option>Kemasan & Plastik</option>
                  <option>Listrik & Sewa</option>
                  <option>Lainnya</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Jumlah (Rp)</label>
                <input
                  type="number"
                  required
                  value={expForm.jumlah}
                  onChange={(e) => setExpForm({ ...expForm, jumlah: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Catatan</label>
                <input
                  value={expForm.catatan}
                  onChange={(e) => setExpForm({ ...expForm, catatan: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              Simpan Pengeluaran
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
