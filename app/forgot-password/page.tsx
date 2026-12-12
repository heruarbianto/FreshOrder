"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Leaf, Mail, KeyRound, Lock, Loader2, ArrowLeft } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { toast } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [verifToken, setVerifToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/req-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: "FORGOT_PASSWORD" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Email tidak ditemukan", "error");
        return;
      }
      setDevOtpHint(json.data?.devOtp ?? null);
      toast("OTP reset password telah dikirim", "success");
      setStep(2);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, purpose: "FORGOT_PASSWORD" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "OTP tidak valid", "error");
        return;
      }
      setVerifToken(json.data.verifToken);
      setStep(3);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verifToken, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message || "Gagal mereset password", "error");
        return;
      }
      toast("Password berhasil diperbarui! Silakan login.", "success");
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-[#f7faf7] to-teal-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-emerald-100 p-6 sm:p-8 space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
            <Leaf className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Reset Password</h1>
          <p className="text-xs text-slate-500">Verifikasi melalui kode OTP email Anda</p>
        </div>

        {step === 1 && (
          <form onSubmit={requestOtp} className="space-y-4">
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email terdaftar Anda"
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Kirim OTP Reset"}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={verifyOtp} className="space-y-4">
            {devOtpHint && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Mode Dev — Kode OTP: <strong className="font-mono">{devOtpHint}</strong>
              </div>
            )}
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="Kode OTP 6 digit"
                className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-200 font-mono tracking-widest text-base"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Verifikasi OTP"}
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={resetPassword} className="space-y-4">
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Password baru (min 6 karakter)"
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Simpan Password Baru"}
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-emerald-700"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Login
        </Link>
      </motion.div>
    </div>
  );
}
