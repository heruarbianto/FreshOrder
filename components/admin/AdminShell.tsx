"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  TicketPercent,
  Wallet,
  Settings,
  Users,
  Leaf,
  Store,
  Truck,
  LogOut,
  Menu,
  X,
  Loader2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Pesanan & Alur", icon: ShoppingCart },
  { href: "/admin/products", label: "Produk & Kategori", icon: Package },
  { href: "/admin/stock", label: "Stok & Mutasi", icon: Boxes },
  { href: "/admin/vouchers", label: "Voucher Promo", icon: TicketPercent },
  { href: "/admin/finance", label: "Keuangan & Laporan", icon: Wallet },
  { href: "/admin/users", label: "Pengguna & Kurir", icon: Users },
  { href: "/admin/settings", label: "Toko & Pengaturan", icon: Settings },
];

export function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loadingUser, storeStatus, logout, toast } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loadingUser) {
      if (!user) {
        router.push("/login");
      } else if (user.role !== "ADMIN") {
        toast("Akses khusus Admin", "error");
        router.push("/");
      }
    }
  }, [user, loadingUser, router, toast]);

  if (loadingUser || !user || user.role !== "ADMIN") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f7f5]">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#0b1f1a] text-emerald-50">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <Link href="/admin" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center shadow-lg">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <p className="font-extrabold text-sm leading-tight text-white">FreshOrder</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              Admin Command
            </p>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Store Status Pill */}
      <div className="px-4 pt-4">
        <Link
          href="/admin/settings"
          className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
            storeStatus?.isOpen
              ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-200 hover:bg-emerald-500/20"
              : "bg-rose-500/15 border-rose-400/30 text-rose-200 hover:bg-rose-500/20"
          }`}
        >
          <span className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                storeStatus?.isOpen ? "bg-emerald-400 animate-pulse" : "bg-rose-400"
              }`}
            />
            {storeStatus?.isOpen ? "Toko BUKA" : "Toko TUTUP"}
          </span>
          <span className="text-[10px] opacity-80">
            {storeStatus?.jam_buka}-{storeStatus?.jam_tutup}
          </span>
        </Link>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                active
                  ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                  : "text-emerald-100/75 hover:text-white hover:bg-white/8"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Portal Switch & Logout */}
      <div className="p-3 border-t border-white/10 space-y-1.5">
        <div className="grid grid-cols-2 gap-1.5">
          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-emerald-100"
          >
            <Store className="w-3.5 h-3.5" /> Toko
          </Link>
          <Link
            href="/kurir"
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-emerald-100"
          >
            <Truck className="w-3.5 h-3.5" /> Kurir
          </Link>
        </div>
        <button
          onClick={async () => {
            await logout();
            router.push("/login");
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-bold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" /> Keluar ({user.nama})
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f7f5] text-slate-900">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-64 h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base sm:text-lg text-slate-900 truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
