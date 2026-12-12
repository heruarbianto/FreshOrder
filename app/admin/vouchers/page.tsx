"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Loader2, X, TicketPercent } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatRp, formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface VoucherRow {
  id: string;
  kode: string;
  jenis: "PERSEN" | "NOMINAL";
  nilai: number;
  minimum_belanja: number | null;
  maksimal_diskon: number | null;
  batas_penggunaan: number | null;
  total_digunakan: number;
  expired_pada: string | null;
  aktif: boolean;
}

export default function AdminVouchersPage() {
  const { toast } = useApp();
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    kode: "",
    jenis: "PERSEN" as "PERSEN" | "NOMINAL",
    nilai: 10,
    minimum_belanja: 50000,
    maksimal_diskon: 15000,
    batas_penggunaan: 100,
    expired_pada: "",
    aktif: true,
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/vouchers", { cache: "no-store" });
      if (res.ok) setVouchers((await res.json()).data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          nilai: Number(form.nilai),
          minimum_belanja: form.minimum_belanja ? Number(form.minimum_belanja) : null,
          maksimal_diskon:
            form.jenis === "PERSEN" && form.maksimal_diskon
              ? Number(form.maksimal_diskon)
              : null,
          batas_penggunaan: form.batas_penggunaan ? Number(form.batas_penggunaan) : null,
          expired_pada: form.expired_pada || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal membuat voucher", "error");
        return;
      }
      toast("Voucher berhasil dibuat!", "success");
      setShowModal(false);
      setForm({
        kode: "",
        jenis: "PERSEN",
        nilai: 10,
        minimum_belanja: 50000,
        maksimal_diskon: 15000,
        batas_penggunaan: 100,
        expired_pada: "",
        aktif: true,
      });
      load();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (v: VoucherRow) => {
    const res = await fetch(`/api/admin/vouchers/${v.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aktif: !v.aktif }),
    });
    if (res.ok) {
      toast("Status voucher diperbarui", "success");
      load();
    }
  };

  const removeVoucher = async (id: string) => {
    if (!confirm("Hapus voucher ini?")) return;
    const res = await fetch(`/api/admin/vouchers/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Voucher dihapus", "info");
      load();
    }
  };

  return (
    <AdminShell
      title="Voucher & Promo"
      subtitle="Buat dan kelola kode voucher diskon persen maupun potongan nominal"
      actions={
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Buat Voucher
        </button>
      }
    >
      {loading ? (
        <div className="py-16 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vouchers.map((v) => (
            <div
              key={v.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <TicketPercent className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-mono font-extrabold text-base text-slate-900">
                      {v.kode}
                    </p>
                    <p className="text-xs font-bold text-emerald-700">
                      {v.jenis === "PERSEN"
                        ? `Diskon ${v.nilai}%`
                        : `Potongan ${formatRp(v.nilai)}`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => toggleActive(v)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    v.aktif
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {v.aktif ? "Aktif" : "Nonaktif"}
                </button>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <p>Min. Belanja: {v.minimum_belanja ? formatRp(v.minimum_belanja) : "Tanpa min."}</p>
                {v.maksimal_diskon && <p>Maks. Diskon: {formatRp(v.maksimal_diskon)}</p>}
                <p>
                  Pemakaian: <strong>{v.total_digunakan}</strong> /{" "}
                  {v.batas_penggunaan ?? "∞"}
                </p>
                {v.expired_pada && <p>Berlaku s/d: {formatDateId(v.expired_pada)}</p>}
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => removeVoucher(v.id)}
                  className="text-xs text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowModal(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <form
            onSubmit={createVoucher}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base">Buat Voucher Promo Baru</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 rounded-xl bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="font-bold text-slate-600">Kode Voucher</label>
                <input
                  required
                  value={form.kode}
                  onChange={(e) => setForm({ ...form, kode: e.target.value.toUpperCase() })}
                  placeholder="SEGAR20"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono uppercase"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Jenis</label>
                <select
                  value={form.jenis}
                  onChange={(e) =>
                    setForm({ ...form, jenis: e.target.value as "PERSEN" | "NOMINAL" })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                >
                  <option value="PERSEN">PERSEN (%)</option>
                  <option value="NOMINAL">NOMINAL (Rp)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Nilai Diskon</label>
                <input
                  type="number"
                  required
                  value={form.nilai}
                  onChange={(e) => setForm({ ...form, nilai: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Min. Belanja (Rp)</label>
                <input
                  type="number"
                  value={form.minimum_belanja}
                  onChange={(e) =>
                    setForm({ ...form, minimum_belanja: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Batas Pemakaian</label>
                <input
                  type="number"
                  value={form.batas_penggunaan}
                  onChange={(e) =>
                    setForm({ ...form, batas_penggunaan: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              {form.jenis === "PERSEN" && (
                <div>
                  <label className="font-bold text-slate-600">Maks. Diskon (Rp)</label>
                  <input
                    type="number"
                    value={form.maksimal_diskon}
                    onChange={(e) =>
                      setForm({ ...form, maksimal_diskon: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                  />
                </div>
              )}
              <div>
                <label className="font-bold text-slate-600">Expired (Opsional)</label>
                <input
                  type="date"
                  value={form.expired_pada}
                  onChange={(e) => setForm({ ...form, expired_pada: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              {saving ? "Menyimpan..." : "Simpan Voucher"}
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
