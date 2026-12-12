"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Loader2, X } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateId } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface UserRow {
  id: string;
  nama: string;
  no_hp: string;
  email: string | null;
  role: "CUSTOMER" | "ADMIN" | "KURIR";
  aktif: boolean;
  terakhir_login: string | null;
  dibuat_pada: string;
  _count: { pesanan: number; pengiriman: number };
}

export default function AdminUsersPage() {
  const { toast } = useApp();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama: "",
    no_hp: "",
    email: "",
    password: "",
    role: "KURIR" as "CUSTOMER" | "ADMIN" | "KURIR",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = roleFilter === "ALL" ? "" : `?role=${roleFilter}`;
      const res = await fetch(`/api/admin/users${q}`, { cache: "no-store" });
      if (res.ok) setUsers((await res.json()).data || []);
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, email: form.email || null }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal menambah user", "error");
        return;
      }
      toast("Pengguna baru berhasil ditambahkan", "success");
      setShowModal(false);
      setForm({ nama: "", no_hp: "", email: "", password: "", role: "KURIR" });
      load();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: UserRow) => {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aktif: !u.aktif }),
    });
    if (res.ok) {
      toast(`Status akun ${u.nama} diperbarui`, "success");
      load();
    }
  };

  return (
    <AdminShell
      title="Pengguna & Armada Kurir"
      subtitle="Kelola akun Customer, Kurir pengiriman, dan Administrator"
      actions={
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Tambah Kurir / Admin
        </button>
      }
    >
      <div className="flex gap-2">
        {["ALL", "CUSTOMER", "KURIR", "ADMIN"].map((r) => (
          <button
            key={r}
            onClick={() => setRoleFilter(r)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
              roleFilter === r
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Nama & Kontak</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Aktivitas</th>
                  <th className="px-4 py-3">Terakhir Login</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{u.nama}</p>
                      <p className="text-[11px] text-slate-500">
                        {u.no_hp} {u.email ? `• ${u.email}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          u.role === "ADMIN"
                            ? "bg-slate-900 text-white"
                            : u.role === "KURIR"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {u.role === "KURIR"
                        ? `${u._count.pengiriman} antar`
                        : `${u._count.pesanan} order`}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateId(u.terakhir_login)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleActive(u)}
                        className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                          u.aktif
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-rose-100 text-rose-700 hover:bg-rose-200"
                        }`}
                      >
                        {u.aktif ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowModal(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <form
            onSubmit={createUser}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base">Tambah Pengguna Baru</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 rounded-xl bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600">Nama Lengkap</label>
                <input
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">No HP / WhatsApp</label>
                <input
                  required
                  value={form.no_hp}
                  onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
                  placeholder="628..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Email (Opsional)</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Role</label>
                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      role: e.target.value as "CUSTOMER" | "ADMIN" | "KURIR",
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                >
                  <option value="KURIR">KURIR</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="CUSTOMER">CUSTOMER</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              {saving ? "Menyimpan..." : "Buat Akun"}
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
