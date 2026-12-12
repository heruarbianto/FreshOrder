"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Leaf,
  Mail,
  Lock,
  ArrowRight,
  KeyRound,
  Loader2,
  UserCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth, toast } = useApp();

  const [mode, setMode] = useState<"PASSWORD" | "OTP">("PASSWORD");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // OTP Login states
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Login gagal", "error");
        return;
      }
      await refreshAuth();
      toast(`Selamat datang kembali, ${json.data.user.nama}!`, "success");
      const role = json.data.user.role;
      if (role === "ADMIN") router.push("/admin");
      else if (role === "KURIR") router.push("/kurir");
      else router.push("/");
    } catch {
      toast("Kesalahan jaringan saat login", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!otpEmail.trim()) {
      toast("Masukkan email terlebih dahulu", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/req-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, purpose: "LOGIN" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal mengirim OTP", "error");
        return;
      }
      setOtpSent(true);
      setDevOtpHint(json.data?.devOtp ?? null);
      toast("Kode OTP 6 digit telah dikirim ke email Anda", "success");
    } catch {
      toast("Gagal menghubungi server", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const vRes = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, otp: otpCode, purpose: "LOGIN" }),
      });
      const vJson = await vRes.json();
      if (!vRes.ok) {
        toast(vJson.message || "OTP tidak valid", "error");
        return;
      }

      const lRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verifToken: vJson.data.verifToken }),
      });
      const lJson = await lRes.json();
      if (!lRes.ok) {
        toast(lJson.message || "Gagal masuk dengan OTP", "error");
        return;
      }

      await refreshAuth();
      toast(`Selamat datang, ${lJson.data.user.nama}!`, "success");
      const role = lJson.data.user.role;
      if (role === "ADMIN") router.push("/admin");
      else if (role === "KURIR") router.push("/kurir");
      else router.push("/");
    } catch {
      toast("Kesalahan jaringan", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-[#f7faf7] to-teal-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-emerald-950/5 border border-emerald-100 p-6 sm:p-8 space-y-6"
      >
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/25">
              <Leaf className="w-6 h-6" />
            </div>
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900">Masuk ke FreshOrder</h1>
          <p className="text-sm text-slate-500">
            Belanja sayur & sembako segar langsung dari pasar
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100">
          <button
            type="button"
            onClick={() => setMode("PASSWORD")}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              mode === "PASSWORD"
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-500"
            }`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => setMode("OTP")}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              mode === "OTP"
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-500"
            }`}
          >
            Login via OTP Email
          </button>
        </div>

        {mode === "PASSWORD" ? (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Email atau Nomor HP</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="nama@email.com atau 62812..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">Password</label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-emerald-600 hover:underline"
                >
                  Lupa password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Masuk Sekarang <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtpLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Email Terdaftar</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRequestOtp}
                  className="px-4 h-11 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs shrink-0"
                >
                  {otpSent ? "Kirim Ulang" : "Kirim OTP"}
                </button>
              </div>
            </div>

            {devOtpHint && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Mode Dev — Kode OTP Anda:{" "}
                <span className="font-mono font-extrabold">{devOtpHint}</span>
              </div>
            )}

            {otpSent && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Kode OTP (6 Digit)</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !otpSent}
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verifikasi & Masuk"}
            </button>
          </form>
        )}

        {/* Quick Fill Demo Accounts */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center">
            Akses Cepat Akun Seed
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode("PASSWORD");
                setIdentifier("customer@tokosayur.com");
                setPassword("customer123");
              }}
              className="p-2 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 text-center transition-all"
            >
              <UserCheck className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
              <span className="text-[11px] font-bold text-slate-700 block">Customer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("PASSWORD");
                setIdentifier("admin@tokosayur.com");
                setPassword("admin123");
              }}
              className="p-2 rounded-xl border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-center transition-all"
            >
              <ShieldCheck className="w-4 h-4 text-slate-800 mx-auto mb-1" />
              <span className="text-[11px] font-bold text-slate-700 block">Admin</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("PASSWORD");
                setIdentifier("kurir@tokosayur.com");
                setPassword("kurir123");
              }}
              className="p-2 rounded-xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50/50 text-center transition-all"
            >
              <Truck className="w-4 h-4 text-teal-600 mx-auto mb-1" />
              <span className="text-[11px] font-bold text-slate-700 block">Kurir</span>
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-slate-500">
          Belum punya akun?{" "}
          <Link href="/register" className="font-bold text-emerald-600 hover:underline">
            Daftar Gratis
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
