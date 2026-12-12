import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/fungsi/general";
import { requireUser } from "@/lib/session";
import { computeCallbackSignature } from "@/lib/payment";
import { POST as handleCallback } from "@/app/api/payments/callback/route";
import { jsonError } from "@/lib/serialize";
import { RoleUser } from "@/app/generated/prisma/enums";

const simulateSchema = z.object({
  invoice: z.string().min(1),
  status: z.enum(["PAID", "FAILED", "EXPIRED"]),
  invalidSignature: z.boolean().optional(),
});

/**
 * Generates a real HMAC signature and dispatches to the real `/api/payments/callback`
 * handler so customers/admins can test the full Payment Gateway webhook flow end-to-end.
 */
export async function POST(req: NextRequest) {
  try {
    const { user, error, status } = await requireUser();
    if (!user) return jsonError(error!, status);

    const body = await req.json();
    const parsed = simulateSchema.safeParse(body);
    if (!parsed.success) return jsonError("Parameter simulasi tidak valid", 400);

    const order = await prisma.pesanan.findUnique({
      where: { nomor_invoice: parsed.data.invoice },
      include: { pembayaran: { orderBy: { dibuat_pada: "desc" }, take: 1 } },
    });

    if (!order) return jsonError("Pesanan tidak ditemukan", 404);
    if (order.user_id !== user.id && user.role !== RoleUser.ADMIN) {
      return jsonError("Akses ditolak", 403);
    }

    const pay = order.pembayaran[0];
    if (!pay || !pay.external_id) {
      return jsonError("Record pembayaran gateway tidak ditemukan", 404);
    }

    const signature = parsed.data.invalidSignature
      ? "invalid_signature_demo_key"
      : computeCallbackSignature(pay.external_id, parsed.data.status, pay.total_kotor);

    const callbackReq = new NextRequest(new URL("/api/payments/callback", req.url), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        external_id: pay.external_id,
        status: parsed.data.status,
        provider: pay.provider,
        tipe_callback: "GATEWAY_WEBHOOK",
        signature_key: signature,
        payload: {
          invoice: order.nomor_invoice,
          channel: pay.channel_pembayaran,
          amount: pay.total_kotor,
          simulated_by: user.nama,
          timestamp: new Date().toISOString(),
        },
      }),
    });

    return handleCallback(callbackReq);
  } catch (err) {
    console.error("POST /api/payments/simulate error:", err);
    return jsonError("Gagal mensimulasikan callback pembayaran", 500);
  }
}
