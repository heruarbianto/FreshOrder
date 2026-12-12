import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { releaseOrderReservedStock } from "@/lib/stock";
import { createNotification } from "@/lib/notifications";
import { jsonError, jsonOk } from "@/lib/serialize";
import {
  RoleUser,
  StatusPembayaran,
  StatusPesanan,
} from "@/app/generated/prisma/enums";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ invoice: string }> }
) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const { invoice } = await context.params;

    const isNumeric = /^\d+$/.test(invoice);
    const order = await prisma.pesanan.findFirst({
      where: isNumeric ? { id: BigInt(invoice) } : { nomor_invoice: invoice },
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
                kategori: true,
              },
            },
          },
        },
        pembayaran: {
          orderBy: { dibuat_pada: "desc" },
          include: {
            metode_pembayaran: true,
            log: { orderBy: { dibuat_pada: "desc" } },
            callback: { orderBy: { diterima_pada: "desc" } },
            refund: { orderBy: { dibuat_pada: "desc" } },
          },
        },
        pengiriman: {
          orderBy: { dibuat_pada: "desc" },
          include: {
            kurir: { select: { id: true, nama: true, no_hp: true } },
          },
        },
        verifikasi_cod: {
          orderBy: { dibuat_pada: "desc" },
        },
        log_status: {
          orderBy: { dibuat_pada: "desc" },
          include: {
            user: { select: { id: true, nama: true, role: true } },
          },
        },
        voucher: {
          include: { voucher: true },
        },
      },
    });

    if (!order) return jsonError("Pesanan tidak ditemukan", 404);

    // Authorization check
    const isOwner = order.user_id === user.id;
    const isAssignedKurir =
      user.role === RoleUser.KURIR && order.kurir_id === user.id;
    const isAdmin = user.role === RoleUser.ADMIN;

    if (!isOwner && !isAssignedKurir && !isAdmin) {
      return jsonError("Anda tidak berhak mengakses pesanan ini", 403);
    }

    return jsonOk(order);
  } catch (err) {
    console.error("GET /api/orders/[invoice] error:", err);
    return jsonError("Gagal memuat detail pesanan", 500);
  }
}

/**
 * Customer cancels own PENDING order -> releases reserved stock.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ invoice: string }> }
) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const { invoice } = await context.params;
    const body = await req.json().catch(() => ({}));
    const alasan = String(body.alasan || "Dibatalkan oleh pelanggan");

    const order = await prisma.pesanan.findUnique({
      where: { nomor_invoice: invoice },
      include: { pembayaran: { orderBy: { dibuat_pada: "desc" }, take: 1 } },
    });

    if (!order) return jsonError("Pesanan tidak ditemukan", 404);
    if (order.user_id !== user.id && user.role !== RoleUser.ADMIN) {
      return jsonError("Akses ditolak", 403);
    }
    if (order.status_pesanan !== StatusPesanan.PENDING) {
      return jsonError(
        "Hanya pesanan berstatus PENDING yang dapat dibatalkan pelanggan",
        400
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.pesanan.update({
        where: { id: order.id },
        data: {
          status_pesanan: StatusPesanan.DIBATALKAN,
          status_pembayaran: StatusPembayaran.CANCELED,
          dibatalkan_pada: new Date(),
        },
      });

      const latestPay = order.pembayaran[0];
      if (latestPay) {
        await tx.pembayaran.update({
          where: { id: latestPay.id },
          data: { status_pembayaran: StatusPembayaran.CANCELED },
        });
        await tx.logPembayaran.create({
          data: {
            pembayaran_id: latestPay.id,
            status_sebelum: latestPay.status_pembayaran,
            status_sesudah: StatusPembayaran.CANCELED,
            catatan: alasan,
          },
        });
      }

      await releaseOrderReservedStock(tx, {
        pesanan_id: order.id,
        user_id: user.id,
        terjual: false,
        keterangan: `Release stok reservasi karena pembatalan pesanan ${order.nomor_invoice}`,
      });

      await tx.logStatusPesanan.create({
        data: {
          pesanan_id: order.id,
          user_id: user.id,
          status: StatusPesanan.DIBATALKAN,
          catatan: alasan,
        },
      });

      return p;
    });

    await createNotification(
      order.user_id,
      `Pesanan ${order.nomor_invoice} Dibatalkan`,
      `Pesanan telah dibatalkan. Stok reservasi telah dilepaskan kembali.`
    );

    return jsonOk(updated, "Pesanan berhasil dibatalkan");
  } catch (err) {
    console.error("PATCH /api/orders/[invoice] error:", err);
    return jsonError("Gagal membatalkan pesanan", 500);
  }
}
