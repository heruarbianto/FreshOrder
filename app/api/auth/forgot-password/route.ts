import { NextRequest } from "next/server";
import { z } from "zod";
import { jwtVerify } from "jose";
import { prisma, setBcrypt } from "@/app/fungsi/general";
import { secret } from "@/app/fungsi/auth";
import { jsonError, jsonOk } from "@/lib/serialize";

const resetSchema = z.object({
  verifToken: z.string().min(1, "Token verifikasi wajib ada"),
  newPassword: z.string().min(6, "Password baru minimal 6 karakter").max(100),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Validasi gagal", 400, {
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { verifToken, newPassword } = parsed.data;
    let email = "";
    try {
      const { payload } = await jwtVerify(verifToken, secret);
      if (payload.type !== "FORGOT_PASSWORD" || !payload.email) {
        return jsonError("Token tidak valid untuk reset password", 400);
      }
      email = String(payload.email).toLowerCase();
    } catch {
      return jsonError("Token verifikasi sudah kadaluarsa", 400);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return jsonError("Akun tidak ditemukan", 404);

    await prisma.user.update({
      where: { id: user.id },
      data: { password: setBcrypt(newPassword) },
    });

    return jsonOk({ reset: true }, "Password berhasil diperbarui. Silakan login kembali.");
  } catch (err) {
    console.error("Forgot password error:", err);
    return jsonError("Terjadi kesalahan internal", 500);
  }
}
