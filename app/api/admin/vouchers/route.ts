import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { JenisVoucher, RoleUser } from "@/app/generated/prisma/enums";

const voucherSchema = z.object({
  kode: z.string().min(3).max(40).trim().toUpperCase(),
  jenis: z.enum(["PERSEN", "NOMINAL"]),
  nilai: z.number().int().positive(),
  minimum_belanja: z.number().int().nonnegative().optional().nullable(),
  maksimal_diskon: z.number().int().positive().optional().nullable(),
  batas_penggunaan: z.number().int().positive().optional().nullable(),
  expired_pada: z.string().optional().nullable(),
  aktif: z.boolean().default(true),
});

export async function GET() {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const vouchers = await prisma.voucher.findMany({
      orderBy: { dibuat_pada: "desc" },
    });
    return jsonOk(vouchers);
  } catch (err) {
    console.error("GET /api/admin/vouchers error:", err);
    return jsonError("Gagal memuat voucher", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = voucherSchema.safeParse(body);
    if (!parsed.success) return jsonError("Data voucher tidak valid", 400);

    const d = parsed.data;
    const created = await prisma.voucher.create({
      data: {
        kode: d.kode,
        jenis: d.jenis as JenisVoucher,
        nilai: d.nilai,
        minimum_belanja: d.minimum_belanja ?? null,
        maksimal_diskon: d.maksimal_diskon ?? null,
        batas_penggunaan: d.batas_penggunaan ?? null,
        expired_pada: d.expired_pada ? new Date(d.expired_pada) : null,
        aktif: d.aktif,
      },
    });
    return jsonOk(created, "Voucher berhasil dibuat", 201);
  } catch (err) {
    console.error("POST /api/admin/vouchers error:", err);
    return jsonError("Gagal membuat voucher (kode mungkin sudah terdaftar)", 400);
  }
}
