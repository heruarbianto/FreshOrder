"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, ArrowRight, Loader2, CreditCard, ShoppingBag } from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { StatusBadge, formatRp, formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface OrderListItem {
  id: string;
  nomor_invoice: string;
  metode_pembayaran: "COD" | "PAYMENT_GATEWAY";
  status_pembayaran: string;
  status_pesanan: string;
  total_akhir: number;
  dibuat_pada: string;
  item: { id: string; nama_produk_snapshot: string; subtotal: number }[];
}

const FILTER_TABS = [
  { key: "ALL", label: "Semua" },
  { key: "PENDING", label: "Menunggu" },
  { key: "DIKONFIRMASI", label: "Dikonfirmasi" },
  { key: "DIBELANJAKAN", label: "Dibelanjakan" },
  { key: "DIKEMAS", label: "Dikemas" },
  { key: "DIANTAR", label: "Diantar" },
  { key: "SELESAI", label: "Selesai" },
  { key: "DIBATALKAN", label: "Dibatalkan" },
];

export default function OrdersPage() {
  const router = useRouter();
  const { user, loadingUser } = useApp();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!loadingUser && !user) {
      router.push("/login");
      return;
    }
    if (!user) return;

    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/orders?status=${statusFilter}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const json = await res.json();
          setOrders(json.data || []);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user, loadingUser, statusFilter, router]);

  return (
    <CustomerShell>
      <div className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Pesanan Saya</h1>
          <p className="text-xs text-slate-500">
            Pantau riwayat belanja dan status pengantaran secara real-time
          </p>
        </div>

        {/* Status Filter Pills */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setStatusFilter(t.key)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                statusFilter === t.key
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                  : "bg-white text-slate-600 border-slate-200 hover:border-emerald-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-800">Belum ada pesanan</h3>
            <p className="text-xs text-slate-500">
              Pesanan yang Anda buat akan muncul di sini.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-bold"
            >
              <ShoppingBag className="w-4 h-4" /> Mulai Belanja
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <div
                key={o.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 hover:border-emerald-300 transition-all shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <p className="font-mono font-extrabold text-sm text-slate-900">
                      {o.nomor_invoice}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateId(o.dibuat_pada)} • {o.metode_pembayaran}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge type="payment" value={o.status_pembayaran} />
                    <StatusBadge type="order" value={o.status_pesanan} />
                  </div>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  {o.item.slice(0, 3).map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span className="truncate pr-2">• {it.nama_produk_snapshot}</span>
                      <span className="font-mono text-slate-800 shrink-0">
                        {formatRp(it.subtotal)}
                      </span>
                    </div>
                  ))}
                  {o.item.length > 3 && (
                    <p className="text-[11px] text-slate-400">
                      +{o.item.length - 3} item lainnya
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-slate-400">Total Pesanan</p>
                    <p className="font-extrabold font-mono text-base text-emerald-700">
                      {formatRp(o.total_akhir)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {o.metode_pembayaran === "PAYMENT_GATEWAY" &&
                      o.status_pembayaran === "PENDING" &&
                      o.status_pesanan !== "DIBATALKAN" && (
                        <Link
                          href={`/payment/${o.nomor_invoice}`}
                          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> Bayar Sekarang
                        </Link>
                      )}
                    <Link
                      href={`/orders/${o.nomor_invoice}`}
                      className="px-4 py-2 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1"
                    >
                      Detail & Lacak <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </CustomerShell>
  );
}
