import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser, TipePembelian } from "@/app/generated/prisma/enums";

const productUpdateSchema = z.object({
  kategori_id: z.union([z.string(), z.number()]).optional(),
  sku: z.string().trim().optional().nullable(),
  nama: z.string().min(2).max(150).trim().optional(),
  tipe_pembelian: z.enum(["FIXED", "WEIGHT"]).optional(),
  satuan: z.string().max(30).optional().nullable(),
  minimal_gram: z.number().int().positive().optional().nullable(),
  maksimal_gram: z.number().int().positive().optional().nullable(),
  deskripsi: z.string().optional().nullable(),
  harga_modal: z.number().int().nonnegative().optional(),
  harga_jual: z.number().int().positive().optional(),
  gambar_urls: z.array(z.string()).optional(),
  tersedia: z.boolean().optional(),
  aktif: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const produkId = BigInt(id);
    const existing = await prisma.produk.findUnique({ where: { id: produkId } });
    if (!existing) return jsonError("Produk tidak ditemukan", 404);

    const body = await req.json();
    const parsed = productUpdateSchema.safeParse(body);
    if (!parsed.success) return jsonError("Data update produk tidak valid", 400);

    const d = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.produk.update({
        where: { id: produkId },
        data: {
          ...(d.kategori_id ? { kategori_id: BigInt(d.kategori_id) } : {}),
          ...(d.sku !== undefined ? { sku: d.sku } : {}),
          ...(d.nama ? { nama: d.nama } : {}),
          ...(d.tipe_pembelian ? { tipe_pembelian: d.tipe_pembelian as TipePembelian } : {}),
          ...(d.satuan !== undefined ? { satuan: d.satuan } : {}),
          ...(d.minimal_gram !== undefined ? { minimal_gram: d.minimal_gram } : {}),
          ...(d.maksimal_gram !== undefined ? { maksimal_gram: d.maksimal_gram } : {}),
          ...(d.deskripsi !== undefined ? { deskripsi: d.deskripsi } : {}),
          ...(d.tersedia !== undefined ? { tersedia: d.tersedia } : {}),
          ...(d.aktif !== undefined ? { aktif: d.aktif } : {}),
        },
      });

      // Update daily price (creates a new active HargaProduk record, deactivating previous)
      if (d.harga_modal !== undefined && d.harga_jual !== undefined) {
        await tx.hargaProduk.updateMany({
          where: { produk_id: produkId, aktif: true },
          data: { aktif: false },
        });
        await tx.hargaProduk.create({
          data: {
            produk_id: produkId,
            harga_modal: d.harga_modal,
            harga_jual: d.harga_jual,
            tanggal_berlaku: new Date(),
            aktif: true,
          },
        });
      }

      if (d.gambar_urls && d.gambar_urls.length > 0) {
        await tx.produkGambar.deleteMany({ where: { produk_id: produkId } });
        await tx.produkGambar.createMany({
          data: d.gambar_urls.map((url, idx) => ({
            produk_id: produkId,
            url,
            alt_text: `${p.nama} ${idx + 1}`,
            urutan: idx + 1,
          })),
        });
      }

      return p;
    });

    return jsonOk(updated, "Produk berhasil diperbarui");
  } catch (err) {
    console.error("PATCH /api/admin/products/[id] error:", err);
    return jsonError("Gagal memperbarui produk", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const produkId = BigInt(id);

    const usedCount = await prisma.itemPesanan.count({ where: { produk_id: produkId } });
    if (usedCount > 0) {
      await prisma.produk.update({
        where: { id: produkId },
        data: { aktif: false, tersedia: false },
      });
      return jsonOk(
        { softDeleted: true },
        "Produk dinonaktifkan karena sudah ada dalam riwayat pesanan"
      );
    }

    await prisma.produk.delete({ where: { id: produkId } });
    return jsonOk({ deleted: true }, "Produk berhasil dihapus");
  } catch (err) {
    console.error("DELETE /api/admin/products/[id] error:", err);
    return jsonError("Gagal menghapus produk", 500);
  }
}
