import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { jsonError, jsonOk, formatRupiah } from "@/lib/serialize";
import { JenisVoucher } from "@/app/generated/prisma/enums";

const schema = z.object({
  kode: z.string().min(1).trim().toUpperCase(),
  subtotal: z.number().nonnegative(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonError("Kode voucher tidak valid", 400);

    const { kode, subtotal } = parsed.data;
    const voucher = await prisma.voucher.findUnique({ where: { kode } });

    if (!voucher || !voucher.aktif) {
      return jsonError("Voucher tidak ditemukan atau sudah tidak aktif", 404);
    }
    if (voucher.expired_pada && new Date(voucher.expired_pada) < new Date()) {
      return jsonError("Voucher sudah kadaluarsa", 400);
    }
    if (
      voucher.batas_penggunaan !== null &&
      voucher.total_digunakan >= voucher.batas_penggunaan
    ) {
      return jsonError("Kuota penggunaan voucher sudah habis", 400);
    }
    if (voucher.minimum_belanja && subtotal < voucher.minimum_belanja) {
      return jsonError(
        `Minimum belanja untuk voucher ini adalah ${formatRupiah(voucher.minimum_belanja)}`,
        400
      );
    }

    let diskon = 0;
    if (voucher.jenis === JenisVoucher.PERSEN) {
      diskon = Math.round((subtotal * voucher.nilai) / 100);
      if (voucher.maksimal_diskon) {
        diskon = Math.min(diskon, voucher.maksimal_diskon);
      }
    } else {
      diskon = voucher.nilai;
    }
    diskon = Math.min(diskon, subtotal);

    return jsonOk(
      {
        voucher,
        diskon,
      },
      `Voucher ${voucher.kode} berhasil diterapkan! Hemat ${formatRupiah(diskon)}`
    );
  } catch (err) {
    console.error("POST /api/vouchers/validate error:", err);
    return jsonError("Gagal memvalidasi voucher", 500);
  }
}
