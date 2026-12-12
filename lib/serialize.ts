import { NextResponse } from "next/server";

/**
 * Recursively converts BigInt -> string and Prisma Decimal -> number
 * so NextResponse.json never throws on BigInt/Decimal fields.
 */
export function serializeData<T>(data: T): T {
  return JSON.parse(
    JSON.stringify(data, (_key, value) => {
      if (typeof value === "bigint") {
        return value.toString();
      }
      if (
        value !== null &&
        typeof value === "object" &&
        typeof value.toNumber === "function"
      ) {
        return value.toNumber();
      }
      return value;
    })
  );
}

export function jsonOk<T>(data: T, message = "Berhasil", status = 200) {
  return NextResponse.json(
    serializeData({
      success: true,
      message,
      data,
    }),
    { status }
  );
}

export function jsonError(
  message: string,
  status = 400,
  extra?: Record<string, unknown>
) {
  return NextResponse.json(
    serializeData({
      success: false,
      message,
      ...(extra ?? {}),
    }),
    { status }
  );
}

export function formatRupiah(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(isNaN(num) ? 0 : num);
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDateShort(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function toBigInt(id: string | number | bigint): bigint {
  return BigInt(id);
}
