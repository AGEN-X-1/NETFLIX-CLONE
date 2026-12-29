"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiError } from "@/lib/api";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<"login" | "forgot" | "reset">("login");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      router.push("/profiles");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; dev_reset_token?: string }>(
        "/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );
      if (res.dev_reset_token) {
        setResetToken(res.dev_reset_token);
        setInfoMsg(`Dev mode reset token generated: ${res.dev_reset_token}`);
      } else {
        setInfoMsg(res.message);
      }
      setMode("reset");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: resetToken, new_password: newPassword }),
      });
      setInfoMsg("Password updated. You can now sign in.");
      setMode("login");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 pt-20 pb-12">
        <div className="w-full max-w-md rounded-xl bg-[#141414] border border-white/10 p-8 shadow-2xl">
          <h1 className="text-2xl font-bold mb-2">
            {mode === "login"
              ? "Sign In"
              : mode === "forgot"
              ? "Reset Password"
              : "Set New Password"}
          </h1>
          <p className="text-sm text-neutral-400 mb-6">
            {mode === "login"
              ? "Welcome back to StreamFlix."
              : "Enter your account email to reset your password."}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
              {error}
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm break-all">
              {infoMsg}
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded bg-[#1e1e1e] border border-white/15 text-white text-sm focus:outline-none focus:border-[#E50914]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPwd ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded bg-[#1e1e1e] border border-white/15 text-white text-sm focus:outline-none focus:border-[#E50914]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="absolute right-3 top-2.5 text-neutral-400 hover:text-white"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded bg-[#E50914] hover:bg-[#f40612] disabled:opacity-60 font-semibold text-white flex items-center justify-center gap-2 transition"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Sign In
              </button>

              <div className="flex items-center justify-between text-xs text-neutral-400 pt-1">
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="hover:text-white underline"
                >
                  Forgot password?
                </button>
                <Link href="/register" className="hover:text-white">
                  New to StreamFlix? <span className="text-white font-semibold">Sign up</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-2">
                <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                  Demo Credentials
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("demo@streamflix.io");
                      setPassword("Demo@1234");
                    }}
                    className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/15 text-xs text-neutral-200 transition"
                  >
                    Demo Viewer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("admin@streamflix.io");
                      setPassword("Admin@1234");
                    }}
                    className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/15 text-xs text-neutral-200 transition"
                  >
                    Admin Account
                  </button>
                </div>
              </div>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Account email"
                className="w-full px-3.5 py-2.5 rounded bg-[#1e1e1e] border border-white/15 text-white text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded bg-[#E50914] hover:bg-[#f40612] font-semibold text-white"
              >
                Send Reset Token
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-xs text-neutral-400 hover:text-white"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Reset token"
                className="w-full px-3.5 py-2.5 rounded bg-[#1e1e1e] border border-white/15 text-white text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full px-3.5 py-2.5 rounded bg-[#1e1e1e] border border-white/15 text-white text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded bg-[#E50914] hover:bg-[#f40612] font-semibold text-white"
              >
                Update Password
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
