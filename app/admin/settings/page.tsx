"use client";

import React, { useEffect, useState } from "react";
import { Save, Loader2, Store, Truck, Clock, CreditCard, Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useApp } from "@/components/AppProvider";

interface SettingsPayload {
  storeStatus: { isOpen: boolean; code: string; reason: string };
  toko: {
    nama_toko: string;
    nomor_whatsapp: string;
    latitude_toko: number;
    longitude_toko: number;
    radius_pengiriman_km: number;
    minimum_order: number;
    biaya_layanan: number;
    jam_buka: string;
    jam_tutup: string;
    status_toko: boolean;
    tutup_sementara: boolean;
    alasan_tutup: string | null;
    tanggal_tutup_mulai: string | null;
    tanggal_tutup_sampai: string | null;
  } | null;
  ongkirList: {
    id: string;
    nama: string;
    jarak_minimal_km: number;
    ongkir_minimal: number;
    biaya_per_km: number;
    radius_maksimal_km: number;
    aktif: boolean;
  }[];
  slots: {
    id: string;
    nama: string;
    hari: number;
    jam_mulai: string;
    jam_selesai: string;
    maksimal_pesanan: number;
    aktif: boolean;
  }[];
  paymentMethods: {
    id: string;
    kode: string;
    nama: string;
    provider: string | null;
    biaya_admin: number;
    aktif: boolean;
  }[];
}

export default function AdminSettingsPage() {
  const { refreshStoreStatus, toast } = useApp();
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [tokoForm, setTokoForm] = useState({
    nama_toko: "Toko Sayur Fresh",
    nomor_whatsapp: "6281234567890",
    latitude_toko: -6.2088,
    longitude_toko: 106.8456,
    radius_pengiriman_km: 15,
    minimum_order: 25000,
    biaya_layanan: 3000,
    jam_buka: "07:00",
    jam_tutup: "20:00",
    status_toko: true,
    tutup_sementara: false,
    alasan_tutup: "",
    tanggal_tutup_mulai: "",
    tanggal_tutup_sampai: "",
  });

  const [ongkirForm, setOngkirForm] = useState({
    id: "",
    nama: "Ongkir Standar",
    jarak_minimal_km: 3,
    ongkir_minimal: 8000,
    biaya_per_km: 2500,
    radius_maksimal_km: 15,
    aktif: true,
  });

  const [newSlot, setNewSlot] = useState({
    nama: "",
    jam_mulai: "08:00",
    jam_selesai: "11:00",
    maksimal_pesanan: 30,
  });

  const [newPm, setNewPm] = useState({
    kode: "",
    nama: "",
    provider: "MIDTRANS",
    biaya_admin: 0,
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      if (res.ok) {
        const d: SettingsPayload = (await res.json()).data;
        setData(d);
        if (d.toko) {
          setTokoForm({
            nama_toko: d.toko.nama_toko,
            nomor_whatsapp: d.toko.nomor_whatsapp,
            latitude_toko: d.toko.latitude_toko,
            longitude_toko: d.toko.longitude_toko,
            radius_pengiriman_km: d.toko.radius_pengiriman_km,
            minimum_order: d.toko.minimum_order,
            biaya_layanan: d.toko.biaya_layanan,
            jam_buka: d.toko.jam_buka,
            jam_tutup: d.toko.jam_tutup,
            status_toko: d.toko.status_toko,
            tutup_sementara: d.toko.tutup_sementara,
            alasan_tutup: d.toko.alasan_tutup || "",
            tanggal_tutup_mulai: d.toko.tanggal_tutup_mulai
              ? d.toko.tanggal_tutup_mulai.slice(0, 16)
              : "",
            tanggal_tutup_sampai: d.toko.tanggal_tutup_sampai
              ? d.toko.tanggal_tutup_sampai.slice(0, 16)
              : "",
          });
        }
        if (d.ongkirList[0]) {
          setOngkirForm(d.ongkirList[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveSection = async (section: string, payload: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, payload }),
      });
      const json = await res.json();
      toast(json.message || "Tersimpan", res.ok ? "success" : "error");
      if (res.ok) {
        await load();
        await refreshStoreStatus();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Pengaturan Toko, Buka/Tutup & Ongkir"
      subtitle="Implementasi penuh Toko Buka Tutup Logic, tarif jarak ongkir, slot jadwal, dan channel pembayaran"
    >
      {loading ? (
        <div className="py-16 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
        </div>
      ) : (
        <div className="grid xl:grid-cols-2 gap-6 items-start">
          {/* 1. Toko Buka Tutup Logic & Info Toko */}
          <section className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Store className="w-4 h-4 text-emerald-600" />
                Pengaturan & Logika Buka/Tutup Toko
              </h2>
              {data?.storeStatus && (
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                    data.storeStatus.isOpen
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  Hasil Evaluasi: {data.storeStatus.isOpen ? "BUKA" : "TUTUP"}
                </span>
              )}
            </div>

            {data?.storeStatus && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                Status Saat Ini: <strong>{data.storeStatus.reason}</strong>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600">Nama Toko</label>
                <input
                  value={tokoForm.nama_toko}
                  onChange={(e) => setTokoForm({ ...tokoForm, nama_toko: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">WhatsApp Toko</label>
                <input
                  value={tokoForm.nomor_whatsapp}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, nomor_whatsapp: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Jam Buka (WIB)</label>
                <input
                  type="time"
                  value={tokoForm.jam_buka}
                  onChange={(e) => setTokoForm({ ...tokoForm, jam_buka: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Jam Tutup (WIB)</label>
                <input
                  type="time"
                  value={tokoForm.jam_tutup}
                  onChange={(e) => setTokoForm({ ...tokoForm, jam_tutup: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Minimum Order (Rp)</label>
                <input
                  type="number"
                  value={tokoForm.minimum_order}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, minimum_order: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Biaya Layanan (Rp)</label>
                <input
                  type="number"
                  value={tokoForm.biaya_layanan}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, biaya_layanan: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Latitude Toko</label>
                <input
                  type="number"
                  step="any"
                  value={tokoForm.latitude_toko}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, latitude_toko: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Longitude Toko</label>
                <input
                  type="number"
                  step="any"
                  value={tokoForm.longitude_toko}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, longitude_toko: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
            </div>

            {/* Store Open/Close Controls */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3 text-xs">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-bold text-slate-900">
                  Status Toko Utama (`status_toko == true`)
                </span>
                <input
                  type="checkbox"
                  checked={tokoForm.status_toko}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, status_toko: e.target.checked })
                  }
                  className="w-5 h-5 accent-emerald-600"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-bold text-slate-900">
                  Aktifkan Tutup Sementara Terjadwal (`tutup_sementara`)
                </span>
                <input
                  type="checkbox"
                  checked={tokoForm.tutup_sementara}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, tutup_sementara: e.target.checked })
                  }
                  className="w-5 h-5 accent-rose-600"
                />
              </label>

              <div>
                <label className="font-bold text-slate-600">Alasan Tutup (Tampil ke User)</label>
                <input
                  value={tokoForm.alasan_tutup}
                  onChange={(e) =>
                    setTokoForm({ ...tokoForm, alasan_tutup: e.target.value })
                  }
                  placeholder="Contoh: Libur Hari Raya / Sedang Stock Opname"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-amber-200 mt-1"
                />
              </div>

              {tokoForm.tutup_sementara && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-600">Mulai Tutup</label>
                    <input
                      type="datetime-local"
                      value={tokoForm.tanggal_tutup_mulai}
                      onChange={(e) =>
                        setTokoForm({ ...tokoForm, tanggal_tutup_mulai: e.target.value })
                      }
                      className="w-full h-9 px-2 rounded-lg bg-white border border-amber-200 mt-1"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600">Sampai Dengan</label>
                    <input
                      type="datetime-local"
                      value={tokoForm.tanggal_tutup_sampai}
                      onChange={(e) =>
                        setTokoForm({ ...tokoForm, tanggal_tutup_sampai: e.target.value })
                      }
                      className="w-full h-9 px-2 rounded-lg bg-white border border-amber-200 mt-1"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              disabled={saving}
              onClick={() => saveSection("toko", tokoForm)}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" /> Simpan Pengaturan Toko
            </button>
          </section>

          {/* Right Column: Ongkir, Slots, Payment Methods */}
          <div className="space-y-6">
            {/* 2. Pengaturan Ongkir */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-600" />
                Pengaturan Tarif Ongkir (Berbasis Jarak KM)
              </h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-600">Jarak Minimal (km)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={ongkirForm.jarak_minimal_km}
                    onChange={(e) =>
                      setOngkirForm({
                        ...ongkirForm,
                        jarak_minimal_km: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600">Ongkir Minimal (Rp)</label>
                  <input
                    type="number"
                    value={ongkirForm.ongkir_minimal}
                    onChange={(e) =>
                      setOngkirForm({ ...ongkirForm, ongkir_minimal: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600">Biaya Tambahan / km (Rp)</label>
                  <input
                    type="number"
                    value={ongkirForm.biaya_per_km}
                    onChange={(e) =>
                      setOngkirForm({ ...ongkirForm, biaya_per_km: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600">Radius Maksimal (km)</label>
                  <input
                    type="number"
                    value={ongkirForm.radius_maksimal_km}
                    onChange={(e) =>
                      setOngkirForm({
                        ...ongkirForm,
                        radius_maksimal_km: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                  />
                </div>
              </div>
              <button
                disabled={saving}
                onClick={() => saveSection("ongkir", ongkirForm)}
                className="px-4 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
              >
                Simpan Tarif Ongkir
              </button>
            </section>

            {/* 3. Slot Pengiriman */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600" />
                Slot Jadwal Pengiriman
              </h2>
              <div className="space-y-2">
                {data?.slots.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{s.nama}</p>
                      <p className="text-slate-500">
                        {s.jam_mulai} - {s.jam_selesai} • Maks {s.maksimal_pesanan} pesanan
                      </p>
                    </div>
                    <button
                      onClick={() => saveSection("slot", { id: s.id, delete: true })}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs">
                <input
                  placeholder="Nama Slot"
                  value={newSlot.nama}
                  onChange={(e) => setNewSlot({ ...newSlot, nama: e.target.value })}
                  className="col-span-2 h-9 px-2.5 rounded-lg border border-slate-200"
                />
                <input
                  type="time"
                  value={newSlot.jam_mulai}
                  onChange={(e) => setNewSlot({ ...newSlot, jam_mulai: e.target.value })}
                  className="h-9 px-2 rounded-lg border border-slate-200"
                />
                <input
                  type="time"
                  value={newSlot.jam_selesai}
                  onChange={(e) => setNewSlot({ ...newSlot, jam_selesai: e.target.value })}
                  className="h-9 px-2 rounded-lg border border-slate-200"
                />
              </div>
              <button
                disabled={saving || !newSlot.nama.trim()}
                onClick={async () => {
                  await saveSection("slot", newSlot);
                  setNewSlot({
                    nama: "",
                    jam_mulai: "08:00",
                    jam_selesai: "11:00",
                    maksimal_pesanan: 30,
                  });
                }}
                className="px-3.5 h-9 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Slot
              </button>
            </section>

            {/* 4. Metode Pembayaran Tersedia */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                Channel Pembayaran Aktif
              </h2>
              <div className="space-y-2">
                {data?.paymentMethods.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {m.nama} <span className="font-mono text-slate-400">({m.kode})</span>
                      </p>
                      <p className="text-slate-500">
                        Provider: {m.provider || "MANUAL"} • Admin Fee: Rp {m.biaya_admin}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        saveSection("payment_method", { ...m, aktif: !m.aktif })
                      }
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        m.aktif
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {m.aktif ? "Aktif" : "Nonaktif"}
                    </button>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs">
                <input
                  placeholder="Kode (cth: VA_BRI)"
                  value={newPm.kode}
                  onChange={(e) => setNewPm({ ...newPm, kode: e.target.value.toUpperCase() })}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 font-mono"
                />
                <input
                  placeholder="Nama Channel"
                  value={newPm.nama}
                  onChange={(e) => setNewPm({ ...newPm, nama: e.target.value })}
                  className="col-span-2 h-9 px-2.5 rounded-lg border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Fee"
                  value={newPm.biaya_admin}
                  onChange={(e) =>
                    setNewPm({ ...newPm, biaya_admin: Number(e.target.value) })
                  }
                  className="h-9 px-2.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <button
                disabled={saving || !newPm.kode.trim() || !newPm.nama.trim()}
                onClick={async () => {
                  await saveSection("payment_method", newPm);
                  setNewPm({ kode: "", nama: "", provider: "MIDTRANS", biaya_admin: 0 });
                }}
                className="px-3.5 h-9 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Channel
              </button>
            </section>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
