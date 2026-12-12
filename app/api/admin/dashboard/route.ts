import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { getStoreStatus } from "@/lib/store-status";
import { getAvailableStockNumber } from "@/lib/stock";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser, StatusPesanan } from "@/app/generated/prisma/enums";

export async function GET() {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const storeStatus = await getStoreStatus();
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [
      allOrders,
      recentOrders,
      stocks,
      expenses7d,
      counts,
      pendingRefunds,
    ] = await Promise.all([
      prisma.pesanan.findMany({
        where: { dibuat_pada: { gte: sevenDaysAgo } },
        include: { item: true },
        orderBy: { dibuat_pada: "asc" },
      }),
      prisma.pesanan.findMany({
        orderBy: { dibuat_pada: "desc" },
        take: 8,
        include: {
          user: { select: { id: true, nama: true, no_hp: true } },
          kurir: { select: { id: true, nama: true } },
          pembayaran: { orderBy: { dibuat_pada: "desc" }, take: 1 },
        },
      }),
      prisma.stokProduk.findMany({
        include: {
          produk: {
            select: { id: true, nama: true, sku: true, tipe_pembelian: true, aktif: true },
          },
        },
      }),
      prisma.pengeluaran.findMany({
        where: { tanggal_pengeluaran: { gte: sevenDaysAgo } },
      }),
      prisma.pesanan.groupBy({
        by: ["status_pesanan"],
        _count: { _all: true },
      }),
      prisma.refundPembayaran.count({
        where: { status_refund: "PENDING" },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const c of counts) {
      statusCounts[c.status_pesanan] = c._count._all;
    }

    const todayOrders = allOrders.filter((o) => new Date(o.dibuat_pada) >= startOfToday);
    const todayValidOrders = todayOrders.filter(
      (o) => o.status_pesanan !== StatusPesanan.DIBATALKAN
    );
    const todayRevenue = todayValidOrders.reduce((s, o) => s + o.total_akhir, 0);
    const todayCost = todayValidOrders.reduce(
      (s, o) =>
        s +
        o.item.reduce((isum, i) => {
          const factor = i.tipe_pembelian === "WEIGHT" && i.qty && i.qty > 10 ? i.qty / 1000 : (i.qty ?? 1);
          return isum + Math.round(i.harga_modal * factor);
        }, 0),
      0
    );
    const todayExpense = expenses7d
      .filter((e) => new Date(e.tanggal_pengeluaran) >= startOfToday)
      .reduce((s, e) => s + e.jumlah, 0);

    // 7-day chart series
    const chartData = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(sevenDaysAgo);
      day.setDate(sevenDaysAgo.getDate() + i);
      const nextDay = new Date(day);
      nextDay.setDate(day.getDate() + 1);

      const dayOrders = allOrders.filter((o) => {
        const d = new Date(o.dibuat_pada);
        return d >= day && d < nextDay && o.status_pesanan !== StatusPesanan.DIBATALKAN;
      });
      const dayExp = expenses7d.filter((e) => {
        const d = new Date(e.tanggal_pengeluaran);
        return d >= day && d < nextDay;
      });

      chartData.push({
        label: new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric" }).format(day),
        revenue: dayOrders.reduce((s, o) => s + o.total_akhir, 0),
        expense: dayExp.reduce((s, e) => s + e.jumlah, 0),
        orders: dayOrders.length,
      });
    }

    const lowStockItems = stocks
      .filter((s) => s.produk.aktif)
      .map((s) => ({
        produk_id: s.produk_id,
        nama: s.produk.nama,
        sku: s.produk.sku,
        jumlah_stok: Number(s.jumlah_stok),
        stok_reserved: Number(s.stok_reserved),
        stok_tersedia: getAvailableStockNumber(s),
        satuan_stok: s.satuan_stok,
      }))
      .filter((s) => s.stok_tersedia <= 10)
      .sort((a, b) => a.stok_tersedia - b.stok_tersedia)
      .slice(0, 8);

    const activeOrdersCount =
      (statusCounts.PENDING ?? 0) +
      (statusCounts.DIKONFIRMASI ?? 0) +
      (statusCounts.DIBELANJAKAN ?? 0) +
      (statusCounts.DIKEMAS ?? 0) +
      (statusCounts.DIANTAR ?? 0);

    return jsonOk({
      storeStatus,
      kpis: {
        todayOrders: todayOrders.length,
        todayRevenue,
        todayEstimatedProfit: todayRevenue - todayCost - todayExpense,
        activeOrders: activeOrdersCount,
        lowStockCount: lowStockItems.length,
        pendingRefunds,
      },
      statusCounts,
      chartData,
      lowStockItems,
      recentOrders,
    });
  } catch (err) {
    console.error("GET /api/admin/dashboard error:", err);
    return jsonError("Gagal memuat dashboard admin", 500);
  }
}
