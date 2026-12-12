import { Prisma } from "@/app/generated/prisma/client";
import { TipeMutasiStok, TipePembelian } from "@/app/generated/prisma/enums";
import { prisma } from "@/app/fungsi/general";

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Converts a cart/order item's purchase quantity into stock units (kg for WEIGHT, unit for FIXED).
 */
export function calculateRequiredStockUnits(params: {
  tipe_pembelian: TipePembelian;
  jumlah?: number | null;
  berat_gram?: number | null;
  nominal?: number | null;
  qty_nominal?: number | null;
  harga_jual: number;
}): number {
  if (params.tipe_pembelian === TipePembelian.FIXED) {
    return Math.max(0, Number(params.jumlah ?? 0));
  }
  // WEIGHT: stock is stored in kg
  if (params.berat_gram && params.berat_gram > 0) {
    return Number((params.berat_gram / 1000).toFixed(3));
  }
  if (params.nominal && params.nominal > 0 && params.harga_jual > 0) {
    const totalNominal = params.nominal * (params.qty_nominal ?? 1);
    const kg = totalNominal / params.harga_jual;
    return Number(Math.max(0.05, kg).toFixed(3));
  }
  return 0;
}

export function getAvailableStockNumber(
  stok: { jumlah_stok: Prisma.Decimal | number; stok_reserved: Prisma.Decimal | number } | null | undefined
): number {
  if (!stok) return 0;
  const total = Number(stok.jumlah_stok);
  const reserved = Number(stok.stok_reserved);
  return Math.max(0, Number((total - reserved).toFixed(3)));
}

/**
 * Implements `flowBisnis/Stock Management Flow.svg`:
 * Supports all 6 TipeMutasiStok:
 * - MASUK: jumlah_stok += jumlah
 * - KELUAR: jumlah_stok -= jumlah
 * - RESERVED: stok_reserved += jumlah
 * - RELEASE: stok_reserved -= jumlah (+ optionally jumlah_stok -= jumlah when sold=true)
 * - KOREKSI: adjusts jumlah_stok directly to `jumlah` (target absolute stock) or delta
 * - RETUR: jumlah_stok += jumlah
 *
 * Updates StokProduk and logs an immutable StokMutasi entry with user_id & reference.
 */
export async function mutateStock(
  db: DbClient,
  params: {
    produk_id: bigint;
    tipe_mutasi: TipeMutasiStok;
    jumlah: number;
    keterangan: string;
    user_id?: bigint | null;
    referensi_id?: bigint | null;
    referensi_tipe?: string | null;
    terjual?: boolean; // for RELEASE when order completes
  }
) {
  const {
    produk_id,
    tipe_mutasi,
    jumlah,
    keterangan,
    user_id,
    referensi_id,
    referensi_tipe,
    terjual = false,
  } = params;

  const currentStok = await db.stokProduk.findUnique({
    where: { produk_id },
  });

  if (!currentStok) {
    throw new Error(`Data stok untuk produk #${produk_id.toString()} tidak ditemukan`);
  }

  let newJumlahStok = Number(currentStok.jumlah_stok);
  let newStokReserved = Number(currentStok.stok_reserved);
  const qty = Math.abs(Number(jumlah));

  switch (tipe_mutasi) {
    case TipeMutasiStok.MASUK:
    case TipeMutasiStok.RETUR:
      newJumlahStok += qty;
      break;

    case TipeMutasiStok.KELUAR:
      if (newJumlahStok - newStokReserved < qty) {
        throw new Error("Stok tersedia tidak mencukupi untuk pengeluaran stok");
      }
      newJumlahStok = Math.max(0, newJumlahStok - qty);
      break;

    case TipeMutasiStok.RESERVED: {
      const available = Number((newJumlahStok - newStokReserved).toFixed(3));
      if (available < qty) {
        throw new Error(`Stok tidak mencukupi (tersedia: ${available}, dibutuhkan: ${qty})`);
      }
      newStokReserved += qty;
      break;
    }

    case TipeMutasiStok.RELEASE:
      newStokReserved = Math.max(0, newStokReserved - qty);
      if (terjual) {
        newJumlahStok = Math.max(0, newJumlahStok - qty);
      }
      break;

    case TipeMutasiStok.KOREKSI:
      // For manual audit correction, `jumlah` is the new physical stock count
      if (Number(jumlah) < 0) {
        throw new Error("Jumlah stok koreksi tidak boleh negatif");
      }
      newJumlahStok = Number(jumlah);
      if (newStokReserved > newJumlahStok) {
        newStokReserved = newJumlahStok;
      }
      break;
  }

  const updatedStok = await db.stokProduk.update({
    where: { produk_id },
    data: {
      jumlah_stok: new Prisma.Decimal(newJumlahStok.toFixed(3)),
      stok_reserved: new Prisma.Decimal(newStokReserved.toFixed(3)),
    },
  });

  // Auto-update produk.tersedia based on available stock
  const availableAfter = newJumlahStok - newStokReserved;
  await db.produk.update({
    where: { id: produk_id },
    data: { tersedia: availableAfter > 0 },
  });

  const mutasi = await db.stokMutasi.create({
    data: {
      produk_id,
      tipe_mutasi,
      jumlah: new Prisma.Decimal(Number(jumlah).toFixed(3)),
      keterangan,
      referensi_id: referensi_id ?? null,
      referensi_tipe: referensi_tipe ?? null,
      user_id: user_id ?? null,
    },
  });

  return { stok: updatedStok, mutasi };
}

/**
 * Releases all RESERVED stock for an order.
 * - When `terjual = true` (order SELESAI): decrements both stok_reserved AND jumlah_stok.
 * - When `terjual = false` (order DIBATALKAN/FAILED/EXPIRED): decrements stok_reserved only.
 * Checks if RELEASE was already executed for this order to ensure idempotency.
 */
export async function releaseOrderReservedStock(
  db: DbClient,
  params: {
    pesanan_id: bigint;
    user_id?: bigint | null;
    terjual: boolean;
    keterangan: string;
  }
) {
  const existingRelease = await db.stokMutasi.findFirst({
    where: {
      referensi_id: params.pesanan_id,
      referensi_tipe: "PESANAN",
      tipe_mutasi: TipeMutasiStok.RELEASE,
    },
  });
  if (existingRelease) return; // idempotent guard

  const reservedMutations = await db.stokMutasi.findMany({
    where: {
      referensi_id: params.pesanan_id,
      referensi_tipe: "PESANAN",
      tipe_mutasi: TipeMutasiStok.RESERVED,
    },
  });

  for (const r of reservedMutations) {
    await mutateStock(db, {
      produk_id: r.produk_id,
      tipe_mutasi: TipeMutasiStok.RELEASE,
      jumlah: Number(r.jumlah),
      keterangan: params.keterangan,
      user_id: params.user_id ?? null,
      referensi_id: params.pesanan_id,
      referensi_tipe: "PESANAN",
      terjual: params.terjual,
    });
  }
}
