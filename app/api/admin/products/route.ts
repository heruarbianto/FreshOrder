import { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { getAvailableStockNumber } from "@/lib/stock";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser, TipeMutasiStok, TipePembelian } from "@/app/generated/prisma/enums";

const productCreateSchema = z.object({
  kategori_id: z.union([z.string(), z.number()]),
  sku: z.string().trim().optional().nullable(),
  nama: z.string().min(2).max(150).trim(),
  tipe_pembelian: z.enum(["FIXED", "WEIGHT"]),
  satuan: z.string().max(30).optional().nullable(),
  minimal_gram: z.number().int().positive().optional().nullable(),
  maksimal_gram: z.number().int().positive().optional().nullable(),
  deskripsi: z.string().optional().nullable(),
  harga_modal: z.number().int().nonnegative(),
  harga_jual: z.number().int().positive(),
  stok_awal: z.number().nonnegative().default(0),
  satuan_stok: z.string().optional(),
  gambar_urls: z.array(z.string()).optional(),
  tersedia: z.boolean().default(true),
  aktif: z.boolean().default(true),
});

export async function GET() {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const products = await prisma.produk.findMany({
      orderBy: { dibuat_pada: "desc" },
      include: {
        kategori: true,
        gambar: { orderBy: { urutan: "asc" } },
        harga: { orderBy: { tanggal_berlaku: "desc" }, take: 5 },
        stok: true,
      },
    });

    const formatted = products.map((p) => ({
      ...p,
      harga_aktif: p.harga.find((h) => h.aktif) ?? p.harga[0] ?? null,
      stok_tersedia: getAvailableStockNumber(p.stok),
      jumlah_stok: p.stok ? Number(p.stok.jumlah_stok) : 0,
      stok_reserved: p.stok ? Number(p.stok.stok_reserved) : 0,
      satuan_stok: p.stok?.satuan_stok ?? (p.tipe_pembelian === "WEIGHT" ? "kg" : "unit"),
    }));

    return jsonOk(formatted);
  } catch (err) {
    console.error("GET /api/admin/products error:", err);
    return jsonError("Gagal memuat daftar produk", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = productCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Data produk tidak valid", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const d = parsed.data;
    const baseSlug = d.nama
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const existingSlug = await prisma.produk.findUnique({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const created = await prisma.$transaction(async (tx) => {
      const produk = await tx.produk.create({
        data: {
          kategori_id: BigInt(d.kategori_id),
          sku: d.sku || null,
          nama: d.nama,
          slug,
          tipe_pembelian: d.tipe_pembelian as TipePembelian,
          satuan: d.satuan || (d.tipe_pembelian === "WEIGHT" ? "gram" : "pcs"),
          minimal_gram: d.tipe_pembelian === "WEIGHT" ? (d.minimal_gram ?? 250) : null,
          maksimal_gram: d.tipe_pembelian === "WEIGHT" ? (d.maksimal_gram ?? 5000) : null,
          deskripsi: d.deskripsi ?? null,
          tersedia: d.tersedia && d.stok_awal > 0,
          aktif: d.aktif,
        },
      });

      const urls =
        d.gambar_urls && d.gambar_urls.length > 0
          ? d.gambar_urls
          : [`https://picsum.photos/seed/${slug}/800/600`];

      await tx.produkGambar.createMany({
        data: urls.map((url, idx) => ({
          produk_id: produk.id,
          url,
          alt_text: `${d.nama} ${idx + 1}`,
          urutan: idx + 1,
        })),
      });

      await tx.hargaProduk.create({
        data: {
          produk_id: produk.id,
          harga_modal: d.harga_modal,
          harga_jual: d.harga_jual,
          tanggal_berlaku: new Date(),
          aktif: true,
        },
      });

      await tx.stokProduk.create({
        data: {
          produk_id: produk.id,
          jumlah_stok: new Prisma.Decimal(d.stok_awal.toFixed(3)),
          stok_reserved: new Prisma.Decimal(0),
          satuan_stok: d.satuan_stok || (d.tipe_pembelian === "WEIGHT" ? "kg" : "unit"),
        },
      });

      if (d.stok_awal > 0) {
        await tx.stokMutasi.create({
          data: {
            produk_id: produk.id,
            tipe_mutasi: TipeMutasiStok.MASUK,
            jumlah: new Prisma.Decimal(d.stok_awal.toFixed(3)),
            keterangan: `Stok awal produk ${d.nama}`,
            referensi_tipe: "STOK_AWAL",
            user_id: user.id,
          },
        });
      }

      return produk;
    });

    return jsonOk(created, "Produk berhasil ditambahkan", 201);
  } catch (err) {
    console.error("POST /api/admin/products error:", err);
    return jsonError("Gagal membuat produk baru", 500);
  }
}
