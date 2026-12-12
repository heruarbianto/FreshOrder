import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { getAvailableStockNumber } from "@/lib/stock";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const search = searchParams.get("search")?.trim();
    const tipe = searchParams.get("tipe");
    const includeInactive = searchParams.get("all") === "true";

    const where: Record<string, unknown> = {};
    if (!includeInactive) {
      where.aktif = true;
    }
    if (category && category !== "all") {
      where.kategori = { slug: category };
    }
    if (tipe === "FIXED" || tipe === "WEIGHT") {
      where.tipe_pembelian = tipe;
    }
    if (search) {
      where.OR = [
        { nama: { contains: search } },
        { deskripsi: { contains: search } },
        { sku: { contains: search } },
      ];
    }

    const products = await prisma.produk.findMany({
      where,
      orderBy: [{ tersedia: "desc" }, { dibuat_pada: "desc" }],
      include: {
        kategori: true,
        gambar: { orderBy: { urutan: "asc" } },
        harga: {
          where: { aktif: true },
          orderBy: { tanggal_berlaku: "desc" },
          take: 1,
        },
        stok: true,
      },
    });

    const formatted = products.map((p) => {
      const activePrice = p.harga[0] ?? null;
      const stokTersedia = getAvailableStockNumber(p.stok);
      return {
        ...p,
        harga_aktif: activePrice,
        stok_tersedia: stokTersedia,
        jumlah_stok: p.stok ? Number(p.stok.jumlah_stok) : 0,
        stok_reserved: p.stok ? Number(p.stok.stok_reserved) : 0,
        satuan_stok: p.stok?.satuan_stok ?? (p.tipe_pembelian === "WEIGHT" ? "kg" : "unit"),
      };
    });

    return jsonOk(formatted);
  } catch (err) {
    console.error("GET /api/products error:", err);
    return jsonError("Gagal memuat daftar produk", 500);
  }
}
