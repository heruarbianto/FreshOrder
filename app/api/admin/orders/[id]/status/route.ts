import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { releaseOrderReservedStock } from "@/lib/stock";
import { createNotification } from "@/lib/notifications";
import { jsonError, jsonOk } from "@/lib/serialize";
import {
  RoleUser,
  StatusPembayaran,
  StatusPengiriman,
  StatusPesanan,
} from "@/app/generated/prisma/enums";

const statusUpdateSchema = z.object({
  status_pesanan: z.enum([
    "DIKONFIRMASI",
    "DIBELANJAKAN",
    "DIKEMAS",
    "DIANTAR",
    "SELESAI",
    "DIBATALKAN",
  ]).optional(),
  kurir_id: z.union([z.string(), z.number()]).optional().nullable(),
  catatan: z.string().max(500).optional().nullable(),
  catatan_admin: z.string().max(500).optional().nullable(),
});

/**
 * Implements `flowBisnis/Order Status & Processing Flow.svg`:
 * PENDING -> DIKONFIRMASI -> DIBELANJAKAN -> DIKEMAS -> Assign Kurir (Pengiriman MENUNGGU) -> DIANTAR -> SELESAI / DIBATALKAN
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const isNumeric = /^\d+$/.test(id);
    const order = await prisma.pesanan.findFirst({
      where: isNumeric ? { id: BigInt(id) } : { nomor_invoice: id },
      include: {
        pembayaran: { orderBy: { dibuat_pada: "desc" }, take: 1 },
        pengiriman: { orderBy: { dibuat_pada: "desc" }, take: 1 },
      },
    });

    if (!order) return jsonError("Pesanan tidak ditemukan", 404);

    const body = await req.json();
    const parsed = statusUpdateSchema.safeParse(body);
    if (!parsed.success) return jsonError("Input status pesanan tidak valid", 400);

    const { status_pesanan, kurir_id, catatan, catatan_admin } = parsed.data;
    const now = new Date();

    // Assign Kurir flow (can happen at DIKEMAS or DIKONFIRMASI/DIBELANJAKAN)
    if (kurir_id && !status_pesanan) {
      const kurirBigInt = BigInt(kurir_id);
      const kurirUser = await prisma.user.findFirst({
        where: { id: kurirBigInt, role: RoleUser.KURIR, aktif: true },
      });
      if (!kurirUser) return jsonError("Kurir tidak ditemukan atau tidak aktif", 404);

      const updated = await prisma.$transaction(async (tx) => {
        const p = await tx.pesanan.update({
          where: { id: order.id },
          data: {
            kurir_id: kurirBigInt,
            catatan_admin: catatan_admin ?? order.catatan_admin,
          },
        });

        const existingDelivery = order.pengiriman[0];
        if (existingDelivery && existingDelivery.status_pengiriman === StatusPengiriman.MENUNGGU) {
          await tx.pengiriman.update({
            where: { id: existingDelivery.id },
            data: { kurir_id: kurirBigInt },
          });
        } else {
          await tx.pengiriman.create({
            data: {
              pesanan_id: order.id,
              kurir_id: kurirBigInt,
              status_pengiriman: StatusPengiriman.MENUNGGU,
              catatan: catatan || `Ditugaskan ke kurir ${kurirUser.nama}`,
            },
          });
        }

        await tx.logStatusPesanan.create({
          data: {
            pesanan_id: order.id,
            user_id: user.id,
            status: "ASSIGN_KURIR",
            catatan: `Pesanan ditugaskan ke kurir ${kurirUser.nama}`,
          },
        });

        return p;
      });

      await Promise.all([
        createNotification(
          kurirBigInt,
          `Tugas Pengiriman Baru: ${order.nomor_invoice}`,
          `Anda ditugaskan mengantar pesanan ${order.nomor_invoice}. Silakan ambil barang di toko.`
        ),
        createNotification(
          order.user_id,
          `Kurir Ditugaskan (${order.nomor_invoice})`,
          `Kurir ${kurirUser.nama} akan segera mengambil & mengantar pesanan Anda.`
        ),
      ]);

      return jsonOk(updated, `Kurir ${kurirUser.nama} berhasil ditugaskan`);
    }

    if (!status_pesanan) {
      if (catatan_admin !== undefined) {
        const updated = await prisma.pesanan.update({
          where: { id: order.id },
          data: { catatan_admin },
        });
        return jsonOk(updated, "Catatan admin diperbarui");
      }
      return jsonError("status_pesanan atau kurir_id wajib diisi", 400);
    }

    const updateData: Record<string, unknown> = {
      status_pesanan,
      ...(catatan_admin !== undefined ? { catatan_admin } : {}),
    };

    if (status_pesanan === StatusPesanan.DIKONFIRMASI) updateData.dikonfirmasi_pada = now;
    if (status_pesanan === StatusPesanan.DIBELANJAKAN) updateData.dibelanjakan_pada = now;
    if (status_pesanan === StatusPesanan.DIKEMAS) updateData.dikemas_pada = now;
    if (status_pesanan === StatusPesanan.DIANTAR) updateData.dikirim_pada = now;
    if (status_pesanan === StatusPesanan.SELESAI) {
      updateData.selesai_pada = now;
      updateData.status_pembayaran = StatusPembayaran.PAID;
    }
    if (status_pesanan === StatusPesanan.DIBATALKAN) {
      updateData.dibatalkan_pada = now;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (kurir_id) {
        updateData.kurir_id = BigInt(kurir_id);
      }

      const p = await tx.pesanan.update({
        where: { id: order.id },
        data: updateData,
      });

      // If assigning kurir simultaneously
      if (kurir_id && order.pengiriman.length === 0) {
        await tx.pengiriman.create({
          data: {
            pesanan_id: order.id,
            kurir_id: BigInt(kurir_id),
            status_pengiriman:
              status_pesanan === StatusPesanan.DIANTAR
                ? StatusPengiriman.DIANTAR
                : StatusPengiriman.MENUNGGU,
            mulai_pada: status_pesanan === StatusPesanan.DIANTAR ? now : null,
          },
        });
      }

      // On SELESAI: release reserved stock + deduct actual stock (terjual=true)
      if (status_pesanan === StatusPesanan.SELESAI) {
        await releaseOrderReservedStock(tx, {
          pesanan_id: order.id,
          user_id: user.id,
          terjual: true,
          keterangan: `Pesanan ${order.nomor_invoice} diselesaikan oleh admin`,
        });

        const latestPay = order.pembayaran[0];
        if (latestPay && latestPay.status_pembayaran !== StatusPembayaran.PAID) {
          await tx.pembayaran.update({
            where: { id: latestPay.id },
            data: { status_pembayaran: StatusPembayaran.PAID, dibayar_pada: now },
          });
          await tx.logPembayaran.create({
            data: {
              pembayaran_id: latestPay.id,
              status_sebelum: latestPay.status_pembayaran,
              status_sesudah: StatusPembayaran.PAID,
              catatan: `Diselesaikan oleh admin ${user.nama}`,
            },
          });
        }
      }

      // On DIBATALKAN: release reserved stock (terjual=false) + auto-refund if already PAID
      if (status_pesanan === StatusPesanan.DIBATALKAN) {
        await releaseOrderReservedStock(tx, {
          pesanan_id: order.id,
          user_id: user.id,
          terjual: false,
          keterangan: `Pesanan ${order.nomor_invoice} dibatalkan oleh admin`,
        });

        const latestPay = order.pembayaran[0];
        if (latestPay) {
          if (order.status_pembayaran === StatusPembayaran.PAID) {
            await tx.refundPembayaran.create({
              data: {
                pembayaran_id: latestPay.id,
                jumlah_refund: latestPay.total_bersih,
                alasan: catatan || "Pesanan dibatalkan oleh admin setelah pembayaran",
                status_refund: "PENDING",
              },
            });
          } else {
            await tx.pembayaran.update({
              where: { id: latestPay.id },
              data: { status_pembayaran: StatusPembayaran.CANCELED },
            });
            await tx.pesanan.update({
              where: { id: order.id },
              data: { status_pembayaran: StatusPembayaran.CANCELED },
            });
            await tx.logPembayaran.create({
              data: {
                pembayaran_id: latestPay.id,
                status_sebelum: latestPay.status_pembayaran,
                status_sesudah: StatusPembayaran.CANCELED,
                catatan: catatan || "Dibatalkan oleh admin",
              },
            });
          }
        }
      }

      await tx.logStatusPesanan.create({
        data: {
          pesanan_id: order.id,
          user_id: user.id,
          status: status_pesanan,
          catatan: catatan || `Status pesanan diubah menjadi ${status_pesanan} oleh ${user.nama}`,
        },
      });

      return p;
    });

    await createNotification(
      order.user_id,
      `Update Pesanan ${order.nomor_invoice}: ${status_pesanan}`,
      catatan || `Status pesanan Anda sekarang: ${status_pesanan}.`
    );

    return jsonOk(updated, `Status pesanan diperbarui ke ${status_pesanan}`);
  } catch (err) {
    console.error("POST /api/admin/orders/[id]/status error:", err);
    return jsonError("Gagal memperbarui status pesanan", 500);
  }
}
