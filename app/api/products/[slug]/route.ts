import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { getAvailableStockNumber } from "@/lib/stock";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await prisma.produk.findUnique({
      where: { slug },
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

    if (!product || !product.aktif) {
      return jsonError("Produk tidak ditemukan", 404);
    }

    return jsonOk({
      ...product,
      harga_aktif: product.harga[0] ?? null,
      stok_tersedia: getAvailableStockNumber(product.stok),
      jumlah_stok: product.stok ? Number(product.stok.jumlah_stok) : 0,
      stok_reserved: product.stok ? Number(product.stok.stok_reserved) : 0,
      satuan_stok: product.stok?.satuan_stok ?? (product.tipe_pembelian === "WEIGHT" ? "kg" : "unit"),
    });
  } catch (err) {
    console.error("GET /api/products/[slug] error:", err);
    return jsonError("Gagal memuat detail produk", 500);
  }
}
