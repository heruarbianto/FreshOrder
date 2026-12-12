import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { calculateRequiredStockUnits, getAvailableStockNumber } from "@/lib/stock";
import { TipePembelian } from "@/app/generated/prisma/enums";
import { jsonError, jsonOk } from "@/lib/serialize";

const updateCartItemSchema = z.object({
  jumlah: z.number().int().positive().optional().nullable(),
  berat_gram: z.number().int().positive().optional().nullable(),
  nominal: z.number().int().min(1000).optional().nullable(),
  qty_nominal: z.number().int().positive().optional().nullable(),
  catatan: z.string().max(255).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const itemId = BigInt(id);

    const existing = await prisma.itemKeranjang.findFirst({
      where: { id: itemId, keranjang: { user_id: user.id } },
      include: {
        produk: {
          include: {
            harga: { where: { aktif: true }, orderBy: { tanggal_berlaku: "desc" }, take: 1 },
            stok: true,
          },
        },
      },
    });

    if (!existing) return jsonError("Item keranjang tidak ditemukan", 404);

    const body = await req.json();
    const parsed = updateCartItemSchema.safeParse(body);
    if (!parsed.success) return jsonError("Input tidak valid", 400);

    const produk = existing.produk;
    const hargaSatuan = produk.harga[0]?.harga_jual ?? existing.harga_satuan;

    let jumlah = existing.jumlah;
    let berat_gram = existing.berat_gram;
    let nominal = existing.nominal;
    let qty_nominal = existing.qty_nominal;
    let subtotal = existing.subtotal;

    if (produk.tipe_pembelian === TipePembelian.FIXED) {
      jumlah = parsed.data.jumlah ?? existing.jumlah ?? 1;
      berat_gram = null;
      nominal = null;
      qty_nominal = null;
      subtotal = hargaSatuan * jumlah;
    } else if (parsed.data.nominal !== undefined && parsed.data.nominal !== null) {
      nominal = parsed.data.nominal;
      qty_nominal = parsed.data.qty_nominal ?? existing.qty_nominal ?? 1;
      berat_gram = null;
      jumlah = null;
      subtotal = nominal * qty_nominal;
    } else if (parsed.data.berat_gram !== undefined && parsed.data.berat_gram !== null) {
      berat_gram = parsed.data.berat_gram;
      if (produk.minimal_gram && berat_gram < produk.minimal_gram) {
        return jsonError(`Minimal berat ${produk.minimal_gram} gram`, 400);
      }
      if (produk.maksimal_gram && berat_gram > produk.maksimal_gram) {
        return jsonError(`Maksimal berat ${produk.maksimal_gram} gram`, 400);
      }
      nominal = null;
      qty_nominal = null;
      jumlah = null;
      subtotal = Math.round((berat_gram / 1000) * hargaSatuan);
    } else if (parsed.data.qty_nominal !== undefined && existing.nominal) {
      qty_nominal = parsed.data.qty_nominal ?? 1;
      subtotal = existing.nominal * qty_nominal;
    }

    const needed = calculateRequiredStockUnits({
      tipe_pembelian: produk.tipe_pembelian,
      jumlah,
      berat_gram,
      nominal,
      qty_nominal,
      harga_jual: hargaSatuan,
    });
    const available = getAvailableStockNumber(produk.stok);
    if (available < needed) {
      return jsonError(
        `Stok tidak mencukupi (tersedia: ${available} ${produk.stok?.satuan_stok ?? ""})`,
        400
      );
    }

    const updated = await prisma.itemKeranjang.update({
      where: { id: itemId },
      data: {
        jumlah,
        berat_gram,
        nominal,
        qty_nominal,
        harga_satuan: hargaSatuan,
        subtotal,
        catatan: parsed.data.catatan !== undefined ? parsed.data.catatan : existing.catatan,
      },
    });

    return jsonOk(updated, "Keranjang diperbarui");
  } catch (err) {
    console.error("PATCH /api/cart/items/[id] error:", err);
    return jsonError("Gagal memperbarui item keranjang", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const itemId = BigInt(id);

    const existing = await prisma.itemKeranjang.findFirst({
      where: { id: itemId, keranjang: { user_id: user.id } },
    });
    if (!existing) return jsonError("Item keranjang tidak ditemukan", 404);

    await prisma.itemKeranjang.delete({ where: { id: itemId } });
    return jsonOk({ deleted: true }, "Item dihapus dari keranjang");
  } catch (err) {
    console.error("DELETE /api/cart/items/[id] error:", err);
    return jsonError("Gagal menghapus item keranjang", 500);
  }
}
