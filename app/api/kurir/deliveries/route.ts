import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser, StatusPengiriman } from "@/app/generated/prisma/enums";

export async function GET(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.KURIR, RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { searchParams } = new URL(req.url);
    const filterStatus = searchParams.get("status");

    const where: Record<string, unknown> = {};
    if (user.role === RoleUser.KURIR) {
      where.kurir_id = user.id;
    }
    if (
      filterStatus &&
      filterStatus !== "ALL" &&
      Object.values(StatusPengiriman).includes(filterStatus as StatusPengiriman)
    ) {
      where.status_pengiriman = filterStatus;
    }

    const deliveries = await prisma.pengiriman.findMany({
      where,
      orderBy: { dibuat_pada: "desc" },
      include: {
        kurir: { select: { id: true, nama: true, no_hp: true } },
        pesanan: {
          include: {
            user: { select: { id: true, nama: true, no_hp: true } },
            alamat: true,
            slot_pengiriman: true,
            item: true,
            pembayaran: { orderBy: { dibuat_pada: "desc" }, take: 1 },
            verifikasi_cod: { orderBy: { dibuat_pada: "desc" }, take: 1 },
          },
        },
      },
      take: 100,
    });

    return jsonOk(deliveries);
  } catch (err) {
    console.error("GET /api/kurir/deliveries error:", err);
    return jsonError("Gagal memuat daftar pengiriman", 500);
  }
}
