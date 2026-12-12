import { prisma } from "@/app/fungsi/general";

export interface StoreStatusResult {
  isOpen: boolean;
  code:
    | "OPEN"
    | "CLOSED_MANUAL"
    | "CLOSED_TEMPORARY_RANGE"
    | "CLOSED_OUTSIDE_HOURS"
    | "NOT_CONFIGURED";
  reason: string;
  jam_buka: string;
  jam_tutup: string;
  current_time_wib: string;
  tanggal_tutup_mulai?: Date | null;
  tanggal_tutup_sampai?: Date | null;
  toko: {
    id: string;
    nama_toko: string;
    nomor_whatsapp: string;
    latitude_toko: number;
    longitude_toko: number;
    radius_pengiriman_km: number;
    minimum_order: number;
    biaya_layanan: number;
    jam_buka: string;
    jam_tutup: string;
    status_toko: boolean;
    tutup_sementara: boolean;
    alasan_tutup: string | null;
    tanggal_tutup_mulai: Date | null;
    tanggal_tutup_sampai: Date | null;
  } | null;
}

function getJakartaHHMM(now: Date): { hhmm: string; minutes: number } {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const hhmm = formatter.format(now);
  const [h, m] = hhmm.split(":").map(Number);
  return { hhmm, minutes: h * 60 + m };
}

function parseTimeToMinutes(timeStr: string): number {
  const parts = timeStr.trim().split(":");
  const h = Number(parts[0] || 0);
  const m = Number(parts[1] || 0);
  return h * 60 + m;
}

/**
 * Implements exact flowchart in `flowBisnis/Toko Buka Tutup Logic.svg`:
 * 1. Check status_toko == true?
 *    - No -> Tutup Sementara + Tampil Alasan
 *    - Yes -> Check tutup_sementara == true?
 *      - Yes -> Check Rentang Tanggal Tutup (tanggal_tutup_mulai .. tanggal_tutup_sampai)
 *        - Dalam Rentang Tutup -> Tutup
 *        - Di luar Rentang -> Check Jam Operasional
 *      - No -> Check Jam Operasional
 * 2. Check Jam Operasional (jam_buka .. jam_tutup)
 *    - Di Dalam Jam Buka -> BUKA - Lanjut
 *    - Di Luar Jam -> Tutup - Diluar Jam Operasional
 */
export function evaluateStoreStatus(
  toko: {
    id: bigint;
    nama_toko: string;
    nomor_whatsapp: string;
    latitude_toko: number;
    longitude_toko: number;
    radius_pengiriman_km: number;
    minimum_order: number;
    biaya_layanan: number;
    jam_buka: string;
    jam_tutup: string;
    status_toko: boolean;
    tutup_sementara: boolean;
    alasan_tutup: string | null;
    tanggal_tutup_mulai: Date | null;
    tanggal_tutup_sampai: Date | null;
  } | null,
  now: Date = new Date()
): StoreStatusResult {
  const { hhmm, minutes } = getJakartaHHMM(now);

  if (!toko) {
    return {
      isOpen: false,
      code: "NOT_CONFIGURED",
      reason: "Pengaturan toko belum dikonfigurasi oleh admin.",
      jam_buka: "07:00",
      jam_tutup: "20:00",
      current_time_wib: hhmm,
      toko: null,
    };
  }

  const serializedToko = {
    ...toko,
    id: toko.id.toString(),
  };

  // Step 1: status_toko == true?
  if (!toko.status_toko) {
    return {
      isOpen: false,
      code: "CLOSED_MANUAL",
      reason: toko.alasan_tutup || "Toko sedang tutup sementara.",
      jam_buka: toko.jam_buka,
      jam_tutup: toko.jam_tutup,
      current_time_wib: hhmm,
      tanggal_tutup_mulai: toko.tanggal_tutup_mulai,
      tanggal_tutup_sampai: toko.tanggal_tutup_sampai,
      toko: serializedToko,
    };
  }

  // Step 2: tutup_sementara == true?
  if (toko.tutup_sementara) {
    const start = toko.tanggal_tutup_mulai ? new Date(toko.tanggal_tutup_mulai) : null;
    const end = toko.tanggal_tutup_sampai ? new Date(toko.tanggal_tutup_sampai) : null;

    const inRange =
      (!start && !end) ||
      (start && !end && now >= start) ||
      (!start && end && now <= end) ||
      (start && end && now >= start && now <= end);

    if (inRange) {
      return {
        isOpen: false,
        code: "CLOSED_TEMPORARY_RANGE",
        reason:
          toko.alasan_tutup ||
          "Toko sedang tutup sementara sesuai jadwal libur.",
        jam_buka: toko.jam_buka,
        jam_tutup: toko.jam_tutup,
        current_time_wib: hhmm,
        tanggal_tutup_mulai: toko.tanggal_tutup_mulai,
        tanggal_tutup_sampai: toko.tanggal_tutup_sampai,
        toko: serializedToko,
      };
    }
  }

  // Step 3: Cek Jam Operasional
  const openMin = parseTimeToMinutes(toko.jam_buka);
  const closeMin = parseTimeToMinutes(toko.jam_tutup);

  const isWithinHours =
    openMin <= closeMin
      ? minutes >= openMin && minutes <= closeMin
      : minutes >= openMin || minutes <= closeMin;

  if (!isWithinHours) {
    return {
      isOpen: false,
      code: "CLOSED_OUTSIDE_HOURS",
      reason: `Toko tutup di luar jam operasional (${toko.jam_buka} - ${toko.jam_tutup} WIB).`,
      jam_buka: toko.jam_buka,
      jam_tutup: toko.jam_tutup,
      current_time_wib: hhmm,
      toko: serializedToko,
    };
  }

  return {
    isOpen: true,
    code: "OPEN",
    reason: `Toko buka (${toko.jam_buka} - ${toko.jam_tutup} WIB)`,
    jam_buka: toko.jam_buka,
    jam_tutup: toko.jam_tutup,
    current_time_wib: hhmm,
    toko: serializedToko,
  };
}

export async function getStoreStatus(): Promise<StoreStatusResult> {
  const toko = await prisma.pengaturanToko.findFirst({
    orderBy: { id: "asc" },
  });
  return evaluateStoreStatus(toko);
}
