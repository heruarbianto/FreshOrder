import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { calculateRequiredStockUnits, getAvailableStockNumber } from "@/lib/stock";
import { TipePembelian } from "@/app/generated/prisma/enums";
import { jsonError, jsonOk } from "@/lib/serialize";

const addCartItemSchema = z.object({
  produk_id: z.union([z.string(), z.number()]),
  jumlah: z.number().int().positive().optional().nullable(),
  berat_gram: z.number().int().positive().optional().nullable(),
  nominal: z.number().int().min(1000).optional().nullable(),
  qty_nominal: z.number().int().positive().optional().nullable(),
  catatan: z.string().max(255).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = addCartItemSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Input keranjang tidak valid", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const produkId = BigInt(parsed.data.produk_id);
    const produk = await prisma.produk.findUnique({
      where: { id: produkId },
      include: {
        harga: {
          where: { aktif: true },
          orderBy: { tanggal_berlaku: "desc" },
          take: 1,
        },
        stok: true,
      },
    });

    if (!produk || !produk.aktif) {
      return jsonError("Produk tidak tersedia", 404);
    }

    const activePrice = produk.harga[0];
    if (!activePrice) {
      return jsonError("Harga produk belum diatur", 400);
    }

    const hargaSatuan = activePrice.harga_jual;
    let jumlah: number | null = null;
    let berat_gram: number | null = null;
    let nominal: number | null = null;
    let qty_nominal: number | null = null;
    let subtotal = 0;

    if (produk.tipe_pembelian === TipePembelian.FIXED) {
      jumlah = parsed.data.jumlah ?? 1;
      subtotal = hargaSatuan * jumlah;
    } else {
      // WEIGHT: supports either berat_gram OR nominal + qty_nominal
      if (parsed.data.nominal && parsed.data.nominal > 0) {
        nominal = parsed.data.nominal;
        qty_nominal = parsed.data.qty_nominal ?? 1;
        subtotal = nominal * qty_nominal;
      } else {
        berat_gram = parsed.data.berat_gram ?? produk.minimal_gram ?? 250;
        if (produk.minimal_gram && berat_gram < produk.minimal_gram) {
          return jsonError(
            `Berat minimal untuk ${produk.nama} adalah ${produk.minimal_gram} gram`,
            400
          );
        }
        if (produk.maksimal_gram && berat_gram > produk.maksimal_gram) {
          return jsonError(
            `Berat maksimal untuk ${produk.nama} adalah ${produk.maksimal_gram} gram`,
            400
          );
        }
        subtotal = Math.round((berat_gram / 1000) * hargaSatuan);
      }
    }

    const neededStock = calculateRequiredStockUnits({
      tipe_pembelian: produk.tipe_pembelian,
      jumlah,
      berat_gram,
      nominal,
      qty_nominal,
      harga_jual: hargaSatuan,
    });

    const availableStock = getAvailableStockNumber(produk.stok);
    if (availableStock < neededStock) {
      return jsonError(
        `Stok ${produk.nama} tidak mencukupi (tersedia: ${availableStock} ${produk.stok?.satuan_stok ?? ""})`,
        400
      );
    }

    let cart = await prisma.keranjang.findUnique({ where: { user_id: user.id } });
    if (!cart) {
      cart = await prisma.keranjang.create({ data: { user_id: user.id } });
    }

    const item = await prisma.itemKeranjang.upsert({
      where: {
        keranjang_id_produk_id: {
          keranjang_id: cart.id,
          produk_id: produk.id,
        },
      },
      update: {
        jumlah,
        berat_gram,
        nominal,
        qty_nominal,
        harga_satuan: hargaSatuan,
        subtotal,
        catatan: parsed.data.catatan ?? null,
      },
      create: {
        keranjang_id: cart.id,
        produk_id: produk.id,
        jumlah,
        berat_gram,
        nominal,
        qty_nominal,
        harga_satuan: hargaSatuan,
        subtotal,
        catatan: parsed.data.catatan ?? null,
      },
    });

    return jsonOk(item, `${produk.nama} ditambahkan ke keranjang`);
  } catch (err) {
    console.error("POST /api/cart/items error:", err);
    return jsonError("Gagal menambahkan ke keranjang", 500);
  }
}
