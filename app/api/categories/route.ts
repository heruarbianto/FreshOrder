import { prisma } from "@/app/fungsi/general";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function GET() {
  try {
    const categories = await prisma.kategori.findMany({
      where: { aktif: true },
      orderBy: { nama: "asc" },
      include: {
        _count: {
          select: {
            produk: { where: { aktif: true } },
          },
        },
      },
    });
    return jsonOk(categories);
  } catch (err) {
    console.error("GET /api/categories error:", err);
    return jsonError("Gagal memuat kategori", 500);
  }
}
