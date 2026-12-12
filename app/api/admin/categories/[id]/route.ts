import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser } from "@/app/generated/prisma/enums";

const updateSchema = z.object({
  nama: z.string().min(2).max(80).trim().optional(),
  icon: z.string().max(20).optional().nullable(),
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
    if (!parsed.success) return jsonError("Data kategori tidak valid", 400);

    const updated = await prisma.kategori.update({
      where: { id: BigInt(id) },
      data: parsed.data,
    });
    return jsonOk(updated, "Kategori diperbarui");
  } catch (err) {
    console.error("PATCH /api/admin/categories/[id] error:", err);
    return jsonError("Gagal memperbarui kategori", 500);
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
    const count = await prisma.produk.count({ where: { kategori_id: BigInt(id) } });
    if (count > 0) {
      return jsonError("Kategori masih memiliki produk aktif", 400);
    }

    await prisma.kategori.delete({ where: { id: BigInt(id) } });
    return jsonOk({ deleted: true }, "Kategori dihapus");
  } catch (err) {
    console.error("DELETE /api/admin/categories/[id] error:", err);
    return jsonError("Gagal menghapus kategori", 500);
  }
}
