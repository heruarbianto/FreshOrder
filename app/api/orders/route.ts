import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser, StatusPesanan } from "@/app/generated/prisma/enums";

export async function GET(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status");
    const search = searchParams.get("search")?.trim();
    const scope = searchParams.get("scope"); // "admin" | "kurir" | "customer"

    const where: Record<string, unknown> = {};

    if (user.role === RoleUser.ADMIN && scope === "admin") {
      // Admin sees all orders
    } else if (user.role === RoleUser.KURIR && scope === "kurir") {
      where.kurir_id = user.id;
    } else {
      where.user_id = user.id;
    }

    if (
      statusFilter &&
      statusFilter !== "ALL" &&
      Object.values(StatusPesanan).includes(statusFilter as StatusPesanan)
    ) {
      where.status_pesanan = statusFilter;
    }

    if (search) {
      where.OR = [
        { nomor_invoice: { contains: search } },
        { user: { nama: { contains: search } } },
        { user: { no_hp: { contains: search } } },
      ];
    }

    const orders = await prisma.pesanan.findMany({
      where,
      orderBy: { dibuat_pada: "desc" },
      include: {
        user: { select: { id: true, nama: true, no_hp: true, email: true } },
        kurir: { select: { id: true, nama: true, no_hp: true } },
        alamat: true,
        slot_pengiriman: true,
        item: {
          include: {
            produk: {
              include: {
                gambar: { orderBy: { urutan: "asc" }, take: 1 },
              },
            },
          },
        },
        pembayaran: {
          orderBy: { dibuat_pada: "desc" },
          take: 1,
          include: { metode_pembayaran: true, refund: true },
        },
        pengiriman: {
          orderBy: { dibuat_pada: "desc" },
          take: 1,
        },
        verifikasi_cod: {
          orderBy: { dibuat_pada: "desc" },
          take: 1,
        },
      },
      take: 100,
    });

    return jsonOk(orders);
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return jsonError("Gagal memuat daftar pesanan", 500);
  }
}
