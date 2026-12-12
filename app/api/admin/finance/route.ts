import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { createNotification } from "@/lib/notifications";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser, StatusPembayaran, StatusPesanan } from "@/app/generated/prisma/enums";

export async function GET() {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const [
      pengeluaran,
      laporanPendapatan,
      laporanLabaRugi,
      refunds,
      completedOrders,
    ] = await Promise.all([
      prisma.pengeluaran.findMany({
        orderBy: { tanggal_pengeluaran: "desc" },
        include: { user: { select: { id: true, nama: true } } },
        take: 100,
      }),
      prisma.laporanPendapatan.findMany({
        orderBy: { tanggal_laporan: "desc" },
        take: 30,
      }),
      prisma.laporanLabaRugi.findMany({
        orderBy: { tanggal_laporan: "desc" },
        take: 30,
      }),
      prisma.refundPembayaran.findMany({
        orderBy: { dibuat_pada: "desc" },
        include: {
          pembayaran: {
            include: {
              pesanan: {
                select: {
                  id: true,
                  nomor_invoice: true,
                  user: { select: { id: true, nama: true, no_hp: true } },
                },
              },
            },
          },
        },
        take: 50,
      }),
      prisma.pesanan.findMany({
        where: {
          status_pesanan: { not: StatusPesanan.DIBATALKAN },
          status_pembayaran: StatusPembayaran.PAID,
        },
        include: { item: true },
      }),
    ]);

    const totalPendapatan = completedOrders.reduce((s, o) => s + o.total_akhir, 0);
    const totalOngkir = completedOrders.reduce((s, o) => s + o.biaya_pengiriman, 0);
    const totalBiayaLayanan = completedOrders.reduce(
      (s, o) => s + o.biaya_layanan + o.biaya_aplikasi,
      0
    );
    const totalModal = completedOrders.reduce(
      (s, o) =>
        s +
        o.item.reduce((sum, i) => {
          const factor =
            i.tipe_pembelian === "WEIGHT" && i.qty && i.qty > 10
              ? i.qty / 1000
              : (i.qty ?? 1);
          return sum + Math.round(i.harga_modal * factor);
        }, 0),
      0
    );
    const totalPengeluaran = pengeluaran.reduce((s, e) => s + e.jumlah, 0);
    const labaKotor = totalPendapatan - totalModal;
    const labaBersih = labaKotor - totalPengeluaran;

    return jsonOk({
      summary: {
        totalPesananLunas: completedOrders.length,
        totalPendapatan,
        totalModal,
        labaKotor,
        totalOngkir,
        totalBiayaLayanan,
        totalPengeluaran,
        labaBersih,
      },
      pengeluaran,
      laporanPendapatan,
      laporanLabaRugi,
      refunds,
    });
  } catch (err) {
    console.error("GET /api/admin/finance error:", err);
    return jsonError("Gagal memuat data keuangan", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const { action } = body;

    if (action === "CREATE_EXPENSE") {
      const created = await prisma.pengeluaran.create({
        data: {
          user_id: user.id,
          judul: String(body.judul),
          kategori: String(body.kategori || "Operasional"),
          jumlah: Number(body.jumlah),
          catatan: body.catatan ? String(body.catatan) : null,
          tanggal_pengeluaran: body.tanggal_pengeluaran
            ? new Date(body.tanggal_pengeluaran)
            : new Date(),
        },
      });
      return jsonOk(created, "Pengeluaran berhasil dicatat", 201);
    }

    if (action === "GENERATE_REPORT") {
      const targetDate = body.tanggal ? new Date(body.tanggal) : new Date();
      const start = new Date(targetDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(targetDate);
      end.setHours(23, 59, 59, 999);

      const [orders, expenses] = await Promise.all([
        prisma.pesanan.findMany({
          where: {
            dibuat_pada: { gte: start, lte: end },
            status_pesanan: { not: StatusPesanan.DIBATALKAN },
            status_pembayaran: StatusPembayaran.PAID,
          },
          include: { item: true },
        }),
        prisma.pengeluaran.findMany({
          where: { tanggal_pengeluaran: { gte: start, lte: end } },
        }),
      ]);

      const totalPendapatan = orders.reduce((s, o) => s + o.total_akhir, 0);
      const totalOngkir = orders.reduce((s, o) => s + o.biaya_pengiriman, 0);
      const totalBiayaLayanan = orders.reduce(
        (s, o) => s + o.biaya_layanan + o.biaya_aplikasi,
        0
      );
      const totalModal = orders.reduce(
        (s, o) =>
          s +
          o.item.reduce((sum, i) => {
            const factor =
              i.tipe_pembelian === "WEIGHT" && i.qty && i.qty > 10
                ? i.qty / 1000
                : (i.qty ?? 1);
            return sum + Math.round(i.harga_modal * factor);
          }, 0),
        0
      );
      const totalKeuntungan = totalPendapatan - totalModal;
      const totalPengeluaran = expenses.reduce((s, e) => s + e.jumlah, 0);
      const labaBersih = totalKeuntungan - totalPengeluaran;

      const [repPendapatan, repLabaRugi] = await prisma.$transaction([
        prisma.laporanPendapatan.create({
          data: {
            tanggal_laporan: start,
            total_pesanan: orders.length,
            total_pendapatan: totalPendapatan,
            total_modal: totalModal,
            total_keuntungan: totalKeuntungan,
            total_ongkir: totalOngkir,
            total_biaya_layanan: totalBiayaLayanan,
          },
        }),
        prisma.laporanLabaRugi.create({
          data: {
            tanggal_laporan: start,
            total_pemasukan: totalPendapatan,
            total_pengeluaran: totalModal + totalPengeluaran,
            laba_bersih: labaBersih,
          },
        }),
      ]);

      return jsonOk(
        { repPendapatan, repLabaRugi },
        "Laporan pendapatan & laba rugi harian berhasil digenerate",
        201
      );
    }

    if (action === "PROCESS_REFUND") {
      const refundId = BigInt(body.refund_id);
      const refund = await prisma.refundPembayaran.findUnique({
        where: { id: refundId },
        include: {
          pembayaran: { include: { pesanan: true } },
        },
      });
      if (!refund) return jsonError("Data refund tidak ditemukan", 404);

      const now = new Date();
      await prisma.$transaction(async (tx) => {
        await tx.refundPembayaran.update({
          where: { id: refundId },
          data: { status_refund: "COMPLETED", direfund_pada: now },
        });
        await tx.pembayaran.update({
          where: { id: refund.pembayaran_id },
          data: { status_pembayaran: StatusPembayaran.REFUNDED },
        });
        await tx.pesanan.update({
          where: { id: refund.pembayaran.pesanan_id },
          data: { status_pembayaran: StatusPembayaran.REFUNDED },
        });
        await tx.logPembayaran.create({
          data: {
            pembayaran_id: refund.pembayaran_id,
            status_sebelum: refund.pembayaran.status_pembayaran,
            status_sesudah: StatusPembayaran.REFUNDED,
            catatan: `Refund diproses oleh admin ${user.nama}: ${refund.alasan}`,
          },
        });
      });

      await createNotification(
        refund.pembayaran.pesanan.user_id,
        `Refund ${refund.pembayaran.pesanan.nomor_invoice} Selesai`,
        `Pengembalian dana untuk pesanan ${refund.pembayaran.pesanan.nomor_invoice} telah diproses.`
      );

      return jsonOk({ refunded: true }, "Refund berhasil diproses");
    }

    return jsonError("Action tidak dikenal", 400);
  } catch (err) {
    console.error("POST /api/admin/finance error:", err);
    return jsonError("Gagal memproses aksi keuangan", 500);
  }
}
