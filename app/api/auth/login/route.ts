import { NextRequest } from "next/server";
import { z } from "zod";
import { compareSync } from "bcrypt-ts";
import { jwtVerify } from "jose";
import { prisma } from "@/app/fungsi/general";
import { secret } from "@/app/fungsi/auth";
import { createSessionToken, setSessionCookie } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";

const loginSchema = z.object({
  identifier: z.string().min(1, "Email atau nomor HP wajib diisi").trim().optional(),
  password: z.string().min(1, "Password wajib diisi").optional(),
  verifToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Input login tidak valid", 400);
    }

    const { identifier, password, verifToken } = parsed.data;
    let user = null;

    if (verifToken) {
      try {
        const { payload } = await jwtVerify(verifToken, secret);
        if (payload.type !== "LOGIN" || !payload.email) {
          return jsonError("Token OTP tidak valid untuk login", 400);
        }
        user = await prisma.user.findUnique({
          where: { email: String(payload.email).toLowerCase() },
        });
      } catch {
        return jsonError("Token OTP kadaluarsa atau tidak valid", 400);
      }
    } else {
      if (!identifier || !password) {
        return jsonError("Email/No. HP dan password wajib diisi", 400);
      }
      const cleanId = identifier.toLowerCase();
      user = await prisma.user.findFirst({
        where: {
          OR: [{ email: cleanId }, { no_hp: identifier }],
        },
      });
      if (!user) {
        return jsonError("Akun tidak ditemukan", 401);
      }
      const isPasswordValid = compareSync(password, user.password);
      if (!isPasswordValid) {
        return jsonError("Password salah", 401);
      }
    }

    if (!user) {
      return jsonError("Akun tidak ditemukan", 404);
    }

    if (!user.aktif) {
      return jsonError("Akun Anda sedang dinonaktifkan. Hubungi admin.", 403);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { terakhir_login: new Date() },
    });

    const token = await createSessionToken({
      userId: user.id.toString(),
      role: user.role,
      nama: user.nama,
      email: user.email,
      no_hp: user.no_hp,
    });
    await setSessionCookie(token);

    return jsonOk(
      {
        user: {
          id: user.id,
          nama: user.nama,
          no_hp: user.no_hp,
          email: user.email,
          email_terverifikasi: user.email_terverifikasi,
          role: user.role,
          foto_profil: user.foto_profil,
        },
      },
      "Login berhasil"
    );
  } catch (err) {
    console.error("Login error:", err);
    return jsonError("Terjadi kesalahan saat login", 500);
  }
}
