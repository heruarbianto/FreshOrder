"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Home,
  ShoppingBag,
  ClipboardList,
  Bell,
  User,
  Leaf,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

export function CustomerShell({
  children,
  hideBottomNav = false,
}: {
  children: React.ReactNode;
  hideBottomNav?: boolean;
}) {
  const pathname = usePathname();
  const { user, cartCount, unreadNotifications, storeStatus } = useApp();

  const navItems = [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/cart", label: "Keranjang", icon: ShoppingBag, badge: cartCount },
    { href: "/orders", label: "Pesanan", icon: ClipboardList },
    {
      href: "/notifications",
      label: "Notif",
      icon: Bell,
      badge: unreadNotifications,
    },
    { href: user ? "/profile" : "/login", label: user ? "Akun" : "Masuk", icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf7] text-slate-900">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl border-b border-emerald-100/80">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="font-extrabold text-base tracking-tight text-slate-900 block">
                {storeStatus?.toko?.nama_toko || "FreshOrder"}
              </span>
              <span className="text-[11px] font-medium text-emerald-700 flex items-center gap-1">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    storeStatus?.isOpen
                      ? "bg-emerald-500 animate-pulse"
                      : "bg-rose-500"
                  }`}
                />
                {storeStatus
                  ? storeStatus.isOpen
                    ? `Buka • ${storeStatus.jam_buka}-${storeStatus.jam_tutup}`
                    : "Toko Sedang Tutup"
                  : "Memuat status..."}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation & Role Quick-Switch */}
          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/"
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                pathname === "/"
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Belanja
            </Link>
            <Link
              href="/orders"
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                pathname.startsWith("/orders")
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Pesanan Saya
            </Link>
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1.5 transition-colors ml-1"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Admin Panel
              </Link>
            )}
            {(user?.role === "KURIR" || user?.role === "ADMIN") && (
              <Link
                href="/kurir"
                className="px-3.5 py-2 rounded-xl text-sm font-semibold bg-teal-50 text-teal-800 hover:bg-teal-100 flex items-center gap-1.5 transition-colors"
              >
                <Truck className="w-4 h-4" />
                Portal Kurir
              </Link>
            )}
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-2">
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className="md:hidden p-2 rounded-xl bg-slate-900 text-white"
                title="Admin Panel"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </Link>
            )}
            {user?.role === "KURIR" && (
              <Link
                href="/kurir"
                className="md:hidden p-2 rounded-xl bg-teal-600 text-white"
                title="Portal Kurir"
              >
                <Truck className="w-4 h-4" />
              </Link>
            )}

            <Link
              href="/notifications"
              className="relative p-2.5 rounded-xl bg-slate-100/80 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              className="relative hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition-all"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Keranjang</span>
              {cartCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-emerald-700 text-xs font-extrabold">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <Link
                href="/profile"
                className="hidden md:flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl border border-slate-200 hover:border-emerald-300 bg-white transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center">
                  {user.nama.slice(0, 1).toUpperCase()}
                </div>
                <span className="text-sm font-semibold text-slate-800 max-w-[110px] truncate">
                  {user.nama}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden md:inline-flex items-center px-4 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-sm font-semibold transition-colors"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>

        {/* Store Closed Alert Banner (Toko Buka Tutup Logic) */}
        {storeStatus && !storeStatus.isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            className="bg-gradient-to-r from-rose-600 to-orange-600 text-white"
          >
            <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <div className="flex-1">
                <span className="font-bold">Toko Sedang Tutup: </span>
                <span>{storeStatus.reason}</span>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1 bg-white/15 px-2.5 py-0.5 rounded-full text-xs">
                <Clock className="w-3.5 h-3.5" />
                {storeStatus.jam_buka} - {storeStatus.jam_tutup} WIB
              </span>
            </div>
          </motion.div>
        )}
      </header>

      {/* Main Content */}
      <main className={`flex-1 ${hideBottomNav ? "pb-8" : "pb-24 md:pb-12"}`}>
        {children}
      </main>

      {/* Mobile-First Bottom Navigation */}
      {!hideBottomNav && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] safe-bottom">
          <div className="grid grid-cols-5 px-2 pt-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="relative flex flex-col items-center justify-center py-1.5 gap-0.5"
                >
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 32 }}
                      className="absolute inset-x-2 top-0.5 bottom-0.5 rounded-2xl bg-emerald-50"
                    />
                  )}
                  <div className="relative z-10">
                    <Icon
                      className={`w-5 h-5 transition-colors ${
                        isActive ? "text-emerald-600" : "text-slate-400"
                      }`}
                    />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                        {item.badge > 9 ? "9+" : item.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`relative z-10 text-[10px] font-semibold ${
                      isActive ? "text-emerald-700" : "text-slate-500"
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
