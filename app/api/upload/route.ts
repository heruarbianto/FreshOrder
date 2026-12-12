import { NextRequest } from "next/server";
import path from "path";
import fs from "fs";
import { requireUser } from "@/lib/session";
import { saveFile } from "@/app/fungsi/general";
import { jsonError, jsonOk } from "@/lib/serialize";

export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const folder = String(formData.get("folder") || "uploads").replace(/[^a-zA-Z0-9_-]/g, "");

      if (!file) return jsonError("File wajib diunggah", 400);
      if (file.size > 25 * 1024 * 1024) {
        return jsonError("Ukuran file maksimal 25MB", 400);
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const uploadDir = path.join(process.cwd(), "public", folder);
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const ext = path.extname(file.name) || ".bin";
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
      const filePath = path.join(uploadDir, safeName);
      await fs.promises.writeFile(filePath, new Uint8Array(buffer));

      return jsonOk({ url: `/${folder}/${safeName}` }, "File berhasil diunggah", 201);
    }

    const body = await req.json();
    if (!body.base64 || !body.fileName) {
      return jsonError("base64 dan fileName wajib diisi", 400);
    }
    const url = await saveFile(body.base64, body.fileName, body.folder || "uploads");
    return jsonOk({ url }, "File berhasil diunggah", 201);
  } catch (err) {
    console.error("POST /api/upload error:", err);
    return jsonError("Gagal mengunggah file", 500);
  }
}
