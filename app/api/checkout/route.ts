import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { getStoreStatus } from "@/lib/store-status";
import { calculateShippingForAddress } from "@/lib/shipping";
import {
  calculateRequiredStockUnits,
  getAvailableStockNumber,
  mutateStock,
} from "@/lib/stock";
import {
  generateInvoiceNumber,
  generatePaymentCode,
  generateQrString,
} from "@/lib/payment";
import { createNotification, notifyAdmins } from "@/lib/notifications";
import { formatRupiah, jsonError, jsonOk } from "@/lib/serialize";
import {
  JenisVoucher,
  MetodePembayaran,
  ProviderPembayaran,
  StatusPembayaran,
  StatusPesanan,
  TipeJadwalPengiriman,
  TipeMutasiStok,
  TipePembelian,
} from "@/app/generated/prisma/enums";

const checkoutSchema = z.object({
  alamat_id: z.union([z.string(), z.number()]),
  tipe_jadwal: z.enum(["SLOT_JADWAL", "KAPAN_SAJA", "CUSTOM"]),
  slot_pengiriman_id: z.union([z.string(), z.number()]).optional().nullable(),
  tanggal_custom: z.string().optional().nullable(),
  kode_voucher: z.string().trim().toUpperCase().optional().nullable(),
  metode_pembayaran: z.enum(["COD", "PAYMENT_GATEWAY"]),
  metode_pembayaran_id: z.union([z.string(), z.number()]).optional().nullable(),
  catatan_customer: z.string().max(500).optional().nullable(),
});

const BIAYA_APLIKASI = 1000;

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Data checkout tidak lengkap atau tidak valid", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const input = parsed.data;

    // 1. Cek Status Toko (Toko Buka Tutup Logic)
    const storeStatus = await getStoreStatus();
    if (!storeStatus.isOpen) {
      return jsonError(`Checkout ditolak: ${storeStatus.reason}`, 400, {
        code: "STORE_CLOSED",
        storeStatus,
      });
    }
    const toko = storeStatus.toko!;

    // 2. Ambil Keranjang & Hitung Subtotal
    const cart = await prisma.keranjang.findUnique({
      where: { user_id: user.id },
      include: {
        item: {
          include: {
            produk: {
              include: {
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

    if (!cart || cart.item.length === 0) {
      return jsonError("Keranjang belanja masih kosong", 400);
    }

    // Recompute live prices & subtotal
    const preparedItems = cart.item.map((item) => {
      const activePrice = item.produk.harga[0];
      const hargaJual = activePrice?.harga_jual ?? item.harga_satuan;
      const hargaModal = activePrice?.harga_modal ?? Math.round(hargaJual * 0.7);
      let subtotal = item.subtotal;
      let qty: number | null = null;

      if (item.produk.tipe_pembelian === TipePembelian.FIXED) {
        qty = item.jumlah ?? 1;
        subtotal = hargaJual * qty;
      } else if (item.nominal && item.nominal > 0) {
        const qNom = item.qty_nominal ?? 1;
        subtotal = item.nominal * qNom;
        qty = Number((subtotal / Math.max(1, hargaJual)).toFixed(3));
      } else {
        const gram = item.berat_gram ?? item.produk.minimal_gram ?? 250;
        qty = gram;
        subtotal = Math.round((gram / 1000) * hargaJual);
      }

      const requiredStock = calculateRequiredStockUnits({
        tipe_pembelian: item.produk.tipe_pembelian,
        jumlah: item.jumlah,
        berat_gram: item.berat_gram,
        nominal: item.nominal,
        qty_nominal: item.qty_nominal,
        harga_jual: hargaJual,
      });

      return {
        item,
        hargaJual,
        hargaModal,
        subtotal,
        qty,
        requiredStock,
      };
    });

    const subtotal = preparedItems.reduce((sum, i) => sum + i.subtotal, 0);

    // 3. Validasi Minimum Order
    if (subtotal < toko.minimum_order) {
      return jsonError(
        `Subtotal belanja (${formatRupiah(subtotal)}) belum memenuhi minimum order sebesar ${formatRupiah(toko.minimum_order)}`,
        400,
        { code: "MIN_ORDER_NOT_MET", minimum_order: toko.minimum_order, subtotal }
      );
    }

    // 4. Pilih Alamat Pengiriman & Hitung Jarak & Ongkir (PengaturanOngkir)
    const alamat = await prisma.alamat.findFirst({
      where: { id: BigInt(input.alamat_id), user_id: user.id },
    });
    if (!alamat) {
      return jsonError("Alamat pengiriman tidak ditemukan", 404);
    }

    const shipping = await calculateShippingForAddress(
      alamat.latitude,
      alamat.longitude
    );
    if (!shipping.allowed) {
      return jsonError(shipping.reason || "Alamat di luar jangkauan pengiriman", 400, {
        code: "OUT_OF_RANGE",
        shipping,
      });
    }

    // 5. Validasi Tipe Jadwal Pengiriman (Slot / Kapan Saja / Custom)
    let slotId: bigint | null = null;
    let tanggalCustom: Date | null = null;

    if (input.tipe_jadwal === TipeJadwalPengiriman.SLOT_JADWAL) {
      if (!input.slot_pengiriman_id) {
        return jsonError("Silakan pilih slot jadwal pengiriman", 400);
      }
      slotId = BigInt(input.slot_pengiriman_id);
      const slot = await prisma.slotPengiriman.findUnique({ where: { id: slotId } });
      if (!slot || !slot.aktif) {
        return jsonError("Slot pengiriman tidak tersedia", 400);
      }
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const bookedCount = await prisma.pesanan.count({
        where: {
          slot_pengiriman_id: slotId,
          status_pesanan: { not: StatusPesanan.DIBATALKAN },
          dibuat_pada: { gte: startOfToday },
        },
      });
      if (bookedCount >= slot.maksimal_pesanan) {
        return jsonError(`Kuota slot ${slot.nama} sudah penuh hari ini`, 400);
      }
    } else if (input.tipe_jadwal === TipeJadwalPengiriman.CUSTOM) {
      if (!input.tanggal_custom) {
        return jsonError("Silakan pilih tanggal & jam pengiriman custom", 400);
      }
      tanggalCustom = new Date(input.tanggal_custom);
      if (isNaN(tanggalCustom.getTime())) {
        return jsonError("Format tanggal pengiriman custom tidak valid", 400);
      }
    }

    // 6. Cek Voucher
    let voucherRecord: { id: bigint; kode: string } | null = null;
    let diskon = 0;

    if (input.kode_voucher) {
      const v = await prisma.voucher.findUnique({
        where: { kode: input.kode_voucher },
      });
      if (!v || !v.aktif) {
        return jsonError("Voucher tidak ditemukan atau tidak aktif", 400);
      }
      if (v.expired_pada && new Date(v.expired_pada) < new Date()) {
        return jsonError("Voucher sudah kadaluarsa", 400);
      }
      if (v.batas_penggunaan !== null && v.total_digunakan >= v.batas_penggunaan) {
        return jsonError("Kuota penggunaan voucher sudah habis", 400);
      }
      if (v.minimum_belanja && subtotal < v.minimum_belanja) {
        return jsonError(
          `Minimum belanja voucher adalah ${formatRupiah(v.minimum_belanja)}`,
          400
        );
      }
      if (v.jenis === JenisVoucher.PERSEN) {
        diskon = Math.round((subtotal * v.nilai) / 100);
        if (v.maksimal_diskon) diskon = Math.min(diskon, v.maksimal_diskon);
      } else {
        diskon = v.nilai;
      }
      diskon = Math.min(diskon, subtotal);
      voucherRecord = { id: v.id, kode: v.kode };
    }

    // 7. Resolve Metode Pembayaran Tersedia
    let metodeRecord = input.metode_pembayaran_id
      ? await prisma.metodePembayaranTersedia.findUnique({
          where: { id: BigInt(input.metode_pembayaran_id) },
        })
      : null;

    if (!metodeRecord) {
      if (input.metode_pembayaran === MetodePembayaran.COD) {
        metodeRecord = await prisma.metodePembayaranTersedia.findFirst({
          where: { kode: "COD", aktif: true },
        });
        if (!metodeRecord) {
          metodeRecord = await prisma.metodePembayaranTersedia.create({
            data: { kode: "COD", nama: "Bayar di Tempat (COD)", provider: "COD", biaya_admin: 0, aktif: true },
          });
        }
      } else {
        metodeRecord = await prisma.metodePembayaranTersedia.findFirst({
          where: { kode: { not: "COD" }, aktif: true },
        });
        if (!metodeRecord) {
          metodeRecord = await prisma.metodePembayaranTersedia.create({
            data: { kode: "QRIS", nama: "QRIS Instant", provider: "MIDTRANS", biaya_admin: 1500, aktif: true },
          });
        }
      }
    }

    // 8. Hitung Total Akhir (+ Biaya Layanan + Biaya Aplikasi - Diskon)
    const biayaLayanan = toko.biaya_layanan;
    const biayaAplikasi = BIAYA_APLIKASI;
    const totalAkhir = Math.max(
      0,
      subtotal + shipping.biaya_pengiriman + biayaLayanan + biayaAplikasi - diskon
    );

    // 9. Cek Stok Semua Item + Buat Pesanan + Reserved Stock + Buat Pembayaran (Atomic Transaction)
    const result = await prisma.$transaction(async (tx) => {
      const stockErrors: string[] = [];

      for (const p of preparedItems) {
        const freshStok = await tx.stokProduk.findUnique({
          where: { produk_id: p.item.produk_id },
        });
        const available = getAvailableStockNumber(freshStok);
        if (!p.item.produk.aktif || available < p.requiredStock) {
          stockErrors.push(
            `${p.item.produk.nama} (tersedia: ${available} ${freshStok?.satuan_stok ?? ""}, diminta: ${p.requiredStock})`
          );
        }
      }

      if (stockErrors.length > 0) {
        throw new Error(`STOK_KURANG:${stockErrors.join("; ")}`);
      }

      const invoice = generateInvoiceNumber();
      const isCod = input.metode_pembayaran === MetodePembayaran.COD;
      const initialPaymentStatus = isCod
        ? StatusPembayaran.UNPAID
        : StatusPembayaran.PENDING;

      const pesanan = await tx.pesanan.create({
        data: {
          nomor_invoice: invoice,
          user_id: user.id,
          alamat_id: alamat.id,
          metode_pembayaran: input.metode_pembayaran as MetodePembayaran,
          status_pembayaran: initialPaymentStatus,
          status_pesanan: StatusPesanan.PENDING,
          tipe_jadwal: input.tipe_jadwal as TipeJadwalPengiriman,
          slot_pengiriman_id: slotId,
          tanggal_custom: tanggalCustom,
          jarak_km: shipping.jarak_km,
          biaya_pengiriman: shipping.biaya_pengiriman,
          subtotal,
          biaya_layanan: biayaLayanan,
          biaya_aplikasi: biayaAplikasi,
          diskon,
          total_akhir: totalAkhir,
          catatan_customer: input.catatan_customer ?? null,
          item: {
            create: preparedItems.map((p) => ({
              produk_id: p.item.produk_id,
              nama_produk_snapshot: p.item.produk.nama,
              tipe_pembelian: p.item.produk.tipe_pembelian,
              qty: p.qty,
              harga_satuan: p.hargaJual,
              nominal: p.item.nominal,
              qty_nominal: p.item.qty_nominal,
              harga_modal: p.hargaModal,
              harga_jual: p.hargaJual,
              subtotal: p.subtotal,
              catatan: p.item.catatan,
            })),
          },
        },
        include: {
          item: true,
        },
      });

      // Voucher usage
      if (voucherRecord) {
        await tx.voucherPesanan.create({
          data: {
            pesanan_id: pesanan.id,
            voucher_id: voucherRecord.id,
            jumlah_diskon: diskon,
          },
        });
        await tx.voucher.update({
          where: { id: voucherRecord.id },
          data: { total_digunakan: { increment: 1 } },
        });
      }

      // Reserved Stock (StokMutasi RESERVED)
      for (const p of preparedItems) {
        await mutateStock(tx, {
          produk_id: p.item.produk_id,
          tipe_mutasi: TipeMutasiStok.RESERVED,
          jumlah: p.requiredStock,
          keterangan: `Reservasi stok untuk pesanan ${invoice}`,
          user_id: user.id,
          referensi_id: pesanan.id,
          referensi_tipe: "PESANAN",
        });
      }

      // Log Status Pesanan: PENDING
      await tx.logStatusPesanan.create({
        data: {
          pesanan_id: pesanan.id,
          user_id: user.id,
          status: StatusPesanan.PENDING,
          catatan: isCod
            ? "Pesanan dibuat dengan metode COD (Menunggu konfirmasi & verifikasi kurir)"
            : `Pesanan dibuat via ${metodeRecord!.nama} (Menunggu pembayaran)`,
        },
      });

      // Buat Record Pembayaran (Payment Flow)
      const biayaAdmin = metodeRecord!.biaya_admin;
      const totalKotor = totalAkhir + biayaAdmin;
      const providerEnum = isCod
        ? ProviderPembayaran.COD
        : ((["MIDTRANS", "XENDIT", "TRIPAY", "MANUAL"].includes(
            (metodeRecord!.provider || "").toUpperCase()
          )
            ? (metodeRecord!.provider || "MIDTRANS").toUpperCase()
            : "MIDTRANS") as ProviderPembayaran);

      const externalId = `EXT-${invoice}-${Date.now().toString().slice(-4)}`;
      const kodePembayaran = isCod
        ? null
        : generatePaymentCode(metodeRecord!.kode, invoice);
      const qrString =
        !isCod && metodeRecord!.kode.toUpperCase().includes("QRIS")
          ? generateQrString(invoice, totalKotor)
          : null;
      const expiredPada = isCod
        ? null
        : new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours

      const pembayaran = await tx.pembayaran.create({
        data: {
          pesanan_id: pesanan.id,
          metode_pembayaran_id: metodeRecord!.id,
          provider: providerEnum,
          channel_pembayaran: metodeRecord!.kode,
          kode_pembayaran: kodePembayaran,
          external_id: externalId,
          total_kotor: totalKotor,
          biaya_admin: biayaAdmin,
          total_bersih: totalAkhir,
          url_pembayaran: `/payment/${invoice}`,
          qr_string: qrString,
          expired_pada: expiredPada,
          status_pembayaran: initialPaymentStatus,
          response_gateway: isCod
            ? { mode: "COD", note: "Tunggu verifikasi kurir saat pengantaran" }
            : {
                provider: providerEnum,
                channel: metodeRecord!.kode,
                va_or_code: kodePembayaran,
                expired_at: expiredPada?.toISOString(),
              },
        },
      });

      await tx.logPembayaran.create({
        data: {
          pembayaran_id: pembayaran.id,
          status_sebelum: "INIT",
          status_sesudah: initialPaymentStatus,
          catatan: isCod
            ? "Record pembayaran COD dibuat dengan status UNPAID"
            : `Link & kode pembayaran ${metodeRecord!.nama} berhasil dibuat`,
        },
      });

      // Kosongkan keranjang
      await tx.itemKeranjang.deleteMany({
        where: { keranjang_id: cart.id },
      });

      return { pesanan, pembayaran };
    });

    // Notifications (non-blocking)
    await Promise.all([
      createNotification(
        user.id,
        `Pesanan ${result.pesanan.nomor_invoice} Dibuat`,
        input.metode_pembayaran === MetodePembayaran.COD
          ? `Pesanan COD senilai ${formatRupiah(totalAkhir)} menunggu konfirmasi admin.`
          : `Silakan selesaikan pembayaran senilai ${formatRupiah(result.pembayaran.total_kotor)} sebelum batas waktu.`
      ),
      notifyAdmins(
        `Pesanan Baru ${result.pesanan.nomor_invoice}`,
        `${user.nama} membuat pesanan (${input.metode_pembayaran}) senilai ${formatRupiah(totalAkhir)}.`
      ),
    ]);

    return jsonOk(
      {
        pesanan: result.pesanan,
        pembayaran: result.pembayaran,
      },
      "Pesanan berhasil dibuat!",
      201
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "";
    if (message.startsWith("STOK_KURANG:")) {
      return jsonError(
        `Stok tidak mencukupi: ${message.replace("STOK_KURANG:", "")}`,
        400,
        { code: "INSUFFICIENT_STOCK" }
      );
    }
    console.error("POST /api/checkout error:", err);
    return jsonError("Terjadi kesalahan saat memproses checkout", 500);
  }
}
