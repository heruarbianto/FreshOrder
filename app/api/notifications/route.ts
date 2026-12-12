import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function GET() {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const notifications = await prisma.notifikasi.findMany({
      where: { user_id: user.id },
      orderBy: { dibuat_pada: "desc" },
      take: 50,
    });

    const unreadCount = notifications.filter((n) => !n.dibaca).length;
    return jsonOk({ notifications, unreadCount });
  } catch (err) {
    console.error("GET /api/notifications error:", err);
    return jsonError("Gagal memuat notifikasi", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const body = await req.json().catch(() => ({}));
    if (body.id) {
      await prisma.notifikasi.updateMany({
        where: { id: BigInt(body.id), user_id: user.id },
        data: { dibaca: true },
      });
    } else {
      await prisma.notifikasi.updateMany({
        where: { user_id: user.id, dibaca: false },
        data: { dibaca: true },
      });
    }

    return jsonOk({ updated: true }, "Notifikasi ditandai sudah dibaca");
  } catch (err) {
    console.error("PATCH /api/notifications error:", err);
    return jsonError("Gagal memperbarui notifikasi", 500);
  }
}
