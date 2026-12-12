import { NextRequest } from "next/server";
import { z } from "zod";
import { jwtVerify } from "jose";
import { prisma, setBcrypt } from "@/app/fungsi/general";
import { secret } from "@/app/fungsi/auth";
import { createSessionToken, setSessionCookie } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/serialize";
import { RoleUser } from "@/app/generated/prisma/enums";

const registerSchema = z.object({
  nama: z.string().min(2, "Nama minimal 2 karakter").max(120).trim(),
  no_hp: z
    .string()
    .min(9, "Nomor HP minimal 9 digit")
    .max(20)
    .regex(/^[0-9+]+$/, "Nomor HP hanya boleh berisi angka")
    .trim(),
  email: z.string().email("Format email tidak valid").trim().toLowerCase(),
  password: z.string().min(6, "Password minimal 6 karakter").max(100),
  verifToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Validasi gagal", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { nama, no_hp, email, password, verifToken } = parsed.data;
    let emailTerverifikasi = false;

    if (verifToken) {
      try {
        const { payload } = await jwtVerify(verifToken, secret);
        if (payload.email === email && payload.type === "REGISTER") {
          emailTerverifikasi = true;
        } else {
          return jsonError("Token verifikasi OTP tidak cocok dengan email", 400);
        }
      } catch {
        return jsonError("Token verifikasi OTP sudah kadaluarsa. Silakan ulangi verifikasi OTP.", 400);
      }
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { no_hp }],
      },
    });

    if (existing) {
      if (existing.email === email) {
        return jsonError("Email sudah terdaftar", 409);
      }
      return jsonError("Nomor HP sudah terdaftar", 409);
    }

    const user = await prisma.user.create({
      data: {
        nama,
        no_hp,
        email,
        email_terverifikasi: emailTerverifikasi,
        password: setBcrypt(password),
        role: RoleUser.CUSTOMER,
        aktif: true,
        terakhir_login: new Date(),
        keranjang: { create: {} },
      },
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
      userId: user.id.toString(),
      role: user.role,
      nama: user.nama,
      email: user.email,
      no_hp: user.no_hp,
    });
    await setSessionCookie(token);

    return jsonOk({ user }, "Registrasi berhasil! Selamat datang di FreshOrder.", 201);
  } catch (err) {
    console.error("Register error:", err);
    return jsonError("Terjadi kesalahan saat mendaftar", 500);
  }
}
