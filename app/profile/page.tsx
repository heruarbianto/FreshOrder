"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  Plus,
  Trash2,
  Star,
  LogOut,
  Save,
  Crosshair,
  ShieldCheck,
  Truck,
  Loader2,
  X,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { useApp } from "@/components/AppProvider";
import { formatRp } from "@/components/ui/Badges";

interface SavedAddress {
  id: string;
  label: string;
  nama_penerima: string;
  no_hp_penerima: string;
  provinsi: string;
  kota: string;
  kecamatan: string;
  kelurahan: string;
  kode_pos: string;
  detail_alamat: string;
  catatan: string | null;
  latitude: number;
  longitude: number;
  default_alamat: boolean;
  shipping?: {
    allowed: boolean;
    jarak_km: number;
    biaya_pengiriman: number;
    reason?: string;
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loadingUser, refreshAuth, logout, toast } = useApp();

  const [nama, setNama] = useState("");
  const [noHp, setNoHp] = useState("");
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddr, setLoadingAddr] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Address Form
  const [addrForm, setAddrForm] = useState({
    label: "Rumah",
    nama_penerima: "",
    no_hp_penerima: "",
    provinsi: "DKI Jakarta",
    kota: "Jakarta Pusat",
    kecamatan: "Menteng",
    kelurahan: "Menteng",
    kode_pos: "10310",
    detail_alamat: "",
    catatan: "",
    latitude: -6.2015,
    longitude: 106.8421,
    default_alamat: true,
  });
  const [savingAddr, setSavingAddr] = useState(false);

  const loadAddresses = async () => {
    setLoadingAddr(true);
    try {
      const res = await fetch("/api/addresses");
      if (res.ok) {
        const json = await res.json();
        setAddresses(json.data || []);
      }
    } finally {
      setLoadingAddr(false);
    }
  };

  useEffect(() => {
    if (!loadingUser && !user) {
      router.push("/login");
      return;
    }
    if (user) {
      setNama(user.nama);
      setNoHp(user.no_hp);
      setEmail(user.email || "");
      setAddrForm((prev) => ({
        ...prev,
        nama_penerima: user.nama,
        no_hp_penerima: user.no_hp,
      }));
      loadAddresses();
    }
  }, [user, loadingUser, router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama, no_hp: noHp, email: email || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal update profil", "error");
        return;
      }
      await refreshAuth();
      toast("Profil berhasil diperbarui", "success");
    } finally {
      setSavingProfile(false);
    }
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      toast("Browser Anda tidak mendukung GPS", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAddrForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        toast("Koordinat GPS berhasil diambil!", "success");
      },
      () => {
        toast("Izin GPS ditolak. Anda bisa mengisi koordinat secara manual.", "info");
      }
    );
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddr(true);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...addrForm,
          latitude: Number(addrForm.latitude),
          longitude: Number(addrForm.longitude),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal menyimpan alamat", "error");
        return;
      }
      toast("Alamat baru berhasil disimpan!", "success");
      setShowAddModal(false);
      await loadAddresses();
    } finally {
      setSavingAddr(false);
    }
  };

  const setDefaultAddress = async (id: string) => {
    const res = await fetch(`/api/addresses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ default_alamat: true }),
    });
    if (res.ok) {
      toast("Alamat utama diperbarui", "success");
      loadAddresses();
    }
  };

  const deleteAddress = async (id: string) => {
    const res = await fetch(`/api/addresses/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      toast(json.message || "Tidak dapat menghapus alamat", "error");
      return;
    }
    toast("Alamat dihapus", "info");
    loadAddresses();
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  if (loadingUser || !user) {
    return (
      <CustomerShell>
        <div className="max-w-3xl mx-auto px-4 py-16 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell>
      <div className="max-w-3xl mx-auto px-4 pt-5 space-y-6">
        {/* Header Card */}
        <div className="bg-gradient-to-br from-emerald-700 to-teal-700 rounded-3xl p-5 sm:p-6 text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-extrabold">
              {user.nama.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold">{user.nama}</h1>
              <p className="text-xs text-emerald-100">
                {user.email || user.no_hp} •{" "}
                <span className="uppercase font-bold bg-white/20 px-2 py-0.5 rounded-full">
                  {user.role}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-900 text-xs font-bold flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Admin Panel
              </Link>
            )}
            {(user.role === "KURIR" || user.role === "ADMIN") && (
              <Link
                href="/kurir"
                className="px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold flex items-center gap-1.5"
              >
                <Truck className="w-4 h-4" />
                Portal Kurir
              </Link>
            )}
            <button
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-rose-500/80 hover:bg-rose-600 text-xs font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" /> Keluar
            </button>
          </div>
        </div>

        {/* Profile Form */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Informasi Profil</h2>
          <form onSubmit={handleSaveProfile} className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">Nama Lengkap</label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">Nomor WhatsApp</label>
              <input
                type="text"
                required
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-2"
              >
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Simpan Profil
              </button>
            </div>
          </form>
        </section>

        {/* Saved Addresses */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Alamat Pengiriman</h2>
              <p className="text-xs text-slate-500">
                Jarak & estimasi ongkir dihitung otomatis dari titik GPS toko
              </p>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Tambah Alamat
            </button>
          </div>

          {loadingAddr ? (
            <div className="py-8 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
            </div>
          ) : addresses.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center space-y-2">
              <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">Belum ada alamat tersimpan</p>
              <p className="text-xs text-slate-500">
                Tambahkan alamat rumah/kantor agar proses checkout lebih cepat.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    addr.default_alamat
                      ? "border-emerald-400 bg-emerald-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900">
                          {addr.label}
                        </span>
                        {addr.default_alamat && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                            Utama
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-700">
                        {addr.nama_penerima} • {addr.no_hp_penerima}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {addr.detail_alamat}, Kel. {addr.kelurahan}, Kec. {addr.kecamatan},{" "}
                        {addr.kota}, {addr.provinsi} {addr.kode_pos}
                      </p>
                      {addr.shipping && (
                        <div className="pt-1 flex items-center gap-2 text-xs">
                          {addr.shipping.allowed ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Jarak {addr.shipping.jarak_km} km • Ongkir{" "}
                              {formatRp(addr.shipping.biaya_pengiriman)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {addr.shipping.reason}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!addr.default_alamat && (
                        <button
                          onClick={() => setDefaultAddress(addr.id)}
                          title="Jadikan Alamat Utama"
                          className="p-2 rounded-xl border border-slate-200 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700"
                        >
                          <Star className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => deleteAddress(addr.id)}
                        title="Hapus Alamat"
                        className="p-2 rounded-xl border border-slate-200 hover:bg-rose-50 text-slate-500 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Address Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: "100%", opacity: 0.7 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-slate-900">Tambah Alamat Baru</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 rounded-full bg-slate-100 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddAddress} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600">Label</label>
                    <input
                      required
                      value={addrForm.label}
                      onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                      placeholder="Rumah / Kantor"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">Kode Pos</label>
                    <input
                      required
                      value={addrForm.kode_pos}
                      onChange={(e) => setAddrForm({ ...addrForm, kode_pos: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600">Nama Penerima</label>
                    <input
                      required
                      value={addrForm.nama_penerima}
                      onChange={(e) =>
                        setAddrForm({ ...addrForm, nama_penerima: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">No HP Penerima</label>
                    <input
                      required
                      value={addrForm.no_hp_penerima}
                      onChange={(e) =>
                        setAddrForm({ ...addrForm, no_hp_penerima: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600">Provinsi</label>
                    <input
                      required
                      value={addrForm.provinsi}
                      onChange={(e) => setAddrForm({ ...addrForm, provinsi: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">Kota / Kabupaten</label>
                    <input
                      required
                      value={addrForm.kota}
                      onChange={(e) => setAddrForm({ ...addrForm, kota: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600">Kecamatan</label>
                    <input
                      required
                      value={addrForm.kecamatan}
                      onChange={(e) => setAddrForm({ ...addrForm, kecamatan: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">Kelurahan</label>
                    <input
                      required
                      value={addrForm.kelurahan}
                      onChange={(e) => setAddrForm({ ...addrForm, kelurahan: e.target.value })}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-600">Detail Alamat Lengkap</label>
                  <textarea
                    required
                    rows={2}
                    value={addrForm.detail_alamat}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, detail_alamat: e.target.value })
                    }
                    placeholder="Nama jalan, nomor rumah, RT/RW, patokan..."
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900">
                      Titik GPS (Untuk Hitung Ongkir)
                    </span>
                    <button
                      type="button"
                      onClick={detectGps}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Crosshair className="w-3.5 h-3.5" /> Deteksi GPS
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="any"
                      required
                      value={addrForm.latitude}
                      onChange={(e) =>
                        setAddrForm({ ...addrForm, latitude: Number(e.target.value) })
                      }
                      placeholder="Latitude"
                      className="h-9 px-2.5 rounded-lg bg-white border border-emerald-200 text-xs font-mono"
                    />
                    <input
                      type="number"
                      step="any"
                      required
                      value={addrForm.longitude}
                      onChange={(e) =>
                        setAddrForm({ ...addrForm, longitude: Number(e.target.value) })
                      }
                      placeholder="Longitude"
                      className="h-9 px-2.5 rounded-lg bg-white border border-emerald-200 text-xs font-mono"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingAddr}
                  className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  {savingAddr ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan Alamat"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </CustomerShell>
  );
}
