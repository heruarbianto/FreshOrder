import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { genSaltSync, hashSync } from "bcrypt-ts";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const adapter = new PrismaMariaDb({
    host: process.env.DATABASE_HOST || "localhost",
    port: process.env.DATABASE_PORT ? Number(process.env.DATABASE_PORT) : 3306,
    user: process.env.DATABASE_USER || "root",
    password: process.env.DATABASE_PASSWORD || "",
    database: process.env.DATABASE_NAME || "fresh-order",
    connectionLimit: 10,
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export const getResponseNotFound = () => {
  return NextResponse.json(
    {
      metadata: {
        error: 1,
        message: "Data Tidak Ditemukan",
      },
    },
    { status: 404 }
  );
};

export const saveFile = async (
  base64Data: string,
  fileName: string,
  subDir: string = "imageMenu"
): Promise<string> => {
  const cleanSubDir = subDir.replace(/[^a-zA-Z0-9_-]/g, "");
  const uploadDir = path.join(process.cwd(), "public", cleanSubDir);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const safeName = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const filePath = path.join(uploadDir, safeName);
  const rawBase64 = base64Data.includes(",") ? base64Data.split(",")[1] : base64Data;
  const buffer = Buffer.from(rawBase64, "base64");
  const uint8ArrayBuffer = new Uint8Array(buffer);

  await fs.promises.writeFile(filePath, uint8ArrayBuffer);
  return `/${cleanSubDir}/${safeName}`;
};

export const setBcrypt = (password: string) => {
  const salt = genSaltSync(10);
  return hashSync(password, salt);
};
