"use client";

import React from "react";

export function formatRp(val: number | string | null | undefined): string {
  const n = Number(val ?? 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(isNaN(n) ? 0 : n);
}

export function formatDateId(val: string | Date | null | undefined): string {
  if (!val) return "-";
  const d = typeof val === "string" ? new Date(val) : val;
  if (isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

const ORDER_STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Menunggu", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  DIKONFIRMASI: { label: "Dikonfirmasi", cls: "bg-sky-100 text-sky-800 border-sky-200" },
  DIBELANJAKAN: { label: "Dibelanjakan", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  DIKEMAS: { label: "Dikemas", cls: "bg-violet-100 text-violet-800 border-violet-200" },
  DIANTAR: { label: "Diantar", cls: "bg-teal-100 text-teal-800 border-teal-200" },
  SELESAI: { label: "Selesai", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  DIBATALKAN: { label: "Dibatalkan", cls: "bg-rose-100 text-rose-800 border-rose-200" },
};

const PAY_STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  UNPAID: { label: "Belum Bayar (COD)", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  PENDING: { label: "Menunggu Bayar", cls: "bg-orange-50 text-orange-700 border-orange-200" },
  PAID: { label: "Lunas", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  FAILED: { label: "Gagal", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  EXPIRED: { label: "Kadaluarsa", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  REFUNDED: { label: "Direfund", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  CANCELED: { label: "Dibatalkan", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

const DELIVERY_STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  MENUNGGU: { label: "Menunggu Diambil", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  DIANTAR: { label: "Sedang Diantar", cls: "bg-sky-100 text-sky-800 border-sky-200" },
  SAMPAI: { label: "Sampai Lokasi", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  SELESAI: { label: "Selesai", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  GAGAL: { label: "Gagal", cls: "bg-rose-100 text-rose-800 border-rose-200" },
};

export function StatusBadge({
  type,
  value,
}: {
  type: "order" | "payment" | "delivery";
  value: string;
}) {
  const map =
    type === "order"
      ? ORDER_STATUS_STYLE
      : type === "payment"
      ? PAY_STATUS_STYLE
      : DELIVERY_STATUS_STYLE;
  const info = map[value] ?? {
    label: value,
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${info.cls}`}
    >
      {info.label}
    </span>
  );
}
