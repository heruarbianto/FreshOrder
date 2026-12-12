import { prisma } from "@/app/fungsi/general";
import { RoleUser } from "@/app/generated/prisma/enums";

export async function createNotification(
  user_id: bigint,
  judul: string,
  isi: string
) {
  try {
    await prisma.notifikasi.create({
      data: { user_id, judul, isi },
    });
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}

export async function notifyAdmins(judul: string, isi: string) {
  try {
    const admins = await prisma.user.findMany({
      where: { role: RoleUser.ADMIN, aktif: true },
      select: { id: true },
    });
    if (admins.length > 0) {
      await prisma.notifikasi.createMany({
        data: admins.map((a) => ({
          user_id: a.id,
          judul,
          isi,
        })),
      });
    }
  } catch (err) {
    console.error("Failed to notify admins:", err);
  }
}
