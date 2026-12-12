import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";

const updateAddressSchema = z.object({
  label: z.string().min(1).max(50).optional(),
  nama_penerima: z.string().min(2).max(100).optional(),
  no_hp_penerima: z.string().min(9).max(20).optional(),
  provinsi: z.string().min(1).optional(),
  kota: z.string().min(1).optional(),
  kecamatan: z.string().min(1).optional(),
  kelurahan: z.string().min(1).optional(),
  kode_pos: z.string().min(4).max(10).optional(),
  detail_alamat: z.string().min(5).optional(),
  catatan: z.string().optional().nullable(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  default_alamat: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const alamatId = BigInt(id);

    const existing = await prisma.alamat.findFirst({
      where: { id: alamatId, user_id: user.id },
    });
    if (!existing) return jsonError("Alamat tidak ditemukan", 404);

    const body = await req.json();
    const parsed = updateAddressSchema.safeParse(body);
    if (!parsed.success) return jsonError("Data alamat tidak valid", 400);

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.data.default_alamat) {
        await tx.alamat.updateMany({
          where: { user_id: user.id },
          data: { default_alamat: false },
        });
      }
      return tx.alamat.update({
        where: { id: alamatId },
        data: parsed.data,
      });
    });

    return jsonOk(updated, "Alamat berhasil diperbarui");
  } catch (err) {
    console.error("PATCH /api/addresses/[id] error:", err);
    return jsonError("Gagal memperbarui alamat", 500);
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
    const alamatId = BigInt(id);

    const existing = await prisma.alamat.findFirst({
      where: { id: alamatId, user_id: user.id },
    });
    if (!existing) return jsonError("Alamat tidak ditemukan", 404);

    const usedInOrder = await prisma.pesanan.count({ where: { alamat_id: alamatId } });
    if (usedInOrder > 0) {
      return jsonError("Alamat sudah dipakai pada riwayat pesanan dan tidak dapat dihapus", 400);
    }

    await prisma.alamat.delete({ where: { id: alamatId } });
    return jsonOk({ deleted: true }, "Alamat berhasil dihapus");
  } catch (err) {
    console.error("DELETE /api/addresses/[id] error:", err);
    return jsonError("Gagal menghapus alamat", 500);
  }
}
