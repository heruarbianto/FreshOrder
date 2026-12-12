"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Eye,
  Truck,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  RefreshCw,
  ShoppingBasket,
  Package,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge, formatRp, formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface AdminOrderRow {
  id: string;
  nomor_invoice: string;
  metode_pembayaran: string;
  status_pembayaran: string;
  status_pesanan: string;
  tipe_jadwal: string;
  jarak_km: number | null;
  total_akhir: number;
  dibuat_pada: string;
  catatan_customer: string | null;
  catatan_admin: string | null;
  user: { id: string; nama: string; no_hp: string };
  kurir: { id: string; nama: string; no_hp: string } | null;
  alamat: { detail_alamat: string; kecamatan: string; kota: string };
  slot_pengiriman: { nama: string } | null;
  item: { id: string; nama_produk_snapshot: string; qty: number | null; subtotal: number }[];
  pengiriman: { id: string; status_pengiriman: string; foto_bukti: string | null }[];
  verifikasi_cod: { id: string; latitude: number; longitude: number; foto_rumah: string | null }[];
}

interface KurirUser {
  id: string;
  nama: string;
  no_hp: string;
  aktif: boolean;
}

const STATUS_TABS = [
  "ALL",
  "PENDING",
  "DIKONFIRMASI",
  "DIBELANJAKAN",
  "DIKEMAS",
  "DIANTAR",
  "SELESAI",
  "DIBATALKAN",
];

export default function AdminOrdersPage() {
  const { toast } = useApp();
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [kurirs, setKurirs] = useState<KurirUser[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRow | null>(null);
  const [assignKurirId, setAssignKurirId] = useState("");
  const [adminNote, setAdminNote] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ scope: "admin", status: statusFilter });
      if (search.trim()) params.set("search", search.trim());

      const [oRes, kRes] = await Promise.all([
        fetch(`/api/orders?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/admin/users?role=KURIR", { cache: "no-store" }),
      ]);
      if (oRes.ok) {
        const oj = await oRes.json();
        setOrders(oj.data || []);
      }
      if (kRes.ok) {
        const kj = await kRes.json();
        const activeKurirs = (kj.data || []).filter((k: KurirUser) => k.aktif);
        setKurirs(activeKurirs);
        if (activeKurirs[0] && !assignKurirId) {
          setAssignKurirId(activeKurirs[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, assignKurirId]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const updateOrder = async (
    orderId: string,
    payload: Record<string, unknown>
  ) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal memperbarui pesanan", "error");
        return;
      }
      toast(json.message, "success");
      setSelectedOrder(null);
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Manajemen Pesanan"
      subtitle="Proses alur pesanan: PENDING → DIKONFIRMASI → DIBELANJAKAN → DIKEMAS → ASSIGN KURIR → SELESAI"
      actions={
        <button
          onClick={loadData}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      }
    >
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  statusFilter === st
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari invoice, nama, atau No HP..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Tidak ada pesanan untuk filter ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Invoice & Waktu</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Jadwal & Kurir</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-emerald-50/30 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-mono font-extrabold text-slate-900">
                        {o.nomor_invoice}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateId(o.dibuat_pada)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900">{o.user.nama}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                        {o.alamat.kecamatan}, {o.alamat.kota}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-700">
                        {o.slot_pengiriman?.nama || o.tipe_jadwal}
                      </p>
                      <p className="text-[11px] text-teal-700 font-semibold">
                        {o.kurir ? `Kurir: ${o.kurir.nama}` : "Belum assign kurir"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 space-y-1">
                      <p className="font-bold text-slate-700">{o.metode_pembayaran}</p>
                      <StatusBadge type="payment" value={o.status_pembayaran} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge type="order" value={o.status_pesanan} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-extrabold text-slate-900">
                      {formatRp(o.total_akhir)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {o.status_pesanan === "PENDING" && (
                          <button
                            disabled={busyId === o.id}
                            onClick={() =>
                              updateOrder(o.id, { status_pesanan: "DIKONFIRMASI" })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px]"
                          >
                            Konfirmasi
                          </button>
                        )}
                        {o.status_pesanan === "DIKONFIRMASI" && (
                          <button
                            disabled={busyId === o.id}
                            onClick={() =>
                              updateOrder(o.id, { status_pesanan: "DIBELANJAKAN" })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px]"
                          >
                            Belanjakan
                          </button>
                        )}
                        {o.status_pesanan === "DIBELANJAKAN" && (
                          <button
                            disabled={busyId === o.id}
                            onClick={() =>
                              updateOrder(o.id, { status_pesanan: "DIKEMAS" })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px]"
                          >
                            Kemas
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setSelectedOrder(o);
                            setAdminNote(o.catatan_admin || "");
                          }}
                          className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                          title="Detail & Assign Kurir"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail & Workflow Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setSelectedOrder(null)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-xl bg-white h-full overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div>
                <h2 className="font-mono font-extrabold text-lg text-slate-900">
                  {selectedOrder.nomor_invoice}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedOrder.user.nama} • {selectedOrder.user.no_hp}
                </p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <StatusBadge type="order" value={selectedOrder.status_pesanan} />
              <StatusBadge type="payment" value={selectedOrder.status_pembayaran} />
              {selectedOrder.pengiriman[0] && (
                <StatusBadge
                  type="delivery"
                  value={selectedOrder.pengiriman[0].status_pengiriman}
                />
              )}
            </div>

            {/* Workflow Control Panel */}
            {!["SELESAI", "DIBATALKAN"].includes(selectedOrder.status_pesanan) && (
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <p className="text-xs font-extrabold text-emerald-950">
                  Kontrol Alur Pemrosesan Pesanan
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={busyId === selectedOrder.id}
                    onClick={() =>
                      updateOrder(selectedOrder.id, {
                        status_pesanan: "DIKONFIRMASI",
                        catatan_admin: adminNote,
                      })
                    }
                    className="py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Konfirmasi
                  </button>
                  <button
                    disabled={busyId === selectedOrder.id}
                    onClick={() =>
                      updateOrder(selectedOrder.id, {
                        status_pesanan: "DIBELANJAKAN",
                        catatan_admin: adminNote,
                      })
                    }
                    className="py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <ShoppingBasket className="w-3.5 h-3.5" /> Dibelanjakan
                  </button>
                  <button
                    disabled={busyId === selectedOrder.id}
                    onClick={() =>
                      updateOrder(selectedOrder.id, {
                        status_pesanan: "DIKEMAS",
                        catatan_admin: adminNote,
                      })
                    }
                    className="py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Package className="w-3.5 h-3.5" /> Dikemas
                  </button>
                  <button
                    disabled={busyId === selectedOrder.id}
                    onClick={() =>
                      updateOrder(selectedOrder.id, {
                        status_pesanan: "SELESAI",
                        catatan_admin: adminNote,
                      })
                    }
                    className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Tandai Selesai
                  </button>
                </div>

                {/* Assign Kurir */}
                <div className="pt-2 border-t border-emerald-200 space-y-2">
                  <label className="text-xs font-bold text-emerald-950 block">
                    Assign Kurir (Buat Pengiriman Status MENUNGGU)
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={assignKurirId}
                      onChange={(e) => setAssignKurirId(e.target.value)}
                      className="flex-1 h-10 px-3 rounded-xl bg-white border border-emerald-200 text-xs font-semibold"
                    >
                      <option value="">-- Pilih Kurir Aktif --</option>
                      {kurirs.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.nama} ({k.no_hp})
                        </option>
                      ))}
                    </select>
                    <button
                      disabled={!assignKurirId || busyId === selectedOrder.id}
                      onClick={() =>
                        updateOrder(selectedOrder.id, {
                          kurir_id: assignKurirId,
                          catatan_admin: adminNote,
                        })
                      }
                      className="px-4 h-10 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Truck className="w-3.5 h-3.5" /> Assign
                    </button>
                  </div>
                </div>

                {/* Cancel & Release Stock */}
                <button
                  disabled={busyId === selectedOrder.id}
                  onClick={() => {
                    if (
                      confirm(
                        "Batalkan pesanan ini? Stok reservasi akan dilepaskan & refund otomatis dibuat jika sudah PAID."
                      )
                    ) {
                      updateOrder(selectedOrder.id, {
                        status_pesanan: "DIBATALKAN",
                        catatan: adminNote || "Dibatalkan oleh admin",
                      });
                    }
                  }}
                  className="w-full py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5" /> Batalkan Pesanan (+ Release Stok & Refund)
                </button>
              </div>
            )}

            {/* Admin Note */}
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Catatan Admin
              </label>
              <input
                type="text"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Catatan internal atau alasan perubahan status..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            {/* Items */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-slate-900">Item Pesanan</p>
              <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {selectedOrder.item.map((it) => (
                  <div
                    key={it.id}
                    className="p-3 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-slate-800">
                      {it.nama_produk_snapshot}
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatRp(it.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-sm font-extrabold pt-2">
                <span>Total Akhir</span>
                <span className="font-mono text-emerald-700">
                  {formatRp(selectedOrder.total_akhir)}
                </span>
              </div>
            </div>

            {/* Address */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-bold text-slate-900">Alamat Tujuan</p>
              <p className="text-slate-600">
                {selectedOrder.alamat.detail_alamat}, {selectedOrder.alamat.kecamatan},{" "}
                {selectedOrder.alamat.kota}
              </p>
              {selectedOrder.jarak_km && (
                <p className="text-slate-500">Jarak: {selectedOrder.jarak_km} km</p>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
