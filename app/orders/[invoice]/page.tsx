"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Truck,
  Phone,
  CreditCard,
  XCircle,
  Loader2,
  Camera,
  ShieldCheck,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { StatusBadge, formatRp, formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

const ORDER_STEPS = [
  { key: "PENDING", label: "Dibuat" },
  { key: "DIKONFIRMASI", label: "Dikonfirmasi" },
  { key: "DIBELANJAKAN", label: "Dibelanjakan" },
  { key: "DIKEMAS", label: "Dikemas" },
  { key: "DIANTAR", label: "Diantar" },
  { key: "SELESAI", label: "Selesai" },
];

interface FullOrder {
  id: string;
  nomor_invoice: string;
  metode_pembayaran: "COD" | "PAYMENT_GATEWAY";
  status_pembayaran: string;
  status_pesanan: string;
  tipe_jadwal: string;
  tanggal_custom: string | null;
  jarak_km: number | null;
  subtotal: number;
  biaya_pengiriman: number;
  biaya_layanan: number;
  biaya_aplikasi: number;
  diskon: number;
  total_akhir: number;
  catatan_customer: string | null;
  catatan_admin: string | null;
  dibuat_pada: string;
  alamat: {
    label: string;
    nama_penerima: string;
    no_hp_penerima: string;
    detail_alamat: string;
    kecamatan: string;
    kota: string;
  };
  slot_pengiriman: { nama: string; jam_mulai: string; jam_selesai: string } | null;
  kurir: { nama: string; no_hp: string } | null;
  item: {
    id: string;
    nama_produk_snapshot: string;
    tipe_pembelian: "FIXED" | "WEIGHT";
    qty: number | null;
    nominal: number | null;
    qty_nominal: number | null;
    harga_jual: number;
    subtotal: number;
    catatan: string | null;
  }[];
  pembayaran: {
    id: string;
    provider: string;
    channel_pembayaran: string | null;
    status_pembayaran: string;
    total_kotor: number;
    biaya_admin: number;
    refund: { id: string; jumlah_refund: number; status_refund: string; alasan: string }[];
  }[];
  pengiriman: {
    id: string;
    status_pengiriman: string;
    mulai_pada: string | null;
    sampai_pada: string | null;
    foto_bukti: string | null;
    catatan: string | null;
  }[];
  verifikasi_cod: {
    id: string;
    foto_rumah: string | null;
    url_video_selfie: string | null;
    latitude: number;
    longitude: number;
    diverifikasi_pada: string;
  }[];
  log_status: {
    id: string;
    status: string;
    catatan: string | null;
    dibuat_pada: string;
    user: { nama: string; role: string };
  }[];
}

export default function OrderDetailPage() {
  const params = useParams();
  const invoice = String(params.invoice || "");
  const { toast } = useApp();

  const [order, setOrder] = useState<FullOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [canceling, setCanceling] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${invoice}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setOrder(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [invoice]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancelOrder = async () => {
    if (!confirm("Batalkan pesanan ini? Stok yang direservasi akan dilepaskan.")) return;
    setCanceling(true);
    try {
      const res = await fetch(`/api/orders/${invoice}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alasan: "Dibatalkan oleh pelanggan" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal membatalkan pesanan", "error");
        return;
      }
      toast("Pesanan dibatalkan & stok reservasi dilepaskan", "info");
      await loadOrder();
    } finally {
      setCanceling(false);
    }
  };

  if (loading) {
    return (
      <CustomerShell>
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
        </div>
      </CustomerShell>
    );
  }

  if (!order) {
    return (
      <CustomerShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-2">
          <h1 className="font-extrabold text-xl">Pesanan tidak ditemukan</h1>
          <Link href="/orders" className="text-emerald-700 font-bold text-sm hover:underline">
            Kembali ke Daftar Pesanan
          </Link>
        </div>
      </CustomerShell>
    );
  }

  const currentIdx = ORDER_STEPS.findIndex((s) => s.key === order.status_pesanan);
  const isCanceled = order.status_pesanan === "DIBATALKAN";
  const latestDelivery = order.pengiriman[0];
  const latestCod = order.verifikasi_cod[0];
  const latestPay = order.pembayaran[0];

  return (
    <CustomerShell>
      <div className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/orders"
              className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="font-mono font-extrabold text-lg text-slate-900">
                {order.nomor_invoice}
              </h1>
              <p className="text-xs text-slate-500">{formatDateId(order.dibuat_pada)}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusBadge type="payment" value={order.status_pembayaran} />
            <StatusBadge type="order" value={order.status_pesanan} />
          </div>
        </div>

        {/* Visual Step Progress */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4">
          {isCanceled ? (
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
              <XCircle className="w-7 h-7 shrink-0 text-rose-600" />
              <div>
                <p className="font-extrabold text-sm">Pesanan Dibatalkan</p>
                <p className="text-xs">
                  Stok reservasi telah dilepaskan.{" "}
                  {latestPay?.refund?.[0]
                    ? `Status Refund: ${latestPay.refund[0].status_refund} (${formatRp(latestPay.refund[0].jumlah_refund)})`
                    : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-6 gap-1.5 relative">
              {ORDER_STEPS.map((step, i) => {
                const done = i <= currentIdx;
                const isCurrent = i === currentIdx;
                return (
                  <div key={step.key} className="flex flex-col items-center text-center gap-1.5">
                    <motion.div
                      initial={false}
                      animate={{ scale: isCurrent ? 1.1 : 1 }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                        done
                          ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                    </motion.div>
                    <span
                      className={`text-[10px] sm:text-xs font-bold leading-tight ${
                        done ? "text-emerald-800" : "text-slate-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2 pt-2">
            {order.metode_pembayaran === "PAYMENT_GATEWAY" &&
              order.status_pembayaran === "PENDING" &&
              !isCanceled && (
                <Link
                  href={`/payment/${order.nomor_invoice}`}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <CreditCard className="w-4 h-4" /> Lanjutkan Pembayaran
                </Link>
              )}

            {order.status_pesanan === "PENDING" && (
              <button
                type="button"
                disabled={canceling}
                onClick={handleCancelOrder}
                className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold"
              >
                {canceling ? "Membatalkan..." : "Batalkan Pesanan"}
              </button>
            )}
          </div>
        </section>

        {/* Kurir & Delivery Info */}
        {(order.kurir || latestDelivery) && (
          <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-600" /> Informasi Pengiriman
              </h2>
              {latestDelivery && (
                <StatusBadge type="delivery" value={latestDelivery.status_pengiriman} />
              )}
            </div>
            {order.kurir && (
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200">
                <div>
                  <p className="text-xs text-slate-500">Kurir Pengantar</p>
                  <p className="font-extrabold text-sm text-slate-900">{order.kurir.nama}</p>
                  <p className="text-xs font-mono text-slate-600">{order.kurir.no_hp}</p>
                </div>
                <a
                  href={`https://wa.me/${order.kurir.no_hp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" /> Hubungi
                </a>
              </div>
            )}

            {latestDelivery?.foto_bukti && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-600 flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5" /> Bukti Pengiriman
                </p>
                <img
                  src={latestDelivery.foto_bukti}
                  alt="Bukti Pengiriman"
                  className="w-48 h-36 object-cover rounded-2xl border border-slate-200"
                />
              </div>
            )}

            {latestCod && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <p className="font-extrabold text-emerald-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Verifikasi COD Tercatat
                </p>
                <p className="text-slate-600 font-mono">
                  GPS: {latestCod.latitude}, {latestCod.longitude} •{" "}
                  {formatDateId(latestCod.diverifikasi_pada)}
                </p>
                {latestCod.foto_rumah && (
                  <img
                    src={latestCod.foto_rumah}
                    alt="Foto Rumah COD"
                    className="w-40 h-28 object-cover rounded-xl border border-slate-200"
                  />
                )}
              </div>
            )}
          </section>
        )}

        {/* Address & Schedule */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 grid sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-600" /> Alamat Pengiriman
            </p>
            <p className="font-bold text-slate-700">
              {order.alamat.label} • {order.alamat.nama_penerima}
            </p>
            <p className="text-slate-600 leading-relaxed">
              {order.alamat.detail_alamat}, {order.alamat.kecamatan}, {order.alamat.kota}
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-600" /> Jadwal & Metode
            </p>
            <p className="text-slate-700 font-semibold">
              {order.tipe_jadwal === "SLOT_JADWAL" && order.slot_pengiriman
                ? `Slot: ${order.slot_pengiriman.nama}`
                : order.tipe_jadwal === "CUSTOM"
                ? `Custom: ${formatDateId(order.tanggal_custom)}`
                : "Kirim Kapan Saja (Secepatnya)"}
            </p>
            <p className="text-slate-500">
              Pembayaran: <strong>{order.metode_pembayaran}</strong>{" "}
              {order.jarak_km ? `• Jarak ${order.jarak_km} km` : ""}
            </p>
          </div>
        </section>

        {/* Items & Totals */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4">
          <h2 className="font-extrabold text-sm text-slate-900">Daftar Produk</h2>
          <div className="divide-y divide-slate-100">
            {order.item.map((it) => (
              <div key={it.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-bold text-slate-900">{it.nama_produk_snapshot}</p>
                  <p className="text-xs text-slate-500">
                    {it.tipe_pembelian === "FIXED"
                      ? `${it.qty} unit × ${formatRp(it.harga_jual)}`
                      : it.nominal
                      ? `Nominal ${formatRp(it.nominal)} × ${it.qty_nominal}`
                      : `${it.qty} gram (${formatRp(it.harga_jual)}/kg)`}
                  </p>
                  {it.catatan && (
                    <p className="text-[11px] text-slate-400 italic">Catatan: {it.catatan}</p>
                  )}
                </div>
                <p className="font-mono font-bold text-slate-900 shrink-0">
                  {formatRp(it.subtotal)}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Produk</span>
              <span className="font-mono">{formatRp(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Ongkos Kirim</span>
              <span className="font-mono">{formatRp(order.biaya_pengiriman)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Biaya Layanan + Aplikasi</span>
              <span className="font-mono">
                {formatRp(order.biaya_layanan + order.biaya_aplikasi)}
              </span>
            </div>
            {order.diskon > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Diskon Voucher</span>
                <span className="font-mono">- {formatRp(order.diskon)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-100 flex justify-between text-base font-extrabold text-slate-900">
              <span>Total Akhir</span>
              <span className="font-mono text-emerald-700">{formatRp(order.total_akhir)}</span>
            </div>
          </div>
        </section>

        {/* Log Status Timeline */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
          <h2 className="font-extrabold text-sm text-slate-900">Riwayat Aktivitas Pesanan</h2>
          <div className="space-y-3 border-l-2 border-emerald-200 pl-4 ml-1.5">
            {order.log_status.map((log) => (
              <div key={log.id} className="relative">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute -left-[21px] top-1.5 ring-4 ring-white" />
                <p className="text-xs font-extrabold text-slate-900">{log.status}</p>
                {log.catatan && <p className="text-xs text-slate-600">{log.catatan}</p>}
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {formatDateId(log.dibuat_pada)} • oleh {log.user.nama} ({log.user.role})
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </CustomerShell>
  );
}
