import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { getAvailableStockNumber, mutateStock } from "@/lib/stock";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser, TipeMutasiStok } from "@/app/generated/prisma/enums";

const mutateSchema = z.object({
  produk_id: z.union([z.string(), z.number()]),
  tipe_mutasi: z.enum(["MASUK", "KELUAR", "RESERVED", "RELEASE", "KOREKSI", "RETUR"]),
  jumlah: z.number().nonnegative(),
  keterangan: z.string().min(2, "Keterangan mutasi wajib diisi").max(300),
  terjual: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { searchParams } = new URL(req.url);
    const tipe = searchParams.get("tipe");
    const produkId = searchParams.get("produk_id");

    const mutasiWhere: Record<string, unknown> = {};
    if (tipe && tipe !== "ALL") mutasiWhere.tipe_mutasi = tipe;
    if (produkId) mutasiWhere.produk_id = BigInt(produkId);

    const [stocks, mutations] = await Promise.all([
      prisma.stokProduk.findMany({
        orderBy: { diupdate_pada: "desc" },
        include: {
          produk: {
            include: { kategori: true },
          },
        },
      }),
      prisma.stokMutasi.findMany({
        where: mutasiWhere,
        orderBy: { dibuat_pada: "desc" },
        take: 100,
        include: {
          produk: { select: { id: true, nama: true, sku: true } },
          user: { select: { id: true, nama: true, role: true } },
        },
      }),
    ]);

    const formattedStocks = stocks.map((s) => ({
      ...s,
      jumlah_stok: Number(s.jumlah_stok),
      stok_reserved: Number(s.stok_reserved),
      stok_tersedia: getAvailableStockNumber(s),
    }));

    return jsonOk({ stocks: formattedStocks, mutations });
  } catch (err) {
    console.error("GET /api/admin/stock error:", err);
    return jsonError("Gagal memuat data stok", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = mutateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Data mutasi stok tidak valid", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      return mutateStock(tx, {
        produk_id: BigInt(parsed.data.produk_id),
        tipe_mutasi: parsed.data.tipe_mutasi as TipeMutasiStok,
        jumlah: parsed.data.jumlah,
        keterangan: parsed.data.keterangan,
        user_id: user.id,
        referensi_tipe: "MANUAL_ADMIN",
        terjual: parsed.data.terjual ?? false,
      });
    });

    return jsonOk(result, `Mutasi stok ${parsed.data.tipe_mutasi} berhasil dicatat`, 201);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memproses mutasi stok";
    console.error("POST /api/admin/stock error:", err);
    return jsonError(msg, 400);
  }
}
