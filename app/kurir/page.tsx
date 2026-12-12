"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Truck,
  MapPin,
  Phone,
  Navigation,
  PackageCheck,
  Camera,
  Video,
  Crosshair,
  CheckCircle2,
  XCircle,
  Loader2,
  Banknote,
  CreditCard,
  LogOut,
  Home,
  X,
  RefreshCw,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { StatusBadge, formatRp, formatDateId } from "@/components/ui/Badges";

interface DeliveryRecord {
  id: string;
  status_pengiriman: "MENUNGGU" | "DIANTAR" | "SAMPAI" | "SELESAI" | "GAGAL";
  mulai_pada: string | null;
  sampai_pada: string | null;
  foto_bukti: string | null;
  catatan: string | null;
  dibuat_pada: string;
  pesanan: {
    id: string;
    nomor_invoice: string;
    metode_pembayaran: "COD" | "PAYMENT_GATEWAY";
    status_pembayaran: string;
    status_pesanan: string;
    total_akhir: number;
    catatan_customer: string | null;
    user: { nama: string; no_hp: string };
    alamat: {
      label: string;
      nama_penerima: string;
      no_hp_penerima: string;
      detail_alamat: string;
      kecamatan: string;
      kota: string;
      latitude: number;
      longitude: number;
    };
    item: { id: string; nama_produk_snapshot: string; subtotal: number }[];
  };
}

export default function KurirPortalPage() {
  const router = useRouter();
  const { user, loadingUser, logout, toast } = useApp();

  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal state for Completing / COD Verification / Failing a delivery
  const [activeDelivery, setActiveDelivery] = useState<DeliveryRecord | null>(null);
  const [modalMode, setModalMode] = useState<"COMPLETE" | "FAIL">("COMPLETE");

  const [fotoBukti, setFotoBukti] = useState("");
  const [fotoRumah, setFotoRumah] = useState("");
  const [videoSelfie, setVideoSelfie] = useState("");
  const [lat, setLat] = useState<number>(-6.2088);
  const [lng, setLng] = useState<number>(106.8456);
  const [akurasi, setAkurasi] = useState<number>(15);
  const [catatan, setCatatan] = useState("");
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  const loadDeliveries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/kurir/deliveries?status=${statusFilter}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setDeliveries(json.data || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (!loadingUser) {
      if (!user) {
        router.push("/login");
        return;
      }
      if (user.role !== "KURIR" && user.role !== "ADMIN") {
        toast("Halaman ini khusus Kurir & Admin", "error");
        router.push("/");
        return;
      }
      loadDeliveries();
    }
  }, [user, loadingUser, router, toast, loadDeliveries]);

  const performQuickAction = async (
    deliveryId: string,
    action: "AMBIL_ANTAR" | "SAMPAI"
  ) => {
    setBusyId(deliveryId);
    try {
      const res = await fetch(`/api/kurir/deliveries/${deliveryId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal memperbarui status", "error");
        return;
      }
      toast(json.message, "success");
      await loadDeliveries();
    } finally {
      setBusyId(null);
    }
  };

  const openModal = (d: DeliveryRecord, mode: "COMPLETE" | "FAIL") => {
    setActiveDelivery(d);
    setModalMode(mode);
    setFotoBukti("");
    setFotoRumah("");
    setVideoSelfie("");
    setLat(d.pesanan.alamat.latitude);
    setLng(d.pesanan.alamat.longitude);
    setAkurasi(12);
    setCatatan("");

    if (mode === "COMPLETE" && d.pesanan.metode_pembayaran === "COD" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLat(Number(pos.coords.latitude.toFixed(6)));
          setLng(Number(pos.coords.longitude.toFixed(6)));
          setAkurasi(Math.round(pos.coords.accuracy));
        },
        () => {}
      );
    }
  };

  const uploadMedia = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "bukti" | "rumah" | "selfie"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(target);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", target === "bukti" ? "buktiPengiriman" : "verifikasiCod");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal mengunggah file", "error");
        return;
      }
      if (target === "bukti") setFotoBukti(json.data.url);
      if (target === "rumah") setFotoRumah(json.data.url);
      if (target === "selfie") setVideoSelfie(json.data.url);
      toast("File berhasil diunggah!", "success");
    } finally {
      setUploadingField(null);
    }
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      toast("GPS tidak tersedia", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setAkurasi(Math.round(pos.coords.accuracy));
        toast("Lokasi GPS terdeteksi!", "success");
      },
      () => toast("Gagal mendeteksi GPS, gunakan koordinat default", "info")
    );
  };

  const submitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDelivery) return;

    setBusyId(activeDelivery.id);
    try {
      const isCod = activeDelivery.pesanan.metode_pembayaran === "COD";
      const payload: Record<string, unknown> = {
        action: modalMode === "COMPLETE" ? "SELESAI" : "GAGAL",
        foto_bukti: fotoBukti || null,
        catatan: catatan.trim() || null,
      };

      if (modalMode === "COMPLETE" && isCod) {
        payload.cod_verification = {
          foto_rumah: fotoRumah || null,
          url_video_selfie: videoSelfie || null,
          latitude: Number(lat),
          longitude: Number(lng),
          akurasi_gps: Number(akurasi),
          info_device: navigator.userAgent.slice(0, 120),
        };
      }

      const res = await fetch(`/api/kurir/deliveries/${activeDelivery.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal memproses pengiriman", "error");
        return;
      }

      toast(json.message, "success");
      setActiveDelivery(null);
      await loadDeliveries();
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = deliveries.filter((d) =>
    ["MENUNGGU", "DIANTAR", "SAMPAI"].includes(d.status_pengiriman)
  ).length;
  const completedCount = deliveries.filter(
    (d) => d.status_pengiriman === "SELESAI"
  ).length;

  return (
    <div className="min-h-screen bg-[#f4f8f6] pb-12">
      {/* Sticky Kurir Header */}
      <header className="sticky top-0 z-30 bg-teal-900 text-white shadow-md">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/30 flex items-center justify-center">
              <Truck className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm sm:text-base leading-tight">
                Portal Kurir FreshOrder
              </h1>
              <p className="text-[11px] text-teal-200">{user?.nama || "Kurir"}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadDeliveries}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <Link
              href="/"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20"
              title="Beranda Toko"
            >
              <Home className="w-4 h-4" />
            </Link>
            <button
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
              className="p-2 rounded-xl bg-rose-500/30 hover:bg-rose-500/50"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-teal-100 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Tugas Aktif</p>
            <p className="text-2xl font-extrabold font-mono text-teal-700 mt-1">
              {activeCount}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-emerald-100 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Pengiriman Selesai</p>
            <p className="text-2xl font-extrabold font-mono text-emerald-700 mt-1">
              {completedCount}
            </p>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {["ALL", "MENUNGGU", "DIANTAR", "SAMPAI", "SELESAI", "GAGAL"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                statusFilter === st
                  ? "bg-teal-700 text-white border-teal-700"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              {st === "ALL" ? "Semua Tugas" : st}
            </button>
          ))}
        </div>

        {/* Deliveries List */}
        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-teal-600 mx-auto" />
          </div>
        ) : deliveries.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-2">
            <PackageCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-800">Belum ada tugas pengiriman</h3>
            <p className="text-xs text-slate-500">
              Pesanan yang ditugaskan admin kepada Anda akan tampil di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {deliveries.map((d) => {
              const p = d.pesanan;
              const isCod = p.metode_pembayaran === "COD";
              const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${p.alamat.latitude},${p.alamat.longitude}`;

              return (
                <motion.div
                  key={d.id}
                  layout
                  className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <p className="font-mono font-extrabold text-sm text-slate-900">
                        {p.nomor_invoice}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateId(d.dibuat_pada)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          isCod
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {isCod ? (
                          <>
                            <Banknote className="w-3 h-3" /> COD {formatRp(p.total_akhir)}
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-3 h-3" /> LUNAS (PG)
                          </>
                        )}
                      </span>
                      <StatusBadge type="delivery" value={d.status_pengiriman} />
                    </div>
                  </div>

                  {/* Customer & Address */}
                  <div className="space-y-1.5 text-xs">
                    <p className="font-bold text-slate-900 text-sm">
                      {p.alamat.nama_penerima} ({p.alamat.label})
                    </p>
                    <p className="text-slate-600 flex items-start gap-1.5 leading-relaxed">
                      <MapPin className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>
                        {p.alamat.detail_alamat}, {p.alamat.kecamatan}, {p.alamat.kota}
                      </span>
                    </p>
                    {p.catatan_customer && (
                      <p className="p-2.5 rounded-xl bg-amber-50 text-amber-900 text-[11px]">
                        Catatan: {p.catatan_customer}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      {p.item.length} item:{" "}
                      {p.item.map((i) => i.nama_produk_snapshot).join(", ")}
                    </p>
                  </div>

                  {/* Navigation & Contact Shortcuts */}
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="h-10 rounded-xl bg-sky-50 text-sky-800 hover:bg-sky-100 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-4 h-4" /> Buka Google Maps
                    </a>
                    <a
                      href={`https://wa.me/${p.alamat.no_hp_penerima.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="h-10 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Phone className="w-4 h-4" /> WhatsApp Penerima
                    </a>
                  </div>

                  {/* Step-by-Step Kurir Action Buttons (Exact Kurir Delivery Flow) */}
                  {d.status_pengiriman === "MENUNGGU" && (
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => performQuickAction(d.id, "AMBIL_ANTAR")}
                      className="w-full h-12 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md"
                    >
                      {busyId === d.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Truck className="w-4 h-4" /> Ambil Barang & Mulai Antar (DIANTAR)
                        </>
                      )}
                    </button>
                  )}

                  {d.status_pengiriman === "DIANTAR" && (
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => performQuickAction(d.id, "SAMPAI")}
                      className="w-full h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md"
                    >
                      {busyId === d.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <MapPin className="w-4 h-4" /> Konfirmasi Sampai di Lokasi (SAMPAI)
                        </>
                      )}
                    </button>
                  )}

                  {d.status_pengiriman === "SAMPAI" && (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => openModal(d, "COMPLETE")}
                        className="h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {isCod
                          ? "Verifikasi COD & Selesaikan"
                          : "Upload Bukti & Selesaikan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal(d, "FAIL")}
                        className="h-12 rounded-2xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" /> Pengiriman Gagal / Batal
                      </button>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* COD Verification / Upload Delivery Proof / Fail Modal */}
      <AnimatePresence>
        {activeDelivery && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveDelivery(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {modalMode === "FAIL"
                      ? "Tandai Pengiriman Gagal"
                      : activeDelivery.pesanan.metode_pembayaran === "COD"
                      ? "Verifikasi COD & Bukti Terima"
                      : "Upload Bukti Pengiriman"}
                  </h2>
                  <p className="text-xs font-mono text-slate-500">
                    {activeDelivery.pesanan.nomor_invoice}
                  </p>
                </div>
                <button
                  onClick={() => setActiveDelivery(null)}
                  className="p-2 rounded-full bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={submitModal} className="space-y-4">
                {modalMode === "COMPLETE" &&
                  activeDelivery.pesanan.metode_pembayaran === "COD" && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-amber-900">
                          Tagihan COD: {formatRp(activeDelivery.pesanan.total_akhir)}
                        </span>
                        <button
                          type="button"
                          onClick={detectGps}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1"
                        >
                          <Crosshair className="w-3 h-3" /> Update GPS
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <input
                          type="number"
                          step="any"
                          value={lat}
                          onChange={(e) => setLat(Number(e.target.value))}
                          className="h-9 px-2 rounded-lg bg-white border border-amber-200 font-mono"
                          placeholder="Lat"
                        />
                        <input
                          type="number"
                          step="any"
                          value={lng}
                          onChange={(e) => setLng(Number(e.target.value))}
                          className="h-9 px-2 rounded-lg bg-white border border-amber-200 font-mono"
                          placeholder="Lng"
                        />
                        <input
                          type="number"
                          value={akurasi}
                          onChange={(e) => setAkurasi(Number(e.target.value))}
                          className="h-9 px-2 rounded-lg bg-white border border-amber-200 font-mono"
                          placeholder="Akurasi (m)"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="cursor-pointer p-3 rounded-xl bg-white border border-dashed border-amber-300 text-center space-y-1 hover:bg-amber-50/50">
                          <Camera className="w-5 h-5 text-amber-600 mx-auto" />
                          <span className="text-[11px] font-bold text-slate-700 block">
                            {uploadingField === "rumah"
                              ? "Mengunggah..."
                              : fotoRumah
                              ? "Foto Rumah ✓"
                              : "Upload Foto Rumah"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => uploadMedia(e, "rumah")}
                          />
                        </label>

                        <label className="cursor-pointer p-3 rounded-xl bg-white border border-dashed border-amber-300 text-center space-y-1 hover:bg-amber-50/50">
                          <Video className="w-5 h-5 text-amber-600 mx-auto" />
                          <span className="text-[11px] font-bold text-slate-700 block">
                            {uploadingField === "selfie"
                              ? "Mengunggah..."
                              : videoSelfie
                              ? "Video/Selfie ✓"
                              : "Video/Foto Selfie"}
                          </span>
                          <input
                            type="file"
                            accept="video/*,image/*"
                            className="hidden"
                            onChange={(e) => uploadMedia(e, "selfie")}
                          />
                        </label>
                      </div>
                    </div>
                  )}

                {modalMode === "COMPLETE" && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700 block">
                      Foto Bukti Serah Terima (Wajib)
                    </label>
                    <label className="cursor-pointer flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 transition-colors">
                      {fotoBukti ? (
                        <img
                          src={fotoBukti}
                          alt="Preview Bukti"
                          className="h-36 rounded-xl object-cover"
                        />
                      ) : (
                        <>
                          <Camera className="w-7 h-7 text-emerald-600 mb-1" />
                          <span className="text-xs font-bold text-emerald-800">
                            {uploadingField === "bukti"
                              ? "Mengunggah foto..."
                              : "Klik untuk ambil / pilih foto bukti pengiriman"}
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadMedia(e, "bukti")}
                      />
                    </label>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {modalMode === "FAIL"
                      ? "Alasan Gagal / Pembatalan (Wajib)"
                      : "Catatan Pengiriman (Opsional)"}
                  </label>
                  <textarea
                    rows={2}
                    required={modalMode === "FAIL"}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder={
                      modalMode === "FAIL"
                        ? "Contoh: Penerima tidak di lokasi / menolak COD"
                        : "Contoh: Diterima langsung oleh Ibu Ani"
                    }
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyId === activeDelivery.id || uploadingField !== null}
                  className={`w-full h-12 rounded-2xl font-extrabold text-sm text-white flex items-center justify-center gap-2 ${
                    modalMode === "FAIL"
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {busyId === activeDelivery.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : modalMode === "FAIL" ? (
                    "Konfirmasi Gagal & Release Stok"
                  ) : (
                    "Selesaikan Pengiriman (SELESAI)"
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
