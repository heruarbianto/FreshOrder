import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { verifyCallbackSignature } from "@/lib/payment";
import { releaseOrderReservedStock } from "@/lib/stock";
import { createNotification, notifyAdmins } from "@/lib/notifications";
import { formatRupiah, jsonError, jsonOk } from "@/lib/serialize";
import {
  StatusPembayaran,
  StatusPesanan,
} from "@/app/generated/prisma/enums";

const callbackSchema = z.object({
  external_id: z.string().min(1),
  status: z.enum(["PAID", "FAILED", "EXPIRED"]),
  provider: z.string().optional(),
  tipe_callback: z.string().default("PAYMENT_NOTIFICATION"),
  signature_key: z.string().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

/**
 * Implements `flowBisnis/Payment Flow.svg`:
 * Callback dari Provider -> Valid Callback?
 * - Ya + Sukses (PAID): Status PAID -> Update Status Pesanan ke DIKONFIRMASI
 * - Gagal / Expired: Status FAILED/EXPIRED -> Batalkan Pesanan + Release Reserved Stock
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = callbackSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Payload callback tidak valid", 400);
    }

    const { external_id, status, provider, tipe_callback, signature_key, payload } =
      parsed.data;

    const pembayaran = await prisma.pembayaran.findFirst({
      where: { external_id },
      include: { pesanan: true },
    });

    if (!pembayaran) {
      return jsonError("Record pembayaran tidak ditemukan", 404);
    }

    const isSignatureValid = verifyCallbackSignature(
      external_id,
      status,
      pembayaran.total_kotor,
      signature_key
    );

    // Always log callback audit record
    await prisma.callbackPembayaran.create({
      data: {
        pembayaran_id: pembayaran.id,
        provider: provider || pembayaran.provider,
        tipe_callback,
        payload: (payload ?? body) as object,
        signature_key: signature_key ?? null,
        valid: isSignatureValid,
      },
    });

    if (!isSignatureValid) {
      await prisma.logPembayaran.create({
        data: {
          pembayaran_id: pembayaran.id,
          status_sebelum: pembayaran.status_pembayaran,
          status_sesudah: pembayaran.status_pembayaran,
          catatan: "Callback ditolak: signature tidak valid",
        },
      });
      return jsonError("Signature callback tidak valid", 401);
    }

    if (pembayaran.status_pembayaran === StatusPembayaran.PAID) {
      return jsonOk(
        { alreadyPaid: true, status: StatusPembayaran.PAID },
        "Pembayaran sudah berstatus PAID"
      );
    }

    const previousStatus = pembayaran.status_pembayaran;
    const now = new Date();

    if (status === "PAID") {
      await prisma.$transaction(async (tx) => {
        await tx.pembayaran.update({
          where: { id: pembayaran.id },
          data: {
            status_pembayaran: StatusPembayaran.PAID,
            dibayar_pada: now,
          },
        });

        await tx.logPembayaran.create({
          data: {
            pembayaran_id: pembayaran.id,
            status_sebelum: previousStatus,
            status_sesudah: StatusPembayaran.PAID,
            catatan: `Callback valid (${provider || pembayaran.provider}) - Pembayaran lunas`,
          },
        });

        // Update Status Pesanan ke DIKONFIRMASI (Payment Flow)
        await tx.pesanan.update({
          where: { id: pembayaran.pesanan_id },
          data: {
            status_pembayaran: StatusPembayaran.PAID,
            status_pesanan: StatusPesanan.DIKONFIRMASI,
            dikonfirmasi_pada: now,
          },
        });

        await tx.logStatusPesanan.create({
          data: {
            pesanan_id: pembayaran.pesanan_id,
            user_id: pembayaran.pesanan.user_id,
            status: StatusPesanan.DIKONFIRMASI,
            catatan: "Pembayaran terverifikasi otomatis oleh Payment Gateway (PAID)",
          },
        });
      });

      await Promise.all([
        createNotification(
          pembayaran.pesanan.user_id,
          `Pembayaran ${pembayaran.pesanan.nomor_invoice} Berhasil!`,
          `Pembayaran ${formatRupiah(pembayaran.total_kotor)} telah diterima. Pesanan otomatis DIKONFIRMASI dan segera diproses.`
        ),
        notifyAdmins(
          `Pembayaran Lunas: ${pembayaran.pesanan.nomor_invoice}`,
          `Pembayaran ${formatRupiah(pembayaran.total_kotor)} lunas via ${pembayaran.channel_pembayaran}. Status pesanan: DIKONFIRMASI.`
        ),
      ]);

      return jsonOk(
        { status_pembayaran: StatusPembayaran.PAID, status_pesanan: StatusPesanan.DIKONFIRMASI },
        "Pembayaran berhasil diverifikasi & pesanan dikonfirmasi!"
      );
    }

    // FAILED or EXPIRED
    const failedEnum =
      status === "EXPIRED" ? StatusPembayaran.EXPIRED : StatusPembayaran.FAILED;

    await prisma.$transaction(async (tx) => {
      await tx.pembayaran.update({
        where: { id: pembayaran.id },
        data: { status_pembayaran: failedEnum },
      });

      await tx.logPembayaran.create({
        data: {
          pembayaran_id: pembayaran.id,
          status_sebelum: previousStatus,
          status_sesudah: failedEnum,
          catatan: `Callback provider: pembayaran ${failedEnum}`,
        },
      });

      await tx.pesanan.update({
        where: { id: pembayaran.pesanan_id },
        data: {
          status_pembayaran: failedEnum,
          status_pesanan: StatusPesanan.DIBATALKAN,
          dibatalkan_pada: now,
        },
      });

      await releaseOrderReservedStock(tx, {
        pesanan_id: pembayaran.pesanan_id,
        user_id: pembayaran.pesanan.user_id,
        terjual: false,
        keterangan: `Release stok reservasi karena pembayaran ${failedEnum} (${pembayaran.pesanan.nomor_invoice})`,
      });

      await tx.logStatusPesanan.create({
        data: {
          pesanan_id: pembayaran.pesanan_id,
          user_id: pembayaran.pesanan.user_id,
          status: StatusPesanan.DIBATALKAN,
          catatan: `Pesanan dibatalkan otomatis karena pembayaran ${failedEnum}`,
        },
      });
    });

    await createNotification(
      pembayaran.pesanan.user_id,
      `Pembayaran ${pembayaran.pesanan.nomor_invoice} ${failedEnum}`,
      `Pembayaran tidak berhasil (${failedEnum}). Pesanan dibatalkan dan stok dikembalikan.`
    );

    return jsonOk(
      { status_pembayaran: failedEnum, status_pesanan: StatusPesanan.DIBATALKAN },
      `Status pembayaran diperbarui menjadi ${failedEnum}`
    );
  } catch (err) {
    console.error("POST /api/payments/callback error:", err);
    return jsonError("Gagal memproses callback pembayaran", 500);
  }
}
