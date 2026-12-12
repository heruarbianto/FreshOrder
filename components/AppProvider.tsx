"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export interface AuthUser {
  id: string;
  nama: string;
  no_hp: string;
  email: string | null;
  email_terverifikasi: boolean;
  role: "CUSTOMER" | "ADMIN" | "KURIR";
  foto_profil: string | null;
}

export interface StoreStatusInfo {
  isOpen: boolean;
  code: string;
  reason: string;
  jam_buka: string;
  jam_tutup: string;
  current_time_wib: string;
  tanggal_tutup_mulai?: string | null;
  tanggal_tutup_sampai?: string | null;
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
  } | null;
}

interface ToastItem {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

interface AppContextValue {
  user: AuthUser | null;
  loadingUser: boolean;
  cartCount: number;
  unreadNotifications: number;
  storeStatus: StoreStatusInfo | null;
  refreshAuth: () => Promise<void>;
  refreshStoreStatus: () => Promise<void>;
  logout: () => Promise<void>;
  toast: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [cartCount, setCartCount] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [storeStatus, setStoreStatus] = useState<StoreStatusInfo | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback(
    (message: string, type: "success" | "error" | "info" = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setUser(json.data?.user ?? null);
        setCartCount(json.data?.cartCount ?? 0);
        setUnreadNotifications(json.data?.unreadNotifications ?? 0);
      }
    } catch {
      // silent
    } finally {
      setLoadingUser(false);
    }
  }, []);

  const refreshStoreStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/store/status", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setStoreStatus(json.data?.storeStatus ?? null);
      }
    } catch {
      // silent
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCartCount(0);
    setUnreadNotifications(0);
    toast("Anda berhasil keluar", "info");
  }, [toast]);

  useEffect(() => {
    refreshAuth();
    refreshStoreStatus();
  }, [refreshAuth, refreshStoreStatus]);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingUser,
        cartCount,
        unreadNotifications,
        storeStatus,
        refreshAuth,
        refreshStoreStatus,
        logout,
        toast,
      }}
    >
      {children}

      {/* Global Toast Container */}
      <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[100] pointer-events-none flex flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl shadow-lg border backdrop-blur-md text-sm font-medium ${
                t.type === "success"
                  ? "bg-emerald-950/95 text-emerald-50 border-emerald-700/60"
                  : t.type === "error"
                  ? "bg-rose-950/95 text-rose-50 border-rose-700/60"
                  : "bg-slate-900/95 text-slate-50 border-slate-700/60"
              }`}
            >
              {t.type === "success" && (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              )}
              {t.type === "error" && (
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              )}
              {t.type === "info" && (
                <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              )}
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="opacity-70 hover:opacity-100 transition-opacity"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
