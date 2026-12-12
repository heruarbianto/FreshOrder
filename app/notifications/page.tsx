"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { useApp } from "@/components/AppProvider";
import { formatDateId } from "@/components/ui/Badges";

interface NotifItem {
  id: string;
  judul: string;
  isi: string;
  dibaca: boolean;
  dibuat_pada: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const { user, loadingUser, refreshAuth, toast } = useApp();
  const [items, setItems] = useState<NotifItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const json = await res.json();
        setItems(json.data?.notifications || []);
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
    if (user) load();
  }, [user, loadingUser, router]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await load();
    await refreshAuth();
    toast("Semua notifikasi ditandai dibaca", "info");
  };

  return (
    <CustomerShell>
      <div className="max-w-2xl mx-auto px-4 pt-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Notifikasi</h1>
            <p className="text-xs text-slate-500">Update pesanan, pembayaran, & pengiriman</p>
          </div>
          {items.some((i) => !i.dibaca) && (
            <button
              onClick={markAllRead}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100"
            >
              <CheckCheck className="w-4 h-4" /> Tandai Semua Dibaca
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-14 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
            <Bell className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-800">Belum ada notifikasi</h3>
            <p className="text-xs text-slate-500">
              Setiap perubahan status pesanan Anda akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-2xl border transition-all ${
                  n.dibaca
                    ? "bg-white border-slate-200/80"
                    : "bg-emerald-50/60 border-emerald-300 shadow-xs"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.dibaca && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      )}
                      <h3 className="font-bold text-sm text-slate-900">{n.judul}</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.isi}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {formatDateId(n.dibuat_pada)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </CustomerShell>
  );
}
