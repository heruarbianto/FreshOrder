"use client";

import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Loader2, X, Upload } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatRp } from "@/components/ui/Badges";
import { useApp } from "@/components/AppProvider";

interface CategoryRow {
  id: string;
  nama: string;
  slug: string;
  icon: string | null;
  aktif: boolean;
  _count?: { produk: number };
}

interface ProductRow {
  id: string;
  kategori_id: string;
  sku: string | null;
  nama: string;
  tipe_pembelian: "FIXED" | "WEIGHT";
  satuan: string | null;
  minimal_gram: number | null;
  maksimal_gram: number | null;
  deskripsi: string | null;
  tersedia: boolean;
  aktif: boolean;
  kategori: CategoryRow;
  gambar: { url: string }[];
  harga_aktif: { harga_modal: number; harga_jual: number } | null;
  stok_tersedia: number;
  satuan_stok: string;
}

export default function AdminProductsPage() {
  const { toast } = useApp();
  const [tab, setTab] = useState<"PRODUCTS" | "CATEGORIES">("PRODUCTS");
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Product Modal
  const [showProdModal, setShowProdModal] = useState(false);
  const [editingProd, setEditingProd] = useState<ProductRow | null>(null);
  const [pForm, setPForm] = useState({
    kategori_id: "",
    sku: "",
    nama: "",
    tipe_pembelian: "WEIGHT" as "FIXED" | "WEIGHT",
    satuan: "gram",
    minimal_gram: 250,
    maksimal_gram: 3000,
    deskripsi: "",
    harga_modal: 8000,
    harga_jual: 14000,
    stok_awal: 50,
    gambar_url: "",
    tersedia: true,
    aktif: true,
  });

  // Category Modal
  const [showCatModal, setShowCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ nama: "", icon: "🥬", aktif: true });
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        fetch("/api/admin/products", { cache: "no-store" }),
        fetch("/api/admin/categories", { cache: "no-store" }),
      ]);
      if (pRes.ok) setProducts((await pRes.json()).data || []);
      if (cRes.ok) {
        const cats = (await cRes.json()).data || [];
        setCategories(cats);
        if (cats[0] && !pForm.kategori_id) {
          setPForm((prev) => ({ ...prev, kategori_id: cats[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openNewProduct = () => {
    setEditingProd(null);
    setPForm({
      kategori_id: categories[0]?.id || "",
      sku: "",
      nama: "",
      tipe_pembelian: "WEIGHT",
      satuan: "gram",
      minimal_gram: 250,
      maksimal_gram: 3000,
      deskripsi: "",
      harga_modal: 8000,
      harga_jual: 14000,
      stok_awal: 50,
      gambar_url: "",
      tersedia: true,
      aktif: true,
    });
    setShowProdModal(true);
  };

  const openEditProduct = (p: ProductRow) => {
    setEditingProd(p);
    setPForm({
      kategori_id: p.kategori_id,
      sku: p.sku || "",
      nama: p.nama,
      tipe_pembelian: p.tipe_pembelian,
      satuan: p.satuan || "gram",
      minimal_gram: p.minimal_gram ?? 250,
      maksimal_gram: p.maksimal_gram ?? 3000,
      deskripsi: p.deskripsi || "",
      harga_modal: p.harga_aktif?.harga_modal ?? 0,
      harga_jual: p.harga_aktif?.harga_jual ?? 0,
      stok_awal: p.stok_tersedia,
      gambar_url: p.gambar[0]?.url || "",
      tersedia: p.tersedia,
      aktif: p.aktif,
    });
    setShowProdModal(true);
  };

  const uploadProductImg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "imageMenu");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const json = await res.json();
    if (res.ok) {
      setPForm((prev) => ({ ...prev, gambar_url: json.data.url }));
      toast("Gambar diunggah!", "success");
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        kategori_id: pForm.kategori_id,
        sku: pForm.sku || null,
        nama: pForm.nama,
        tipe_pembelian: pForm.tipe_pembelian,
        satuan: pForm.satuan,
        minimal_gram: pForm.tipe_pembelian === "WEIGHT" ? Number(pForm.minimal_gram) : null,
        maksimal_gram: pForm.tipe_pembelian === "WEIGHT" ? Number(pForm.maksimal_gram) : null,
        deskripsi: pForm.deskripsi,
        harga_modal: Number(pForm.harga_modal),
        harga_jual: Number(pForm.harga_jual),
        stok_awal: Number(pForm.stok_awal),
        gambar_urls: pForm.gambar_url ? [pForm.gambar_url] : undefined,
        tersedia: pForm.tersedia,
        aktif: pForm.aktif,
      };

      const url = editingProd
        ? `/api/admin/products/${editingProd.id}`
        : "/api/admin/products";
      const res = await fetch(url, {
        method: editingProd ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal menyimpan produk", "error");
        return;
      }
      toast(json.message, "success");
      setShowProdModal(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id: string) => {
    if (!confirm("Hapus / nonaktifkan produk ini?")) return;
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    const json = await res.json();
    toast(json.message, res.ok ? "info" : "error");
    await loadAll();
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(catForm),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal menambah kategori", "error");
        return;
      }
      toast("Kategori berhasil dibuat", "success");
      setShowCatModal(false);
      setCatForm({ nama: "", icon: "🥬", aktif: true });
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (id: string) => {
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    const json = await res.json();
    toast(json.message, res.ok ? "info" : "error");
    if (res.ok) loadAll();
  };

  return (
    <AdminShell
      title="Produk, Harga & Kategori"
      subtitle="Kelola katalog produk segar, harga modal/jual harian, dan kategori"
      actions={
        tab === "PRODUCTS" ? (
          <button
            onClick={openNewProduct}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Tambah Produk
          </button>
        ) : (
          <button
            onClick={() => setShowCatModal(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Tambah Kategori
          </button>
        )
      }
    >
      <div className="flex gap-2">
        <button
          onClick={() => setTab("PRODUCTS")}
          className={`px-4 py-2 rounded-xl text-xs font-bold ${
            tab === "PRODUCTS"
              ? "bg-slate-900 text-white"
              : "bg-white border border-slate-200 text-slate-600"
          }`}
        >
          Daftar Produk ({products.length})
        </button>
        <button
          onClick={() => setTab("CATEGORIES")}
          className={`px-4 py-2 rounded-xl text-xs font-bold ${
            tab === "CATEGORIES"
              ? "bg-slate-900 text-white"
              : "bg-white border border-slate-200 text-slate-600"
          }`}
        >
          Kategori ({categories.length})
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
        </div>
      ) : tab === "PRODUCTS" ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Kategori & Tipe</th>
                  <th className="px-4 py-3 text-right">Harga Modal</th>
                  <th className="px-4 py-3 text-right">Harga Jual</th>
                  <th className="px-4 py-3 text-right">Stok Tersedia</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 flex items-center gap-3">
                      <img
                        src={p.gambar[0]?.url || "https://picsum.photos/seed/veg/100/100"}
                        alt={p.nama}
                        className="w-10 h-10 rounded-xl object-cover bg-slate-100 shrink-0"
                      />
                      <div>
                        <p className="font-bold text-slate-900">{p.nama}</p>
                        <p className="text-[11px] font-mono text-slate-400">{p.sku || "-"}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">
                        {p.kategori.icon} {p.kategori.nama}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {p.tipe_pembelian} ({p.satuan})
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600">
                      {formatRp(p.harga_aktif?.harga_modal ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700">
                      {formatRp(p.harga_aktif?.harga_jual ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      {p.stok_tersedia} {p.satuan_stok}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.aktif && p.tersedia
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {p.aktif ? (p.tersedia ? "Aktif" : "Habis") : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => openEditProduct(p)}
                          className="p-2 rounded-lg border border-slate-200 hover:bg-emerald-50 text-slate-700"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteProduct(p.id)}
                          className="p-2 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-2xl flex items-center justify-center">
                  {c.icon || "🥬"}
                </div>
                <div>
                  <p className="font-extrabold text-sm text-slate-900">{c.nama}</p>
                  <p className="text-xs text-slate-500">
                    {c._count?.produk ?? 0} produk • /{c.slug}
                  </p>
                </div>
              </div>
              <button
                onClick={() => deleteCategory(c.id)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Product CRUD Modal */}
      {showProdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowProdModal(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <form
            onSubmit={saveProduct}
            className="relative z-10 w-full max-w-xl bg-white rounded-3xl p-6 max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-lg">
                {editingProd ? "Edit Produk & Harga" : "Tambah Produk Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setShowProdModal(false)}
                className="p-2 rounded-xl bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600">Nama Produk</label>
                <input
                  required
                  value={pForm.nama}
                  onChange={(e) => setPForm({ ...pForm, nama: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">SKU</label>
                <input
                  value={pForm.sku}
                  onChange={(e) => setPForm({ ...pForm, sku: e.target.value })}
                  placeholder="SG009"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Kategori</label>
                <select
                  required
                  value={pForm.kategori_id}
                  onChange={(e) => setPForm({ ...pForm, kategori_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Tipe Pembelian</label>
                <select
                  value={pForm.tipe_pembelian}
                  onChange={(e) =>
                    setPForm({
                      ...pForm,
                      tipe_pembelian: e.target.value as "FIXED" | "WEIGHT",
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                >
                  <option value="WEIGHT">WEIGHT (Timbang Gram / Nominal)</option>
                  <option value="FIXED">FIXED (Satuan Tetap)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600">Harga Modal (Rp)</label>
                <input
                  type="number"
                  required
                  value={pForm.harga_modal}
                  onChange={(e) => setPForm({ ...pForm, harga_modal: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Harga Jual (Rp)</label>
                <input
                  type="number"
                  required
                  value={pForm.harga_jual}
                  onChange={(e) => setPForm({ ...pForm, harga_jual: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                />
              </div>

              {pForm.tipe_pembelian === "WEIGHT" ? (
                <>
                  <div>
                    <label className="font-bold text-slate-600">Minimal Gram</label>
                    <input
                      type="number"
                      value={pForm.minimal_gram}
                      onChange={(e) =>
                        setPForm({ ...pForm, minimal_gram: Number(e.target.value) })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600">Maksimal Gram</label>
                    <input
                      type="number"
                      value={pForm.maksimal_gram}
                      onChange={(e) =>
                        setPForm({ ...pForm, maksimal_gram: Number(e.target.value) })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="font-bold text-slate-600">Satuan (cth: liter, butir)</label>
                  <input
                    value={pForm.satuan}
                    onChange={(e) => setPForm({ ...pForm, satuan: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                  />
                </div>
              )}

              {!editingProd && (
                <div>
                  <label className="font-bold text-slate-600">
                    Stok Awal ({pForm.tipe_pembelian === "WEIGHT" ? "kg" : "unit"})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={pForm.stok_awal}
                    onChange={(e) => setPForm({ ...pForm, stok_awal: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 font-mono"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="font-bold text-slate-600">URL Gambar / Upload</label>
                <div className="flex gap-2 mt-1">
                  <input
                    value={pForm.gambar_url}
                    onChange={(e) => setPForm({ ...pForm, gambar_url: e.target.value })}
                    placeholder="https://... atau upload file"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200"
                  />
                  <label className="cursor-pointer px-3 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" /> Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={uploadProductImg}
                    />
                  </label>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="font-bold text-slate-600">Deskripsi</label>
                <textarea
                  rows={2}
                  value={pForm.deskripsi}
                  onChange={(e) => setPForm({ ...pForm, deskripsi: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
            >
              {saving ? "Menyimpan..." : "Simpan Produk"}
            </button>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowCatModal(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <form
            onSubmit={saveCategory}
            className="relative z-10 w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <h2 className="font-extrabold text-base">Tambah Kategori Baru</h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600">Nama Kategori</label>
                <input
                  required
                  value={catForm.nama}
                  onChange={(e) => setCatForm({ ...catForm, nama: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600">Emoji / Icon</label>
                <input
                  value={catForm.icon}
                  onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 mt-1 text-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              {saving ? "Menyimpan..." : "Simpan Kategori"}
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
