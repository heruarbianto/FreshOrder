import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { releaseOrderReservedStock } from "@/lib/stock";
import { createNotification, notifyAdmins } from "@/lib/notifications";
import { jsonError, jsonOk } from "@/lib/serialize";
import {
  MetodePembayaran,
  RoleUser,
  StatusPembayaran,
  StatusPengiriman,
  StatusPesanan,
} from "@/app/generated/prisma/enums";

const deliveryActionSchema = z.object({
  action: z.enum(["AMBIL_ANTAR", "SAMPAI", "SELESAI", "GAGAL"]),
  foto_bukti: z.string().optional().nullable(),
  catatan: z.string().max(500).optional().nullable(),
  cod_verification: z
    .object({
      url_video_selfie: z.string().optional().nullable(),
      foto_rumah: z.string().optional().nullable(),
      latitude: z.number(),
      longitude: z.number(),
      akurasi_gps: z.number().optional().nullable(),
      info_device: z.string().optional().nullable(),
    })
    .optional(),
});

/**
 * Implements `flowBisnis/Kurir Delivery Flow.svg` & `Order Status & Processing Flow.svg`:
 * - MENUNGGU -> Kurir Ambil Barang (AMBIL_ANTAR) -> DIANTAR
 * - DIANTAR -> Sampai di Lokasi (SAMPAI) -> SAMPAI
 * - SAMPAI -> Metode COD?
 *   - Ya (COD): Verifikasi COD (Video + Foto + GPS) -> Upload Bukti Foto -> SELESAI (atau GAGAL / Batal)
 *   - Tidak (PG): Upload Bukti Foto -> SELESAI
 * - On SELESAI: Update Pesanan SELESAI, release reserved stock + deduct actual stock (terjual=true).
 * - On GAGAL: Update Pengiriman GAGAL, Pesanan DIBATALKAN, release reserved stock (terjual=false) + refund if paid.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, error, status } = await requireUser([RoleUser.KURIR, RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { id } = await context.params;
    const pengirimanId = BigInt(id);

    const body = await req.json();
    const parsed = deliveryActionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Data aksi pengiriman tidak valid", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const delivery = await prisma.pengiriman.findUnique({
      where: { id: pengirimanId },
      include: {
        pesanan: {
          include: {
            pembayaran: { orderBy: { dibuat_pada: "desc" }, take: 1 },
          },
        },
      },
    });

    if (!delivery) return jsonError("Data pengiriman tidak ditemukan", 404);
    if (user.role === RoleUser.KURIR && delivery.kurir_id !== user.id) {
      return jsonError("Pengiriman ini bukan tugas Anda", 403);
    }

    const { action, foto_bukti, catatan, cod_verification } = parsed.data;
    const order = delivery.pesanan;
    const now = new Date();
    const ipAddress =
      req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "127.0.0.1";

    if (action === "AMBIL_ANTAR") {
      if (delivery.status_pengiriman !== StatusPengiriman.MENUNGGU) {
        return jsonError("Pengiriman harus berstatus MENUNGGU untuk mulai diantar", 400);
      }

      const updated = await prisma.$transaction(async (tx) => {
        const d = await tx.pengiriman.update({
          where: { id: pengirimanId },
          data: {
            status_pengiriman: StatusPengiriman.DIANTAR,
            mulai_pada: now,
            catatan: catatan ?? delivery.catatan,
          },
        });
        await tx.pesanan.update({
          where: { id: order.id },
          data: {
            status_pesanan: StatusPesanan.DIANTAR,
            dikirim_pada: now,
          },
        });
        await tx.logStatusPesanan.create({
          data: {
            pesanan_id: order.id,
            user_id: user.id,
            status: StatusPesanan.DIANTAR,
            catatan: catatan || `Kurir ${user.nama} mengambil barang dan mulai mengantar`,
          },
        });
        return d;
      });

      await createNotification(
        order.user_id,
        `Pesanan ${order.nomor_invoice} Sedang Diantar!`,
        `Kurir ${user.nama} sedang menuju alamat Anda.`
      );

      return jsonOk(updated, "Barang diambil, pengiriman dimulai (DIANTAR)");
    }

    if (action === "SAMPAI") {
      if (delivery.status_pengiriman !== StatusPengiriman.DIANTAR) {
        return jsonError("Pengiriman harus berstatus DIANTAR", 400);
      }

      const updated = await prisma.$transaction(async (tx) => {
        const d = await tx.pengiriman.update({
          where: { id: pengirimanId },
          data: {
            status_pengiriman: StatusPengiriman.SAMPAI,
            sampai_pada: now,
            catatan: catatan ?? delivery.catatan,
          },
        });
        await tx.logStatusPesanan.create({
          data: {
            pesanan_id: order.id,
            user_id: user.id,
            status: "SAMPAI",
            catatan: catatan || `Kurir ${user.nama} telah sampai di lokasi tujuan`,
          },
        });
        return d;
      });

      await createNotification(
        order.user_id,
        `Kurir Sudah Sampai (${order.nomor_invoice})`,
        order.metode_pembayaran === MetodePembayaran.COD
          ? "Kurir telah sampai. Mohon siapkan pembayaran COD & verifikasi penerimaan."
          : "Kurir telah sampai di lokasi Anda dengan pesanan segar Anda."
      );

      return jsonOk(updated, "Status diperbarui: SAMPAI di lokasi");
    }

    if (action === "SELESAI") {
      if (
        delivery.status_pengiriman !== StatusPengiriman.SAMPAI &&
        delivery.status_pengiriman !== StatusPengiriman.DIANTAR
      ) {
        return jsonError("Pengiriman belum berstatus SAMPAI", 400);
      }

      const isCod = order.metode_pembayaran === MetodePembayaran.COD;
      if (isCod) {
        if (!cod_verification) {
          return jsonError(
            "Pesanan COD wajib menyertakan data Verifikasi COD (GPS + Foto Rumah / Video Selfie)",
            400
          );
        }
        if (!cod_verification.foto_rumah && !cod_verification.url_video_selfie) {
          return jsonError(
            "Minimal unggah Foto Rumah atau Video Selfie untuk verifikasi COD",
            400
          );
        }
      }

      if (!foto_bukti) {
        return jsonError("Bukti foto serah terima wajib diunggah untuk menyelesaikan pengiriman", 400);
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (isCod && cod_verification) {
          await tx.verifikasiCOD.create({
            data: {
              pesanan_id: order.id,
              url_video_selfie: cod_verification.url_video_selfie ?? null,
              foto_rumah: cod_verification.foto_rumah ?? null,
              latitude: cod_verification.latitude,
              longitude: cod_verification.longitude,
              akurasi_gps: cod_verification.akurasi_gps ?? null,
              info_device:
                cod_verification.info_device || req.headers.get("user-agent") || "Mobile Kurir",
              ip_address: ipAddress,
              diverifikasi_pada: now,
            },
          });

          // Mark COD payment as PAID
          const latestPay = order.pembayaran[0];
          if (latestPay) {
            await tx.pembayaran.update({
              where: { id: latestPay.id },
              data: {
                status_pembayaran: StatusPembayaran.PAID,
                dibayar_pada: now,
              },
            });
            await tx.logPembayaran.create({
              data: {
                pembayaran_id: latestPay.id,
                status_sebelum: latestPay.status_pembayaran,
                status_sesudah: StatusPembayaran.PAID,
                catatan: `Pembayaran COD diterima & diverifikasi oleh kurir ${user.nama}`,
              },
            });
          }
        }

        const d = await tx.pengiriman.update({
          where: { id: pengirimanId },
          data: {
            status_pengiriman: StatusPengiriman.SELESAI,
            sampai_pada: delivery.sampai_pada ?? now,
            foto_bukti,
            catatan: catatan ?? delivery.catatan,
          },
        });

        await tx.pesanan.update({
          where: { id: order.id },
          data: {
            status_pesanan: StatusPesanan.SELESAI,
            status_pembayaran: StatusPembayaran.PAID,
            selesai_pada: now,
          },
        });

        // Release reserved stock + deduct actual stock (terjual = true)
        await releaseOrderReservedStock(tx, {
          pesanan_id: order.id,
          user_id: user.id,
          terjual: true,
          keterangan: `Pesanan ${order.nomor_invoice} SELESAI - stok reservasi dilepas & stok fisik dikurangi`,
        });

        await tx.logStatusPesanan.create({
          data: {
            pesanan_id: order.id,
            user_id: user.id,
            status: StatusPesanan.SELESAI,
            catatan: isCod
              ? `Verifikasi COD berhasil & pesanan diterima pelanggan (${catatan || "OK"})`
              : `Pesanan diterima pelanggan dengan bukti foto (${catatan || "OK"})`,
          },
        });

        return d;
      });

      await Promise.all([
        createNotification(
          order.user_id,
          `Pesanan ${order.nomor_invoice} Selesai!`,
          "Terima kasih telah berbelanja di FreshOrder! Semoga sayuran & bahan pangan Anda selalu segar."
        ),
        notifyAdmins(
          `Pesanan Selesai: ${order.nomor_invoice}`,
          `Kurir ${user.nama} telah menyelesaikan pengiriman pesanan ${order.nomor_invoice}.`
        ),
      ]);

      return jsonOk(updated, "Pengiriman & pesanan berhasil diselesaikan!");
    }

    // action === "GAGAL"
    const updated = await prisma.$transaction(async (tx) => {
      const d = await tx.pengiriman.update({
        where: { id: pengirimanId },
        data: {
          status_pengiriman: StatusPengiriman.GAGAL,
          foto_bukti: foto_bukti ?? delivery.foto_bukti,
          catatan: catatan || "Pengiriman gagal / verifikasi COD gagal",
        },
      });

      const wasPaid = order.status_pembayaran === StatusPembayaran.PAID;

      await tx.pesanan.update({
        where: { id: order.id },
        data: {
          status_pesanan: StatusPesanan.DIBATALKAN,
          status_pembayaran: wasPaid ? StatusPembayaran.PAID : StatusPembayaran.CANCELED,
          dibatalkan_pada: now,
        },
      });

      // Release reserved stock back to available (terjual = false)
      await releaseOrderReservedStock(tx, {
        pesanan_id: order.id,
        user_id: user.id,
        terjual: false,
        keterangan: `Release stok reservasi karena pengiriman GAGAL (${order.nomor_invoice})`,
      });

      const latestPay = order.pembayaran[0];
      if (latestPay) {
        if (wasPaid) {
          // Auto create pending refund record
          await tx.refundPembayaran.create({
            data: {
              pembayaran_id: latestPay.id,
              jumlah_refund: latestPay.total_bersih,
              alasan: catatan || "Pengiriman gagal oleh kurir",
              status_refund: "PENDING",
            },
          });
        } else {
          await tx.pembayaran.update({
            where: { id: latestPay.id },
            data: { status_pembayaran: StatusPembayaran.CANCELED },
          });
          await tx.logPembayaran.create({
            data: {
              pembayaran_id: latestPay.id,
              status_sebelum: latestPay.status_pembayaran,
              status_sesudah: StatusPembayaran.CANCELED,
              catatan: catatan || "Pengiriman / Verifikasi COD gagal",
            },
          });
        }
      }

      await tx.logStatusPesanan.create({
        data: {
          pesanan_id: order.id,
          user_id: user.id,
          status: StatusPesanan.DIBATALKAN,
          catatan: catatan || `Pengiriman GAGAL oleh kurir ${user.nama}`,
        },
      });

      return d;
    });

    await Promise.all([
      createNotification(
        order.user_id,
        `Pengiriman ${order.nomor_invoice} Gagal`,
        `Pesanan dibatalkan (${catatan || "Verifikasi/Pengiriman gagal"}). Jika sudah membayar, refund akan diproses admin.`
      ),
      notifyAdmins(
        `Pengiriman Gagal: ${order.nomor_invoice}`,
        `Kurir ${user.nama} menandai pengiriman gagal: ${catatan || "-"}`
      ),
    ]);

    return jsonOk(updated, "Pengiriman ditandai GAGAL, pesanan dibatalkan & stok dilepas");
  } catch (err) {
    console.error("POST /api/kurir/deliveries/[id]/status error:", err);
    return jsonError("Gagal memperbarui status pengiriman", 500);
  }
}
