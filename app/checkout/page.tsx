"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Clock,
  Tag,
  CreditCard,
  Banknote,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShieldCheck,
  ArrowLeft,
  Truck,
  Sparkles,
  Plus,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { useApp } from "@/components/AppProvider";
import { formatRp } from "@/components/ui/Badges";

interface AddressOption {
  id: string;
  label: string;
  nama_penerima: string;
  no_hp_penerima: string;
  detail_alamat: string;
  kecamatan: string;
  kota: string;
  default_alamat: boolean;
  shipping: {
    allowed: boolean;
    jarak_km: number;
    biaya_pengiriman: number;
    reason?: string;
  };
}

interface SlotOption {
  id: string;
  nama: string;
  jam_mulai: string;
  jam_selesai: string;
  maksimal_pesanan: number;
  sisa_kuota: number;
  penuh: boolean;
}

interface PaymentMethodOption {
  id: string;
  kode: string;
  nama: string;
  provider: string | null;
  biaya_admin: number;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loadingUser, storeStatus, refreshAuth, toast } = useApp();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [cartSubtotal, setCartSubtotal] = useState(0);
  const [cartCount, setCartCount] = useState(0);
  const [addresses, setAddresses] = useState<AddressOption[]>([]);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);

  // Form selections
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [tipeJadwal, setTipeJadwal] = useState<"SLOT_JADWAL" | "KAPAN_SAJA" | "CUSTOM">(
    "SLOT_JADWAL"
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [tanggalCustom, setTanggalCustom] = useState<string>("");

  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    kode: string;
    diskon: number;
  } | null>(null);
  const [checkingVoucher, setCheckingVoucher] = useState(false);

  const [metodePembayaran, setMetodePembayaran] = useState<"PAYMENT_GATEWAY" | "COD">(
    "PAYMENT_GATEWAY"
  );
  const [selectedMethodId, setSelectedMethodId] = useState<string>("");
  const [catatanCustomer, setCatatanCustomer] = useState("");

  useEffect(() => {
    if (!loadingUser && !user) {
      router.push("/login");
      return;
    }
    if (!user) return;

    async function init() {
      setLoading(true);
      try {
        const [cartRes, addrRes, storeRes] = await Promise.all([
          fetch("/api/cart", { cache: "no-store" }),
          fetch("/api/addresses", { cache: "no-store" }),
          fetch("/api/store/status", { cache: "no-store" }),
        ]);

        if (cartRes.ok) {
          const cj = await cartRes.json();
          const items = cj.data?.items || [];
          if (items.length === 0) {
            toast("Keranjang kosong, silakan pilih produk terlebih dahulu", "info");
            router.push("/");
            return;
          }
          setCartSubtotal(cj.data?.subtotal || 0);
          setCartCount(items.length);
        }

        if (addrRes.ok) {
          const aj = await addrRes.json();
          const list: AddressOption[] = aj.data || [];
          setAddresses(list);
          const def = list.find((a) => a.default_alamat) ?? list[0];
          if (def) setSelectedAddressId(def.id);
        }

        if (storeRes.ok) {
          const sj = await storeRes.json();
          const slotList: SlotOption[] = sj.data?.slots || [];
          setSlots(slotList);
          const availSlot = slotList.find((s) => !s.penuh);
          if (availSlot) setSelectedSlotId(availSlot.id);

          const pmList: PaymentMethodOption[] = sj.data?.paymentMethods || [];
          setPaymentMethods(pmList);
          const firstPg = pmList.find((m) => m.kode !== "COD");
          if (firstPg) setSelectedMethodId(firstPg.id);
        }
      } finally {
        setLoading(false);
      }
    }

    init();
  }, [user, loadingUser, router, toast]);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;
  const pgMethods = paymentMethods.filter((m) => m.kode !== "COD");
  const codMethod = paymentMethods.find((m) => m.kode === "COD");

  const activePayMethod =
    metodePembayaran === "COD"
      ? codMethod
      : pgMethods.find((m) => m.id === selectedMethodId) ?? pgMethods[0];

  const ongkir = selectedAddress?.shipping?.allowed
    ? selectedAddress.shipping.biaya_pengiriman
    : 0;
  const biayaLayanan = storeStatus?.toko?.biaya_layanan ?? 3000;
  const biayaAplikasi = 1000;
  const diskon = appliedVoucher?.diskon ?? 0;
  const biayaAdmin = activePayMethod?.biaya_admin ?? 0;
  const totalAkhir = Math.max(
    0,
    cartSubtotal + ongkir + biayaLayanan + biayaAplikasi - diskon
  );
  const totalBayar = totalAkhir + biayaAdmin;

  const minOrder = storeStatus?.toko?.minimum_order ?? 25000;
  const meetsMinOrder = cartSubtotal >= minOrder;

  const applyVoucher = async () => {
    if (!voucherInput.trim()) return;
    setCheckingVoucher(true);
    try {
      const res = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kode: voucherInput.trim(), subtotal: cartSubtotal }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Voucher tidak valid", "error");
        return;
      }
      setAppliedVoucher({
        kode: json.data.voucher.kode,
        diskon: json.data.diskon,
      });
      toast(json.message, "success");
    } finally {
      setCheckingVoucher(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!storeStatus?.isOpen) {
      toast(`Checkout ditolak: ${storeStatus?.reason}`, "error");
      return;
    }
    if (!selectedAddress) {
      toast("Pilih alamat pengiriman terlebih dahulu", "error");
      return;
    }
    if (!selectedAddress.shipping.allowed) {
      toast(selectedAddress.shipping.reason || "Alamat di luar radius pengiriman", "error");
      return;
    }
    if (tipeJadwal === "SLOT_JADWAL" && !selectedSlotId) {
      toast("Pilih slot pengiriman terlebih dahulu", "error");
      return;
    }
    if (tipeJadwal === "CUSTOM" && !tanggalCustom) {
      toast("Pilih tanggal & jam pengiriman custom", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alamat_id: selectedAddress.id,
          tipe_jadwal: tipeJadwal,
          slot_pengiriman_id: tipeJadwal === "SLOT_JADWAL" ? selectedSlotId : null,
          tanggal_custom: tipeJadwal === "CUSTOM" ? tanggalCustom : null,
          kode_voucher: appliedVoucher?.kode ?? null,
          metode_pembayaran: metodePembayaran,
          metode_pembayaran_id: activePayMethod?.id ?? null,
          catatan_customer: catatanCustomer.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal membuat pesanan", "error");
        return;
      }

      await refreshAuth();
      const invoice = json.data.pesanan.nomor_invoice;
      toast("Pesanan berhasil dibuat & stok telah direservasi!", "success");
      router.push(`/payment/${invoice}`);
    } catch {
      toast("Kesalahan jaringan saat checkout", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <CustomerShell hideBottomNav>
        <div className="max-w-4xl mx-auto px-4 py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell hideBottomNav>
      <div className="max-w-5xl mx-auto px-4 pt-5 pb-12 space-y-5">
        <div className="flex items-center gap-3">
          <Link
            href="/cart"
            className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50"
          >
            <ArrowLeft className="w-5 h-5 text-slate-700" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Checkout Pesanan</h1>
            <p className="text-xs text-slate-500">
              {cartCount} produk • Subtotal {formatRp(cartSubtotal)}
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6 items-start">
          {/* Left Column: Flow Steps */}
          <div className="lg:col-span-2 space-y-5">
            {/* Step 1: Alamat Pengiriman & Hitung Jarak + Ongkir */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                    1
                  </span>
                  Alamat Pengiriman & Ongkir
                </h2>
                <Link
                  href="/profile"
                  className="text-xs font-bold text-emerald-700 flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Alamat
                </Link>
              </div>

              {addresses.length === 0 ? (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                  <MapPin className="w-6 h-6 text-amber-600 mx-auto" />
                  <p className="text-sm font-bold text-amber-900">
                    Anda belum memiliki alamat pengiriman
                  </p>
                  <Link
                    href="/profile"
                    className="inline-flex px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    Tambah Alamat di Profil
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {addresses.map((addr) => {
                    const active = addr.id === selectedAddressId;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => setSelectedAddressId(addr.id)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all ${
                          active
                            ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20"
                            : "border-slate-200 hover:border-emerald-300"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-slate-900">
                                {addr.label}
                              </span>
                              <span className="text-xs text-slate-500">
                                ({addr.nama_penerima} • {addr.no_hp_penerima})
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              {addr.detail_alamat}, {addr.kecamatan}, {addr.kota}
                            </p>
                          </div>
                          {active && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          )}
                        </div>

                        <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs">
                          {addr.shipping.allowed ? (
                            <>
                              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                <Truck className="w-3.5 h-3.5" />
                                Jarak {addr.shipping.jarak_km} km dari toko
                              </span>
                              <span className="font-extrabold font-mono text-slate-900">
                                Ongkir: {formatRp(addr.shipping.biaya_pengiriman)}
                              </span>
                            </>
                          ) : (
                            <span className="text-rose-600 font-bold flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {addr.shipping.reason}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Step 2: Tipe Jadwal Pengiriman */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4">
              <h2 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                  2
                </span>
                Jadwal Pengiriman
              </h2>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: "SLOT_JADWAL", label: "Slot Jadwal", desc: "Pagi / Siang / Sore" },
                  { key: "KAPAN_SAJA", label: "Kapan Saja", desc: "Kirim secepatnya" },
                  { key: "CUSTOM", label: "Custom", desc: "Pilih tanggal & jam" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setTipeJadwal(opt.key as "SLOT_JADWAL" | "KAPAN_SAJA" | "CUSTOM")
                    }
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      tipeJadwal === opt.key
                        ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                        : "border-slate-200 text-slate-700 hover:border-emerald-300"
                    }`}
                  >
                    <p className="text-xs font-extrabold">{opt.label}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {tipeJadwal === "SLOT_JADWAL" && (
                <div className="grid sm:grid-cols-3 gap-2.5 pt-1">
                  {slots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={slot.penuh}
                      onClick={() => setSelectedSlotId(slot.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        selectedSlotId === slot.id
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-md"
                          : slot.penuh
                          ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
                          : "border-slate-200 hover:border-emerald-400 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-extrabold">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{slot.nama}</span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          selectedSlotId === slot.id ? "text-emerald-100" : "text-slate-500"
                        }`}
                      >
                        {slot.penuh
                          ? "Kuota Penuh"
                          : `Sisa kuota: ${slot.sisa_kuota}/${slot.maksimal_pesanan}`}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {tipeJadwal === "CUSTOM" && (
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1.5">
                    Pilih Tanggal & Waktu Pengiriman
                  </label>
                  <input
                    type="datetime-local"
                    value={tanggalCustom}
                    onChange={(e) => setTanggalCustom(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}
            </section>

            {/* Step 3: Voucher Promo */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
              <h2 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                  3
                </span>
                Voucher Promo
              </h2>
              {appliedVoucher ? (
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-5 h-5 text-emerald-600" />
                    <div>
                      <p className="text-xs font-extrabold text-emerald-900 font-mono">
                        {appliedVoucher.kode} diterapkan!
                      </p>
                      <p className="text-xs text-emerald-700">
                        Anda hemat {formatRp(appliedVoucher.diskon)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setVoucherInput("");
                    }}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                      placeholder="Masukkan kode voucher (cth: DISKON10)"
                      className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm font-mono uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={checkingVoucher || !voucherInput.trim()}
                    onClick={applyVoucher}
                    className="px-5 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold"
                  >
                    {checkingVoucher ? "..." : "Pakai"}
                  </button>
                </div>
              )}
            </section>

            {/* Step 4: Metode Pembayaran */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4">
              <h2 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                  4
                </span>
                Metode Pembayaran
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMetodePembayaran("PAYMENT_GATEWAY")}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    metodePembayaran === "PAYMENT_GATEWAY"
                      ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                      : "border-slate-200 hover:border-emerald-300"
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-emerald-600 mb-2" />
                  <p className="text-sm font-extrabold text-slate-900">Payment Gateway</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    QRIS, Virtual Account, E-Wallet — Konfirmasi otomatis!
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMetodePembayaran("COD")}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    metodePembayaran === "COD"
                      ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                      : "border-slate-200 hover:border-emerald-300"
                  }`}
                >
                  <Banknote className="w-5 h-5 text-amber-600 mb-2" />
                  <p className="text-sm font-extrabold text-slate-900">Bayar di Tempat (COD)</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Bayar tunai saat kurir tiba dengan verifikasi GPS & foto
                  </p>
                </button>
              </div>

              {metodePembayaran === "PAYMENT_GATEWAY" && pgMethods.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                  {pgMethods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMethodId(m.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between text-left transition-all ${
                        activePayMethod?.id === m.id
                          ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-extrabold">{m.nama}</p>
                        <p className="text-[10px] text-slate-500">{m.provider || "GATEWAY"}</p>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-slate-600">
                        {m.biaya_admin > 0 ? `+${formatRp(m.biaya_admin)}` : "Gratis"}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1.5">
                  Catatan Pesanan (opsional)
                </label>
                <textarea
                  rows={2}
                  value={catatanCustomer}
                  onChange={(e) => setCatatanCustomer(e.target.value)}
                  placeholder="Contoh: Titip di satpam jika tidak ada orang di rumah"
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </section>
          </div>

          {/* Right Column: Order Breakdown & Place Order */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4 sticky top-20 shadow-sm">
            <h2 className="font-extrabold text-base text-slate-900">Rincian Pembayaran</h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal ({cartCount} produk)</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatRp(cartSubtotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  Ongkos Kirim{" "}
                  {selectedAddress?.shipping ? `(${selectedAddress.shipping.jarak_km} km)` : ""}
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatRp(ongkir)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Biaya Layanan</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatRp(biayaLayanan)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Biaya Aplikasi</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatRp(biayaAplikasi)}
                </span>
              </div>
              {diskon > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Diskon Voucher ({appliedVoucher?.kode})</span>
                  <span className="font-mono">- {formatRp(diskon)}</span>
                </div>
              )}
              {biayaAdmin > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Biaya Admin ({activePayMethod?.nama})</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatRp(biayaAdmin)}
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                <span className="font-extrabold text-slate-900">Total Bayar</span>
                <span className="text-xl font-extrabold font-mono text-emerald-700">
                  {formatRp(totalBayar)}
                </span>
              </div>
            </div>

            {!meetsMinOrder && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Minimum order adalah {formatRp(minOrder)}.
              </div>
            )}

            {storeStatus && !storeStatus.isOpen && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                Checkout ditolak: {storeStatus.reason}
              </div>
            )}

            <button
              type="button"
              disabled={
                submitting ||
                !storeStatus?.isOpen ||
                !meetsMinOrder ||
                !selectedAddress ||
                !selectedAddress.shipping.allowed
              }
              onClick={handlePlaceOrder}
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  Buat Pesanan & Reservasi Stok
                </>
              )}
            </button>

            <p className="text-[11px] text-center text-slate-400">
              Stok produk otomatis direservasi (RESERVED) saat pesanan dibuat.
            </p>
          </div>
        </div>
      </div>
    </CustomerShell>
  );
}
