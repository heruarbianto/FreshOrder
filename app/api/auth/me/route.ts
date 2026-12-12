import { NextRequest } from "next/server";
import { z } from "zod";
import { compareSync } from "bcrypt-ts";
import { prisma, setBcrypt } from "@/app/fungsi/general";
import { getCurrentUser, createSessionToken, setSessionCookie } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return jsonOk({ user: null, cartCount: 0, unreadNotifications: 0 });
    }

    const [cart, unreadNotifications] = await Promise.all([
      prisma.keranjang.findUnique({
        where: { user_id: user.id },
        include: { _count: { select: { item: true } } },
      }),
      prisma.notifikasi.count({
        where: { user_id: user.id, dibaca: false },
      }),
    ]);

    return jsonOk({
      user,
      cartCount: cart?._count.item ?? 0,
      unreadNotifications,
    });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return jsonOk({ user: null, cartCount: 0, unreadNotifications: 0 });
  }
}

const updateProfileSchema = z.object({
  nama: z.string().min(2).max(120).trim().optional(),
  no_hp: z.string().min(9).max(20).trim().optional(),
  email: z.string().email().trim().toLowerCase().optional(),
  foto_profil: z.string().nullable().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).max(100).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const current = await getCurrentUser();
    if (!current) return jsonError("Unauthorized", 401);

    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Data profil tidak valid", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.nama) data.nama = parsed.data.nama;
    if (parsed.data.foto_profil !== undefined) data.foto_profil = parsed.data.foto_profil;

    if (parsed.data.no_hp && parsed.data.no_hp !== current.no_hp) {
      const exists = await prisma.user.findUnique({ where: { no_hp: parsed.data.no_hp } });
      if (exists && exists.id !== current.id) {
        return jsonError("Nomor HP sudah digunakan pengguna lain", 409);
      }
      data.no_hp = parsed.data.no_hp;
    }

    if (parsed.data.email && parsed.data.email !== current.email) {
      const exists = await prisma.user.findUnique({ where: { email: parsed.data.email } });
      if (exists && exists.id !== current.id) {
        return jsonError("Email sudah digunakan pengguna lain", 409);
      }
      data.email = parsed.data.email;
    }

    if (parsed.data.newPassword) {
      const fullUser = await prisma.user.findUnique({ where: { id: current.id } });
      if (!fullUser || !parsed.data.currentPassword) {
        return jsonError("Password saat ini wajib diisi untuk mengganti password", 400);
      }
      if (!compareSync(parsed.data.currentPassword, fullUser.password)) {
        return jsonError("Password saat ini tidak sesuai", 400);
      }
      data.password = setBcrypt(parsed.data.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: current.id },
      data,
      select: {
        id: true,
        nama: true,
        no_hp: true,
        email: true,
        email_terverifikasi: true,
        role: true,
        foto_profil: true,
      },
    });

    const token = await createSessionToken({
      userId: updated.id.toString(),
      role: updated.role,
      nama: updated.nama,
      email: updated.email,
      no_hp: updated.no_hp,
    });
    await setSessionCookie(token);

    return jsonOk({ user: updated }, "Profil berhasil diperbarui");
  } catch (err) {
    console.error("PATCH /api/auth/me error:", err);
    return jsonError("Gagal memperbarui profil", 500);
  }
}
