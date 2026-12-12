"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  QrCode,
  Banknote,
  ShieldAlert,
  Loader2,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { StatusBadge, formatRp, formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface OrderDetail {
  id: string;
  nomor_invoice: string;
  metode_pembayaran: "COD" | "PAYMENT_GATEWAY";
  status_pembayaran: string;
  status_pesanan: string;
  total_akhir: number;
  pembayaran: {
    id: string;
    provider: string;
    channel_pembayaran: string | null;
    kode_pembayaran: string | null;
    external_id: string | null;
    total_kotor: number;
    biaya_admin: number;
    total_bersih: number;
    qr_string: string | null;
    expired_pada: string | null;
    dibayar_pada: string | null;
    status_pembayaran: string;
    metode_pembayaran: { nama: string; kode: string };
    callback: {
      id: string;
      provider: string;
      valid: boolean;
      diterima_pada: string;
      tipe_callback: string;
    }[];
  }[];
}

export default function PaymentPage() {
  const params = useParams();
  const invoice = String(params.invoice || "");
  const { toast } = useApp();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState<string | null>(null);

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

  const triggerSimulation = async (
    status: "PAID" | "FAILED" | "EXPIRED",
    invalidSignature = false
  ) => {
    setSimulating(invalidSignature ? "INVALID" : status);
    try {
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoice, status, invalidSignature }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Callback ditolak", "error");
      } else {
        toast(json.message || "Status pembayaran diperbarui", "success");
      }
      await loadOrder();
    } finally {
      setSimulating(null);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    toast("Kode pembayaran berhasil disalin", "success");
  };

  if (loading) {
    return (
      <CustomerShell>
        <div className="max-w-xl mx-auto px-4 py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
        </div>
      </CustomerShell>
    );
  }

  if (!order) {
    return (
      <CustomerShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
          <h1 className="text-xl font-extrabold">Pesanan Tidak Ditemukan</h1>
          <Link href="/orders" className="text-emerald-700 font-bold hover:underline">
            Kembali ke Daftar Pesanan
          </Link>
        </div>
      </CustomerShell>
    );
  }

  const pay = order.pembayaran[0];
  const isPaid = order.status_pembayaran === "PAID";
  const isFailed =
    order.status_pembayaran === "FAILED" ||
    order.status_pembayaran === "EXPIRED" ||
    order.status_pembayaran === "CANCELED";

  return (
    <CustomerShell>
      <div className="max-w-2xl mx-auto px-4 pt-6 space-y-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden"
        >
          {/* Top Status Header */}
          <div
            className={`p-6 text-white ${
              isPaid
                ? "bg-gradient-to-br from-emerald-600 to-teal-700"
                : isFailed
                ? "bg-gradient-to-br from-rose-600 to-red-700"
                : order.metode_pembayaran === "COD"
                ? "bg-gradient-to-br from-amber-500 to-orange-600"
                : "bg-gradient-to-br from-slate-900 to-emerald-950"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono opacity-85">{order.nomor_invoice}</span>
              <StatusBadge type="payment" value={order.status_pembayaran} />
            </div>

            <div className="mt-4 flex items-center gap-3">
              {isPaid ? (
                <CheckCircle2 className="w-10 h-10 text-emerald-200 shrink-0" />
              ) : isFailed ? (
                <XCircle className="w-10 h-10 text-rose-200 shrink-0" />
              ) : order.metode_pembayaran === "COD" ? (
                <Banknote className="w-10 h-10 text-amber-100 shrink-0" />
              ) : (
                <Clock className="w-10 h-10 text-emerald-300 shrink-0" />
              )}
              <div>
                <h1 className="text-xl font-extrabold">
                  {isPaid
                    ? "Pembayaran Lunas!"
                    : isFailed
                    ? `Pembayaran ${order.status_pembayaran}`
                    : order.metode_pembayaran === "COD"
                    ? "Pesanan COD Berhasil Dibuat"
                    : "Selesaikan Pembayaran Anda"}
                </h1>
                <p className="text-xs opacity-90 mt-0.5">
                  {isPaid
                    ? "Pesanan otomatis DIKONFIRMASI dan segera diproses oleh tim kami."
                    : isFailed
                    ? "Pesanan dibatalkan dan stok reservasi telah dikembalikan."
                    : order.metode_pembayaran === "COD"
                    ? "Status UNPAID — Siapkan uang tunai saat kurir tiba & lakukan verifikasi COD."
                    : `Bayar sebelum ${formatDateId(pay?.expired_pada)}`}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Total Box */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-semibold">Total Pembayaran</p>
                <p className="text-2xl font-extrabold font-mono text-slate-900">
                  {formatRp(pay?.total_kotor ?? order.total_akhir)}
                </p>
                {pay && pay.biaya_admin > 0 && (
                  <p className="text-[11px] text-slate-400">
                    Termasuk biaya admin {formatRp(pay.biaya_admin)}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-emerald-700">
                  {pay?.metode_pembayaran?.nama || order.metode_pembayaran}
                </p>
                <p className="text-[11px] text-slate-400 font-mono">{pay?.provider}</p>
              </div>
            </div>

            {/* Payment Gateway Instructions */}
            {order.metode_pembayaran === "PAYMENT_GATEWAY" && !isPaid && !isFailed && pay && (
              <div className="space-y-4">
                {pay.qr_string && (
                  <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex flex-col items-center gap-3 text-center">
                    <div className="w-44 h-44 bg-white rounded-2xl p-4 shadow-sm border border-emerald-100 flex flex-col items-center justify-center">
                      <QrCode className="w-28 h-28 text-slate-900" strokeWidth={1.5} />
                      <span className="text-[10px] font-mono text-slate-400 mt-1">
                        QRIS FRESHORDER
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 max-w-xs">
                      Scan kode QRIS di atas menggunakan aplikasi e-wallet atau mobile banking Anda.
                    </p>
                  </div>
                )}

                {pay.kode_pembayaran && (
                  <div className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 font-semibold">
                        Nomor Virtual Account / Kode Bayar
                      </p>
                      <p className="text-lg font-extrabold font-mono text-slate-900 tracking-wide">
                        {pay.kode_pembayaran}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyCode(pay.kode_pembayaran!)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Copy className="w-4 h-4" /> Salin
                    </button>
                  </div>
                )}

                {/* Realistic Webhook Callback Simulator (exact Payment Flow.svg testbed) */}
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider">
                        Simulasi Callback Payment Gateway
                      </p>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Mengirim webhook bertanda tangan HMAC ke{" "}
                        <code className="text-emerald-300">/api/payments/callback</code>
                      </p>
                    </div>
                    <RefreshCw className="w-4 h-4 text-slate-400" />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={simulating !== null}
                      onClick={() => triggerSimulation("PAID")}
                      className="h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
                    >
                      {simulating === "PAID" ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Bayar Sukses (PAID)
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={simulating !== null}
                      onClick={() => triggerSimulation("FAILED")}
                      className="h-11 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      {simulating === "FAILED" ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" /> Simulasi Gagal (FAILED)
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={simulating !== null}
                      onClick={() => triggerSimulation("EXPIRED")}
                      className="h-10 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 font-bold text-xs"
                    >
                      Simulasi Expired
                    </button>
                    <button
                      type="button"
                      disabled={simulating !== null}
                      onClick={() => triggerSimulation("PAID", true)}
                      className="h-10 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 text-amber-300 font-bold text-xs flex items-center justify-center gap-1"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" /> Test Signature Invalid
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* COD Note */}
            {order.metode_pembayaran === "COD" && !isPaid && !isFailed && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5 leading-relaxed">
                <p className="font-extrabold">Alur Pembayaran COD:</p>
                <p>
                  1. Admin akan mengonfirmasi, membelanjakan, dan mengemas pesanan Anda.
                </p>
                <p>
                  2. Kurir akan mengantar pesanan ke alamat tujuan.
                </p>
                <p>
                  3. Saat kurir sampai, kurir akan melakukan <strong>Verifikasi COD</strong>{" "}
                  (GPS + Foto Rumah / Video Selfie) serta menerima pembayaran tunai.
                </p>
              </div>
            )}

            {/* Callback Audit Log Preview */}
            {pay?.callback && pay.callback.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-600">Log Callback Provider</p>
                <div className="space-y-1.5">
                  {pay.callback.map((cb) => (
                    <div
                      key={cb.id}
                      className="text-xs px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                    >
                      <span>
                        <strong>{cb.provider}</strong> • {cb.tipe_callback}
                      </span>
                      <span
                        className={`font-bold ${
                          cb.valid ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {cb.valid ? "Signature Valid" : "Signature Invalid"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <Link
                href={`/orders/${order.nomor_invoice}`}
                className="flex-1 h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                Lacak Status Pesanan <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/"
                className="h-12 px-5 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm flex items-center justify-center"
              >
                Kembali Belanja
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </CustomerShell>
  );
}
