import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser } from "@/app/generated/prisma/enums";

const categorySchema = z.object({
  nama: z.string().min(2).max(80).trim(),
  icon: z.string().max(20).optional().nullable(),
  aktif: z.boolean().default(true),
});

export async function GET() {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const categories = await prisma.kategori.findMany({
      orderBy: { dibuat_pada: "desc" },
      include: { _count: { select: { produk: true } } },
    });
    return jsonOk(categories);
  } catch (err) {
    console.error("GET /api/admin/categories error:", err);
    return jsonError("Gagal memuat kategori", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) return jsonError("Data kategori tidak valid", 400);

    const slug = parsed.data.nama
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const created = await prisma.kategori.create({
      data: {
        nama: parsed.data.nama,
        slug,
        icon: parsed.data.icon ?? "🥬",
        aktif: parsed.data.aktif,
      },
    });
    return jsonOk(created, "Kategori berhasil ditambahkan", 201);
  } catch (err) {
    console.error("POST /api/admin/categories error:", err);
    return jsonError("Gagal menambah kategori (slug mungkin sudah digunakan)", 500);
  }
}
