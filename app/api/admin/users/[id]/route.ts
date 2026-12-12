import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser } from "@/app/generated/prisma/enums";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const body = await req.json();

    const data: Record<string, unknown> = {};
    if (body.aktif !== undefined) data.aktif = Boolean(body.aktif);
    if (body.role && Object.values(RoleUser).includes(body.role as RoleUser)) {
      data.role = body.role;
    }
    if (body.nama) data.nama = String(body.nama);

    const updated = await prisma.user.update({
      where: { id: BigInt(id) },
      data,
      select: {
        id: true,
        nama: true,
        no_hp: true,
        email: true,
        role: true,
        aktif: true,
      },
    });

    return jsonOk(updated, "Pengguna diperbarui");
  } catch (err) {
    console.error("PATCH /api/admin/users/[id] error:", err);
    return jsonError("Gagal memperbarui pengguna", 500);
  }
}
