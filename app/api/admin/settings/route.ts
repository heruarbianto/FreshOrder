import { NextRequest } from "next/server";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { getStoreStatus } from "@/lib/store-status";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser } from "@/app/generated/prisma/enums";

export async function GET() {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const [storeStatus, ongkirList, slots, paymentMethods] = await Promise.all([
      getStoreStatus(),
      prisma.pengaturanOngkir.findMany({ orderBy: { id: "asc" } }),
      prisma.slotPengiriman.findMany({ orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }] }),
      prisma.metodePembayaranTersedia.findMany({ orderBy: { id: "asc" } }),
    ]);

    return jsonOk({
      storeStatus,
      toko: storeStatus.toko,
      ongkirList,
      slots,
      paymentMethods,
    });
  } catch (err) {
    console.error("GET /api/admin/settings error:", err);
    return jsonError("Gagal memuat pengaturan", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const { section, payload } = body;

    if (section === "toko") {
      const existing = await prisma.pengaturanToko.findFirst({ orderBy: { id: "asc" } });
      const data = {
        nama_toko: String(payload.nama_toko || "Toko Sayur Fresh"),
        nomor_whatsapp: String(payload.nomor_whatsapp || "6281234567890"),
        latitude_toko: Number(payload.latitude_toko ?? -6.2088),
        longitude_toko: Number(payload.longitude_toko ?? 106.8456),
        radius_pengiriman_km: Number(payload.radius_pengiriman_km ?? 15),
        minimum_order: Number(payload.minimum_order ?? 25000),
        biaya_layanan: Number(payload.biaya_layanan ?? 3000),
        jam_buka: String(payload.jam_buka || "07:00"),
        jam_tutup: String(payload.jam_tutup || "20:00"),
        status_toko: Boolean(payload.status_toko),
        tutup_sementara: Boolean(payload.tutup_sementara),
        alasan_tutup: payload.alasan_tutup ? String(payload.alasan_tutup) : null,
        tanggal_tutup_mulai: payload.tanggal_tutup_mulai
          ? new Date(payload.tanggal_tutup_mulai)
          : null,
        tanggal_tutup_sampai: payload.tanggal_tutup_sampai
          ? new Date(payload.tanggal_tutup_sampai)
          : null,
      };

      const toko = existing
        ? await prisma.pengaturanToko.update({ where: { id: existing.id }, data })
        : await prisma.pengaturanToko.create({ data });

      const storeStatus = await getStoreStatus();
      return jsonOk({ toko, storeStatus }, "Pengaturan toko berhasil disimpan");
    }

    if (section === "ongkir") {
      const data = {
        nama: String(payload.nama || "Ongkir Standar"),
        jarak_minimal_km: Number(payload.jarak_minimal_km ?? 3),
        ongkir_minimal: Number(payload.ongkir_minimal ?? 8000),
        biaya_per_km: Number(payload.biaya_per_km ?? 2500),
        radius_maksimal_km: Number(payload.radius_maksimal_km ?? 15),
        aktif: payload.aktif !== undefined ? Boolean(payload.aktif) : true,
      };
      const record = payload.id
        ? await prisma.pengaturanOngkir.update({ where: { id: BigInt(payload.id) }, data })
        : await prisma.pengaturanOngkir.create({ data });
      return jsonOk(record, "Pengaturan ongkir disimpan");
    }

    if (section === "slot") {
      if (payload.delete && payload.id) {
        await prisma.slotPengiriman.delete({ where: { id: BigInt(payload.id) } });
        return jsonOk({ deleted: true }, "Slot pengiriman dihapus");
      }
      const data = {
        nama: String(payload.nama),
        hari: Number(payload.hari ?? 1),
        jam_mulai: String(payload.jam_mulai),
        jam_selesai: String(payload.jam_selesai),
        maksimal_pesanan: Number(payload.maksimal_pesanan ?? 30),
        aktif: payload.aktif !== undefined ? Boolean(payload.aktif) : true,
      };
      const record = payload.id
        ? await prisma.slotPengiriman.update({ where: { id: BigInt(payload.id) }, data })
        : await prisma.slotPengiriman.create({ data });
      return jsonOk(record, "Slot pengiriman disimpan");
    }

    if (section === "payment_method") {
      const data = {
        kode: String(payload.kode).toUpperCase(),
        nama: String(payload.nama),
        provider: payload.provider ? String(payload.provider).toUpperCase() : "MIDTRANS",
        biaya_admin: Number(payload.biaya_admin ?? 0),
        aktif: payload.aktif !== undefined ? Boolean(payload.aktif) : true,
      };
      const record = payload.id
        ? await prisma.metodePembayaranTersedia.update({
            where: { id: BigInt(payload.id) },
            data,
          })
        : await prisma.metodePembayaranTersedia.create({ data });
      return jsonOk(record, "Metode pembayaran disimpan");
    }

    return jsonError("Section pengaturan tidak dikenal", 400);
  } catch (err) {
    console.error("PATCH /api/admin/settings error:", err);
    return jsonError("Gagal menyimpan pengaturan", 500);
  }
}
