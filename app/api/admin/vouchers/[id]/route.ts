import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { JenisVoucher, RoleUser } from "@/app/generated/prisma/enums";

const updateSchema = z.object({
  kode: z.string().min(3).max(40).trim().toUpperCase().optional(),
  jenis: z.enum(["PERSEN", "NOMINAL"]).optional(),
  nilai: z.number().int().positive().optional(),
  minimum_belanja: z.number().int().nonnegative().optional().nullable(),
  maksimal_diskon: z.number().int().positive().optional().nullable(),
  batas_penggunaan: z.number().int().positive().optional().nullable(),
  expired_pada: z.string().optional().nullable(),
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
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) return jsonError("Data voucher tidak valid", 400);

    const d = parsed.data;
    const updated = await prisma.voucher.update({
      where: { id: BigInt(id) },
      data: {
        ...(d.kode ? { kode: d.kode } : {}),
        ...(d.jenis ? { jenis: d.jenis as JenisVoucher } : {}),
        ...(d.nilai !== undefined ? { nilai: d.nilai } : {}),
        ...(d.minimum_belanja !== undefined ? { minimum_belanja: d.minimum_belanja } : {}),
        ...(d.maksimal_diskon !== undefined ? { maksimal_diskon: d.maksimal_diskon } : {}),
        ...(d.batas_penggunaan !== undefined ? { batas_penggunaan: d.batas_penggunaan } : {}),
        ...(d.expired_pada !== undefined
          ? { expired_pada: d.expired_pada ? new Date(d.expired_pada) : null }
          : {}),
        ...(d.aktif !== undefined ? { aktif: d.aktif } : {}),
      },
    });
    return jsonOk(updated, "Voucher diperbarui");
  } catch (err) {
    console.error("PATCH /api/admin/vouchers/[id] error:", err);
    return jsonError("Gagal memperbarui voucher", 500);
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
    await prisma.voucher.delete({ where: { id: BigInt(id) } });
    return jsonOk({ deleted: true }, "Voucher dihapus");
  } catch (err) {
    console.error("DELETE /api/admin/vouchers/[id] error:", err);
    return jsonError("Gagal menghapus voucher", 500);
  }
}
