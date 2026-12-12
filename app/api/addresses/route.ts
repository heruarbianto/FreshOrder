import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { calculateShippingForAddress } from "@/lib/shipping";
import { jsonError, jsonOk } from "@/lib/serialize";

const addressSchema = z.object({
  label: z.string().min(1, "Label alamat wajib diisi").max(50),
  nama_penerima: z.string().min(2, "Nama penerima wajib diisi").max(100),
  no_hp_penerima: z.string().min(9, "No HP penerima minimal 9 digit").max(20),
  provinsi: z.string().min(1, "Provinsi wajib diisi"),
  kota: z.string().min(1, "Kota/Kabupaten wajib diisi"),
  kecamatan: z.string().min(1, "Kecamatan wajib diisi"),
  kelurahan: z.string().min(1, "Kelurahan wajib diisi"),
  kode_pos: z.string().min(4, "Kode pos wajib diisi").max(10),
  detail_alamat: z.string().min(5, "Detail alamat wajib diisi"),
  catatan: z.string().optional().nullable(),
  latitude: z.number(),
  longitude: z.number(),
  default_alamat: z.boolean().optional(),
});

export async function GET() {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const addresses = await prisma.alamat.findMany({
      where: { user_id: user.id },
      orderBy: [{ default_alamat: "desc" }, { dibuat_pada: "desc" }],
    });

    const enriched = await Promise.all(
      addresses.map(async (addr) => {
        const shipping = await calculateShippingForAddress(addr.latitude, addr.longitude);
        return { ...addr, shipping };
      })
    );

    return jsonOk(enriched);
  } catch (err) {
    console.error("GET /api/addresses error:", err);
    return jsonError("Gagal memuat daftar alamat", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Validasi alamat gagal", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const countExisting = await prisma.alamat.count({ where: { user_id: user.id } });
    const shouldBeDefault = parsed.data.default_alamat ?? countExisting === 0;

    const created = await prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.alamat.updateMany({
          where: { user_id: user.id },
          data: { default_alamat: false },
        });
      }

      return tx.alamat.create({
        data: {
          ...parsed.data,
          user_id: user.id,
          default_alamat: shouldBeDefault,
        },
      });
    });

    const shipping = await calculateShippingForAddress(created.latitude, created.longitude);
    return jsonOk({ ...created, shipping }, "Alamat berhasil disimpan", 201);
  } catch (err) {
    console.error("POST /api/addresses error:", err);
    return jsonError("Gagal menyimpan alamat", 500);
  }
}
