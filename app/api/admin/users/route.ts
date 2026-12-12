import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma, setBcrypt } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser } from "@/app/generated/prisma/enums";

const createUserSchema = z.object({
  nama: z.string().min(2).max(120).trim(),
  no_hp: z.string().min(9).max(20).trim(),
  email: z.string().email().trim().toLowerCase().optional().nullable(),
  password: z.string().min(6).max(100),
  role: z.enum(["CUSTOMER", "ADMIN", "KURIR"]),
});

export async function GET(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role");

    const where: Record<string, unknown> = {};
    if (role && Object.values(RoleUser).includes(role as RoleUser)) {
      where.role = role;
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { dibuat_pada: "desc" },
      select: {
        id: true,
        nama: true,
        no_hp: true,
        email: true,
        email_terverifikasi: true,
        role: true,
        aktif: true,
        terakhir_login: true,
        dibuat_pada: true,
        _count: {
          select: {
            pesanan: true,
            pengiriman: true,
          },
        },
      },
    });

    return jsonOk(users);
  } catch (err) {
    console.error("GET /api/admin/users error:", err);
    return jsonError("Gagal memuat daftar pengguna", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser([RoleUser.ADMIN]);
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) return jsonError("Data pengguna tidak valid", 400);

    const d = parsed.data;
    const created = await prisma.user.create({
      data: {
        nama: d.nama,
        no_hp: d.no_hp,
        email: d.email || null,
        password: setBcrypt(d.password),
        role: d.role as RoleUser,
        aktif: true,
      },
      select: {
        id: true,
        nama: true,
        no_hp: true,
        email: true,
        role: true,
        aktif: true,
      },
    });

    return jsonOk(created, "Pengguna baru berhasil ditambahkan", 201);
  } catch (err) {
    console.error("POST /api/admin/users error:", err);
    return jsonError("Gagal membuat pengguna (No HP / Email mungkin sudah dipakai)", 400);
  }
}
