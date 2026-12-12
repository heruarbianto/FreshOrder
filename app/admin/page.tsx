"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  TrendingUp,
  ShoppingBag,
  AlertTriangle,
  Wallet,
  ArrowRight,
  RefreshCw,
  Loader2,
  Store,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge, formatRp, formatDateId } from "@/components/ui/Badges";

interface DashboardData {
  storeStatus: {
    isOpen: boolean;
    reason: string;
    jam_buka: string;
    jam_tutup: string;
  };
  kpis: {
    todayOrders: number;
    todayRevenue: number;
    todayEstimatedProfit: number;
    activeOrders: number;
    lowStockCount: number;
    pendingRefunds: number;
  };
  statusCounts: Record<string, number>;
  chartData: { label: string; revenue: number; expense: number; orders: number }[];
  lowStockItems: {
    produk_id: string;
    nama: string;
    sku: string | null;
    stok_tersedia: number;
    stok_reserved: number;
    satuan_stok: string;
  }[];
  recentOrders: {
    id: string;
    nomor_invoice: string;
    metode_pembayaran: string;
    status_pembayaran: string;
    status_pesanan: string;
    total_akhir: number;
    dibuat_pada: string;
    user: { nama: string; no_hp: string };
  }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const maxChartVal = Math.max(
    1,
    ...(data?.chartData.map((d) => Math.max(d.revenue, d.expense)) ?? [1])
  );

  return (
    <AdminShell
      title="Dashboard Operasional"
      subtitle="Ringkasan penjualan, status toko, alur pesanan, dan peringatan stok secara real-time"
      actions={
        <button
          onClick={load}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      }
    >
      {loading || !data ? (
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Omzet Hari Ini</span>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold font-mono text-slate-900 mt-3">
                {formatRp(data.kpis.todayRevenue)}
              </p>
              <p className="text-xs text-emerald-700 font-semibold mt-1">
                {data.kpis.todayOrders} pesanan masuk hari ini
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Estimasi Profit Hari Ini</span>
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold font-mono text-slate-900 mt-3">
                {formatRp(data.kpis.todayEstimatedProfit)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Setelah dikurangi modal & biaya</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Pesanan Sedang Diproses</span>
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold font-mono text-slate-900 mt-3">
                {data.kpis.activeOrders}
              </p>
              <Link
                href="/admin/orders"
                className="text-xs text-sky-700 font-bold hover:underline mt-1 inline-flex items-center gap-1"
              >
                Kelola antrean pesanan <ArrowRight className="w-3 h-3" />
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Peringatan Stok & Refund</span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold font-mono text-slate-900 mt-3">
                {data.kpis.lowStockCount}{" "}
                <span className="text-sm font-sans font-semibold text-slate-400">stok tipis</span>
              </p>
              <p className="text-xs text-amber-700 font-semibold mt-1">
                {data.kpis.pendingRefunds} refund menunggu diproses
              </p>
            </motion.div>
          </div>

          {/* Pipeline Status Strip + Store Banner */}
          <div className="grid xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-sm text-slate-900">
                  Pipeline Status Pesanan
                </h2>
                <Link
                  href="/admin/orders"
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  Lihat Semua →
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {[
                  "PENDING",
                  "DIKONFIRMASI",
                  "DIBELANJAKAN",
                  "DIKEMAS",
                  "DIANTAR",
                  "SELESAI",
                  "DIBATALKAN",
                ].map((st) => (
                  <div
                    key={st}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-center"
                  >
                    <p className="text-xl font-extrabold font-mono text-slate-900">
                      {data.statusCounts[st] ?? 0}
                    </p>
                    <p className="text-[10px] font-bold text-slate-500 mt-1 truncate">{st}</p>
                  </div>
                ))}
              </div>
            </div>

            <div
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-3 ${
                data.storeStatus.isOpen
                  ? "bg-emerald-950 text-white border-emerald-800"
                  : "bg-rose-950 text-white border-rose-800"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                    Status Toko Real-Time
                  </span>
                  <h3 className="text-xl font-extrabold mt-0.5">
                    {data.storeStatus.isOpen ? "TOKO BUKA" : "TOKO TUTUP"}
                  </h3>
                </div>
                <Store className="w-6 h-6 opacity-80" />
              </div>
              <p className="text-xs opacity-90 leading-relaxed">{data.storeStatus.reason}</p>
              <Link
                href="/admin/settings"
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition-colors"
              >
                Atur Jam & Buka/Tutup Toko <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 7-Day Revenue vs Expense Chart + Low Stock Alerts */}
          <div className="grid xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-extrabold text-sm text-slate-900">
                    Tren Omzet vs Pengeluaran (7 Hari Terakhir)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Hijau = Omzet pesanan • Merah = Pengeluaran operasional
                  </p>
                </div>
              </div>

              <div className="h-52 flex items-end gap-3 pt-4">
                {data.chartData.map((d) => {
                  const revH = Math.max(6, Math.round((d.revenue / maxChartVal) * 100));
                  const expH = Math.max(4, Math.round((d.expense / maxChartVal) * 100));
                  return (
                    <div key={d.label} className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full h-40 flex items-end justify-center gap-1.5">
                        <div
                          title={`Omzet: ${formatRp(d.revenue)} (${d.orders} order)`}
                          style={{ height: `${revH}%` }}
                          className="w-4 sm:w-6 rounded-t-lg bg-emerald-500 transition-all hover:bg-emerald-600"
                        />
                        <div
                          title={`Pengeluaran: ${formatRp(d.expense)}`}
                          style={{ height: `${expH}%` }}
                          className="w-3 sm:w-5 rounded-t-lg bg-rose-400 transition-all hover:bg-rose-500"
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 text-center">
                        {d.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-sm text-slate-900">Stok Menipis</h2>
                <Link
                  href="/admin/stock"
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  Restock →
                </Link>
              </div>
              {data.lowStockItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Semua stok produk dalam kondisi aman!
                </p>
              ) : (
                <div className="space-y-2">
                  {data.lowStockItems.map((s) => (
                    <div
                      key={s.produk_id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{s.nama}</p>
                        <p className="text-[10px] text-slate-500">
                          Reserved: {s.stok_reserved} {s.satuan_stok}
                        </p>
                      </div>
                      <span className="font-mono font-extrabold text-amber-800">
                        {s.stok_tersedia} {s.satuan_stok}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Orders Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-slate-900">Pesanan Terbaru</h2>
              <Link
                href="/admin/orders"
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                Kelola Pesanan →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="px-5 py-3">Invoice</th>
                    <th className="px-5 py-3">Pelanggan</th>
                    <th className="px-5 py-3">Metode</th>
                    <th className="px-5 py-3">Pembayaran</th>
                    <th className="px-5 py-3">Status Pesanan</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3 font-mono font-bold text-slate-900">
                        {o.nomor_invoice}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-bold text-slate-800">{o.user.nama}</p>
                        <p className="text-[11px] text-slate-400">{o.user.no_hp}</p>
                      </td>
                      <td className="px-5 py-3 font-semibold">{o.metode_pembayaran}</td>
                      <td className="px-5 py-3">
                        <StatusBadge type="payment" value={o.status_pembayaran} />
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge type="order" value={o.status_pesanan} />
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-bold">
                        {formatRp(o.total_akhir)}
                      </td>
                      <td className="px-5 py-3 text-slate-500">{formatDateId(o.dibuat_pada)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AdminShell>
  );
}
