import { prisma } from "@/app/fungsi/general";

/**
 * Haversine distance in kilometers between two GPS points.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export interface ShippingCalculationResult {
  allowed: boolean;
  jarak_km: number;
  biaya_pengiriman: number;
  radius_maksimal_km: number;
  aturan_nama: string;
  reason?: string;
}

export async function calculateShippingForAddress(
  destLat: number,
  destLng: number
): Promise<ShippingCalculationResult> {
  const toko = await prisma.pengaturanToko.findFirst({ orderBy: { id: "asc" } });
  const aturan = await prisma.pengaturanOngkir.findFirst({
    where: { aktif: true },
    orderBy: { id: "asc" },
  });

  const storeLat = toko?.latitude_toko ?? -6.2088;
  const storeLng = toko?.longitude_toko ?? 106.8456;
  const maxRadius = aturan?.radius_maksimal_km ?? toko?.radius_pengiriman_km ?? 15;

  const jarak_km = calculateDistanceKm(storeLat, storeLng, destLat, destLng);

  if (jarak_km > maxRadius) {
    return {
      allowed: false,
      jarak_km,
      biaya_pengiriman: 0,
      radius_maksimal_km: maxRadius,
      aturan_nama: aturan?.nama ?? "Standar",
      reason: `Jarak pengiriman (${jarak_km} km) melebihi batas radius maksimal (${maxRadius} km).`,
    };
  }

  const jarakMin = aturan?.jarak_minimal_km ?? 3;
  const ongkirMin = aturan?.ongkir_minimal ?? 8000;
  const biayaPerKm = aturan?.biaya_per_km ?? 2500;

  let biaya_pengiriman = ongkirMin;
  if (jarak_km > jarakMin) {
    const extraKm = Math.ceil(jarak_km - jarakMin);
    biaya_pengiriman = ongkirMin + extraKm * biayaPerKm;
  }

  return {
    allowed: true,
    jarak_km,
    biaya_pengiriman,
    radius_maksimal_km: maxRadius,
    aturan_nama: aturan?.nama ?? "Ongkir Standar",
  };
}
