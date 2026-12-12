import { prisma } from "@/app/fungsi/general";
import { getStoreStatus } from "@/lib/store-status";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function GET() {
  try {
    const storeStatus = await getStoreStatus();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [slots, paymentMethods, vouchers, ongkir] = await Promise.all([
      prisma.slotPengiriman.findMany({
        where: { aktif: true },
        orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }],
      }),
      prisma.metodePembayaranTersedia.findMany({
        where: { aktif: true },
        orderBy: { id: "asc" },
      }),
      prisma.voucher.findMany({
        where: {
          aktif: true,
          OR: [{ expired_pada: null }, { expired_pada: { gt: new Date() } }],
        },
        orderBy: { dibuat_pada: "desc" },
        take: 10,
      }),
      prisma.pengaturanOngkir.findFirst({
        where: { aktif: true },
        orderBy: { id: "asc" },
      }),
    ]);

    // Calculate booked count per slot today
    const slotCounts = await prisma.pesanan.groupBy({
      by: ["slot_pengiriman_id"],
      where: {
        slot_pengiriman_id: { not: null },
        status_pesanan: { not: "DIBATALKAN" },
        dibuat_pada: { gte: startOfToday, lte: endOfToday },
      },
      _count: { _all: true },
    });

    const countMap = new Map(
      slotCounts.map((s) => [s.slot_pengiriman_id?.toString(), s._count._all])
    );

    const slotsWithAvailability = slots.map((slot) => {
      const used = countMap.get(slot.id.toString()) ?? 0;
      const remaining = Math.max(0, slot.maksimal_pesanan - used);
      return {
        ...slot,
        terpakai: used,
        sisa_kuota: remaining,
        penuh: remaining <= 0,
      };
    });

    const activeVouchers = vouchers.filter(
      (v) => v.batas_penggunaan === null || v.total_digunakan < v.batas_penggunaan
    );

    return jsonOk({
      storeStatus,
      slots: slotsWithAvailability,
      paymentMethods,
      vouchers: activeVouchers,
      ongkir,
    });
  } catch (err) {
    console.error("GET /api/store/status error:", err);
    return jsonError("Gagal mengambil status toko", 500);
  }
}
