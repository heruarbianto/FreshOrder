import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { calculateRequiredStockUnits, getAvailableStockNumber } from "@/lib/stock";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function GET() {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    let cart = await prisma.keranjang.findUnique({
      where: { user_id: user.id },
      include: {
        item: {
          orderBy: { dibuat_pada: "desc" },
          include: {
            produk: {
              include: {
                kategori: true,
                gambar: { orderBy: { urutan: "asc" }, take: 1 },
                harga: {
                  where: { aktif: true },
                  orderBy: { tanggal_berlaku: "desc" },
                  take: 1,
                },
                stok: true,
              },
            },
          },
        },
      },
    });

    if (!cart) {
      cart = await prisma.keranjang.create({
        data: { user_id: user.id },
        include: {
          item: {
            include: {
              produk: {
                include: {
                  kategori: true,
                  gambar: { orderBy: { urutan: "asc" }, take: 1 },
                  harga: { where: { aktif: true }, orderBy: { tanggal_berlaku: "desc" }, take: 1 },
                  stok: true,
                },
              },
            },
          },
        },
      });
    }

    const items = cart.item.map((item) => {
      const hargaAktif = item.produk.harga[0]?.harga_jual ?? item.harga_satuan;
      const stokTersedia = getAvailableStockNumber(item.produk.stok);
      const needed = calculateRequiredStockUnits({
        tipe_pembelian: item.produk.tipe_pembelian,
        jumlah: item.jumlah,
        berat_gram: item.berat_gram,
        nominal: item.nominal,
        qty_nominal: item.qty_nominal,
        harga_jual: hargaAktif,
      });
      const stokCukup = item.produk.aktif && item.produk.tersedia && stokTersedia >= needed;

      return {
        ...item,
        harga_aktif: hargaAktif,
        stok_tersedia: stokTersedia,
        stok_dibutuhkan: needed,
        stok_cukup: stokCukup,
      };
    });

    const subtotal = items.reduce((sum, i) => sum + i.subtotal, 0);
    const hasStockIssue = items.some((i) => !i.stok_cukup);

    return jsonOk({
      id: cart.id,
      items,
      itemCount: items.length,
      subtotal,
      hasStockIssue,
    });
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return jsonError("Gagal memuat keranjang", 500);
  }
}
