import { clearSessionCookie } from "@/lib/session";
import { jsonOk } from "@/lib/serialize";

export async function POST() {
  await clearSessionCookie();
  return jsonOk({ loggedOut: true }, "Berhasil keluar");
}
