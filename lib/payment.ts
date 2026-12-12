import crypto from "crypto";

const CALLBACK_SECRET =
  process.env.PAYMENT_CALLBACK_SECRET ||
  process.env.JWT_REGISTRATION_SECRET ||
  "freshorder-payment-secret";

export function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `FO-${y}${m}${d}-${rand}`;
}

export function generatePaymentCode(channel: string, invoice: string): string {
  const numericSeed = invoice.replace(/\D/g, "").slice(-8);
  const rand = Math.floor(1000 + Math.random() * 9000);
  const upper = channel.toUpperCase();
  if (upper.includes("BCA")) return `3901${numericSeed}${rand}`;
  if (upper.includes("MANDIRI")) return `8801${numericSeed}${rand}`;
  if (upper.includes("BRI")) return `2621${numericSeed}${rand}`;
  if (upper.includes("BNI")) return `8277${numericSeed}${rand}`;
  if (upper.includes("QRIS")) return `QRIS-${invoice}`;
  return `PAY-${numericSeed}-${rand}`;
}

export function generateQrString(invoice: string, amount: number): string {
  return `00020101021226610014ID.FRESHORDER.WWW01189360091400000000010215${invoice}5204541153033605406${amount}5802ID5916TOKO SAYUR FRESH6007JAKARTA6304A1B2`;
}

export function computeCallbackSignature(
  externalId: string,
  status: string,
  totalKotor: number
): string {
  return crypto
    .createHmac("sha256", CALLBACK_SECRET)
    .update(`${externalId}:${status}:${totalKotor}`)
    .digest("hex");
}

export function verifyCallbackSignature(
  externalId: string,
  status: string,
  totalKotor: number,
  providedSignature?: string | null
): boolean {
  if (!providedSignature) return false;
  const expected = computeCallbackSignature(externalId, status, totalKotor);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(providedSignature)
    );
  } catch {
    return false;
  }
}
