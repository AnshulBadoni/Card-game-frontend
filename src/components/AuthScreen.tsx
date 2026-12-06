import React, { useState } from "react";
import { Lock, Mail, Sparkles, User } from "lucide-react";
import { api, setAuthToken } from "../api/client";
import { UserProfile } from "../types/game";

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === "register"
          ? await api.auth.register({ username, email, password })
          : await api.auth.login({ email, password });

      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.auth.login({
        email: "admin@cardclub.local",
        password: "Admin123!",
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-transparent text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#252830] bg-[#15171c] p-6 sm:p-8 shadow-2xl anim-enter-top">
        <div className="flex items-center gap-3 mb-6">
          <img
            src="/assets/club-crest.jpg"
            alt="Card Club"
            className="w-11 h-11 rounded-xl object-contain bg-[#f4f5f7] p-0.5 shrink-0"
          />
          <div>
            <h1 className="font-display text-2xl font-black tracking-tight text-white">
              Card Club
            </h1>
            <p className="text-xs text-[#9ca3af]">
              Collectible Card Battle Arena
            </p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0e1014] border border-[#252830] mb-5">
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`py-2 rounded-md text-xs font-bold transition cursor-pointer ${
              mode === "register"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[#9ca3af] hover:text-white"
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`py-2 rounded-md text-xs font-bold transition cursor-pointer ${
              mode === "login"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[#9ca3af] hover:text-white"
            }`}
          >
            Sign In
          </button>
        </div>

        {mode === "register" && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg border border-[var(--accent)]/30 bg-[var(--accent)]/10 flex items-center gap-2.5 text-xs text-[#e5e7eb]">
            <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>
              New players start with <strong className="text-[var(--accent)]">100G</strong>,{" "}
              <strong className="text-[var(--accent)]">100 EXP</strong> &amp; 3 starter cards.
            </span>
          </div>
        )}

        {error && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {mode === "register" && (
            <div>
              <label className="block text-[11px] font-semibold text-[#9ca3af] mb-1">
                Player Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#252830] bg-[#0e1014] text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[#9ca3af] mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#252830] bg-[#0e1014] text-sm text-white focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#9ca3af] mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#252830] bg-[#0e1014] text-sm text-white focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-extrabold transition cursor-pointer disabled:opacity-50"
          >
            {loading
              ? "Connecting..."
              : mode === "register"
              ? "Register & Claim 100G"
              : "Sign In"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#252830] flex items-center justify-between gap-2 text-xs text-[#9ca3af]">
          <span>Testing Admin / Story Builder?</span>
          <button
            type="button"
            disabled={loading}
            onClick={handleAdminDemo}
            className="px-3 py-1.5 rounded-md border border-[#2c303a] bg-[#1b1e25] hover:border-[var(--accent)] text-white font-semibold cursor-pointer transition"
          >
            Admin Demo Login
          </button>
        </div>
      </div>
    </div>
  );
};
