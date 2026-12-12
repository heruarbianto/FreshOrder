import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/app/fungsi/general";
import { RoleUser } from "@/app/generated/prisma/enums";

export const SESSION_COOKIE_NAME = "freshorder_session";

function getJwtSecret() {
  const raw =
    process.env.JWT_SESSION_SECRET ||
    process.env.JWT_REGISTRATION_SECRET ||
    "freshorder-super-secret-key-2026";
  return new TextEncoder().encode(raw);
}

export interface SessionPayload {
  userId: string;
  role: RoleUser;
  nama: string;
  email?: string | null;
  no_hp: string;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    role: payload.role,
    nama: payload.nama,
    email: payload.email ?? null,
    no_hp: payload.no_hp,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.userId || !payload.role) return null;
    return {
      userId: String(payload.userId),
      role: payload.role as RoleUser,
      nama: String(payload.nama || ""),
      email: payload.email ? String(payload.email) : null,
      no_hp: String(payload.no_hp || ""),
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  try {
    const user = await prisma.user.findUnique({
      where: { id: BigInt(session.userId) },
      select: {
        id: true,
        nama: true,
        no_hp: true,
        email: true,
        email_terverifikasi: true,
        role: true,
        foto_profil: true,
        aktif: true,
        terakhir_login: true,
        dibuat_pada: true,
      },
    });
    if (!user || !user.aktif) return null;
    return user;
  } catch {
    return null;
  }
}

export async function requireUser(allowedRoles?: RoleUser[]) {
  const user = await getCurrentUser();
  if (!user) {
    return { user: null, error: "Silakan login terlebih dahulu", status: 401 as const };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      error: "Anda tidak memiliki akses untuk fitur ini",
      status: 403 as const,
    };
  }
  return { user, error: null, status: 200 as const };
}
