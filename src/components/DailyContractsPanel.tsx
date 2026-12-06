import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Gift,
  History,
  Lock,
  RefreshCw,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import {
  api,
  DailyContractHistoryEntry,
  DailyContractsAssignment,
} from "../api/client";
import { UserProfile } from "../types/game";

interface DailyContractsPanelProps {
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
}

// Same cuts as the dashboard
const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CUT_BADGE =
  "[clip-path:polygon(0_0,100%_0,100%_100%,8px_100%,0_calc(100%_-_8px))]";

// Identical coin to the dashboard
const Coin: React.FC = () => (
  <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[9px] font-extrabold flex items-center justify-center ring-1 ring-black/30 shrink-0">
    G
  </span>
);

// Monochrome escalation — gray → white → accent. No foreign hues.
const DIFFICULTY_STYLES: Record<
  "easy" | "medium" | "hard",
  { tag: string; dot: string; label: string }
> = {
  easy: {
    tag: "border-[#252830] bg-black/30 text-[#8e95a2]",
    dot: "bg-[#4a5060]",
    label: "Easy",
  },
  medium: {
    tag: "border-[#3a404d] bg-black/30 text-white/80",
    dot: "bg-white/70",
    label: "Medium",
  },
  hard: {
    tag: "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-[var(--accent)]",
    dot: "bg-[var(--accent)]",
    label: "Hard",
  },
};

function formatCountdown(nextResetAt: string): string {
  const diffMs = Math.max(0, new Date(nextResetAt).getTime() - Date.now());
  const totalSec = Math.floor(diffMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

export const DailyContractsPanel: React.FC<DailyContractsPanelProps> = ({
  onUserUpdated,
}) => {
  const [assignment, setAssignment] = useState<DailyContractsAssignment | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimingBonus, setClaimingBonus] = useState(false);
  const [countdown, setCountdown] = useState("--h --m --s");
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<DailyContractHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.dailyContracts.getToday();
      setAssignment(res.assignment);
      setCountdown(formatCountdown(res.assignment.nextResetAt));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load daily contracts"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContracts();
  }, [loadContracts]);

  useEffect(() => {
    if (!assignment?.nextResetAt) return;
    const id = setInterval(() => {
      setCountdown(formatCountdown(assignment.nextResetAt));
    }, 1000);
    return () => clearInterval(id);
  }, [assignment?.nextResetAt]);

  useEffect(() => {
    if (!showHistory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowHistory(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showHistory]);

  const handleClaimContract = async (contractId: string) => {
    if (claimingId || claimingBonus) return;
    setClaimingId(contractId);
    setError(null);
    try {
      const res = await api.dailyContracts.claimContract(contractId);
      setAssignment(res.assignment);
      onUserUpdated?.(
        res.user,
        `Contract claimed: +${res.reward.gold}G, +${res.reward.exp} EXP`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to claim contract reward"
      );
    } finally {
      setClaimingId(null);
    }
  };

  const handleClaimBonus = async () => {
    if (claimingBonus || claimingId) return;
    setClaimingBonus(true);
    setError(null);
    try {
      const res = await api.dailyContracts.claimBonus();
      setAssignment(res.assignment);
      onUserUpdated?.(
        res.user,
        `Daily Bonus claimed: +${res.reward.gold}G, +${res.reward.exp} EXP`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to claim daily bonus"
      );
    } finally {
      setClaimingBonus(false);
    }
  };

  const openHistory = async () => {
    setShowHistory(true);
    setHistoryLoading(true);
    try {
      const res = await api.dailyContracts.history(14);
      setHistory(res.history);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const completedCount =
    assignment?.contracts.filter((c) => c.completed).length ?? 0;
  const totalCount = assignment?.contracts.length ?? 3;
  const busy = Boolean(claimingId) || claimingBonus;

  return (
    <section
      aria-label="Daily Contracts"
      style={{ animationDelay: "150ms" }}
      className={`anim-enter-bottom relative overflow-hidden border border-[#252830] bg-[#15171c] p-4 sm:p-5 flex flex-col gap-4 ${CUT}`}
    >
      {/* Faint watermark, Events-tile style */}
      <Target className="pointer-events-none absolute -top-8 -right-6 w-36 h-36 text-white opacity-[0.04] rotate-12" />

      {/* ── Header: micro-label + display headline, same as the bento tiles ── */}
      <header className="relative z-10 flex items-center justify-between gap-3 border-b border-[#252830] pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-10 h-10 border border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0 ${CUT_BADGE}`}
          >
            <Target className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase">
              Missions
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-black italic uppercase tracking-tight text-white leading-none truncate">
              Daily Contracts
            </h2>
          </div>
          {assignment && (
            <span className="bg-[#0b0c0e] text-[var(--accent)] text-[11px] font-black px-2 py-1 rounded tabular-nums leading-none shrink-0">
              {completedCount}/{totalCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Hero countdown chip, 1:1 */}
          <span className="inline-flex items-center gap-1.5 bg-black/40 backdrop-blur-sm border border-white/15 rounded px-2 py-1 text-[10px] font-bold tracking-wider text-white/90 uppercase tabular-nums">
            <Clock className="w-3 h-3 text-[var(--accent)]" />
            {countdown}
          </span>
          {/* Extras-gear button, 1:1 */}
          <button
            type="button"
            onClick={() => void openHistory()}
            aria-label="View contract history"
            title="History"
            className="flex items-center gap-2 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-[#9ca3af] hover:text-[var(--accent)] px-2.5 sm:px-3 py-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <History className="w-4 h-4" />
            <span className="hidden md:inline text-xs font-bold uppercase tracking-wider">
              History
            </span>
          </button>
        </div>
      </header>

      {/* ── Skeleton — same shape as the real cards ── */}
      {loading && (
        <div className="relative z-10 flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`h-56 border border-[#252830] bg-[#101216] animate-pulse flex flex-col ${CUT}`}
              >
                <div className="p-4 flex flex-col gap-2.5 flex-1">
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-14 bg-white/[0.06]" />
                    <div className="h-4 w-12 bg-white/[0.06]" />
                  </div>
                  <div className="h-4 w-3/4 bg-white/[0.06]" />
                  <div className="h-2.5 w-full bg-white/[0.05]" />
                  <div className="h-2.5 w-2/3 bg-white/[0.05]" />
                  <div className="mt-auto h-1 w-full bg-white/[0.06]" />
                </div>
                <div className="h-11 border-t border-[#252830] bg-white/[0.04]" />
              </div>
            ))}
          </div>
          <div className={`h-14 border border-[#252830] bg-[#101216] animate-pulse ${CUT_SM}`} />
        </div>
      )}

      {/* ── Error ── */}
      {!loading && error && (
        <div className="relative z-10 border border-red-500/40 bg-red-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs text-red-300">
          <span className="min-w-0">{error}</span>
          <button
            type="button"
            onClick={() => void loadContracts()}
            className="h-8 px-3 border border-red-400/40 hover:border-red-300 bg-black/20 text-white font-bold text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {/* ── Contracts ── */}
      {!loading && assignment && (
        <>
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {assignment.contracts.map((contract) => {
              const style = DIFFICULTY_STYLES[contract.difficulty];
              const pct = Math.min(
                100,
                Math.round((contract.progress / contract.target) * 100)
              );
              const isClaiming = claimingId === contract.id;

              return (
                <div
                  key={contract.id}
                  className={`group relative overflow-hidden border border-[#252830] bg-[#101216] hover:border-[var(--accent)]/70 hover:-translate-y-1 transition-all duration-300 flex flex-col ${CUT}`}
                >
                  {/* Hover shine sweep, hero/market style */}
                  <span className="pointer-events-none absolute inset-0 z-[5] -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/[0.05] to-transparent" />

                  <div className="relative z-10 p-4 sm:p-5 flex flex-col gap-2 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`border px-1.5 py-0.5 text-[9px] font-black tracking-[0.18em] uppercase ${style.tag}`}
                      >
                        {style.label}
                      </span>
                      <span className="flex items-center gap-1 text-sm font-bold text-white tabular-nums shrink-0">
                        <Coin />
                        {contract.reward.gold}
                        <span className="ml-1 text-[10px] font-black text-[var(--accent)] hidden lg:inline">
                          +{contract.reward.exp} EXP
                        </span>
                      </span>
                    </div>

                    <h3 className="font-display text-[15px] sm:text-base font-extrabold italic uppercase tracking-tight text-white leading-tight line-clamp-1">
                      {contract.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-[#9ca3af] leading-relaxed line-clamp-2">
                      {contract.description}
                    </p>

                    {/* mt-auto keeps progress + CTA aligned across cards */}
                    <div className="mt-auto pt-2">
                      <div className="flex items-center justify-between text-[9px] font-black tracking-[0.18em] uppercase mb-1.5">
                        <span className="text-[#8e95a2]">Progress</span>
                        <span className="text-white/80 tabular-nums tracking-normal text-[10px] font-bold">
                          {contract.progress} / {contract.target}
                        </span>
                      </div>
                      <div className="h-1 w-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* ── Full-width action bar — the "Let's go!" signature ── */}
                  {contract.claimed ? (
                    <div className="relative z-10 h-11 px-4 bg-white/[0.04] border-t border-[#252830] flex items-center justify-between">
                      <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-white/60">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                        Claimed
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-bold text-white/50 tabular-nums">
                        <Coin />
                        {contract.reward.gold}
                      </span>
                    </div>
                  ) : contract.completed ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleClaimContract(contract.id)}
                      className="group/btn relative z-10 w-full h-11 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-bold text-sm flex items-center justify-between border-t border-black/10 transition cursor-pointer hover:brightness-110 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-black/40"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-[#0b0c0e] text-[var(--accent)] text-xs flex items-center justify-center font-black">
                          →
                        </span>
                        <span className="italic uppercase tracking-wide">
                          {isClaiming ? "Claiming..." : "Claim Reward"}
                        </span>
                      </span>
                      {isClaiming ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ChevronRight className="w-4 h-4 stroke-[2.5] transition-transform group-hover/btn:translate-x-0.5" />
                      )}
                    </button>
                  ) : (
                    <div className="relative z-10 h-11 px-4 bg-black/25 border-t border-[#252830] flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                        In Progress
                      </span>
                      <span className="text-[10px] font-black tabular-nums text-[#8e95a2]">
                        {pct}%
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ── Completion bonus — segmented strip, action owns the right edge ── */}
          <div
            className={`relative z-10 flex flex-col sm:flex-row border border-[#252830] bg-[#101216] overflow-hidden ${CUT_SM}`}
          >
            <div className="flex-1 px-4 py-3.5 flex items-center gap-3 min-w-0">
              <span
                className={`w-9 h-9 border flex items-center justify-center shrink-0 ${CUT_BADGE} ${
                  assignment.dailyBonus.claimed
                    ? "border-[#252830] bg-white/[0.04] text-[var(--accent)]"
                    : assignment.dailyBonus.unlocked
                    ? "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-[var(--accent)]"
                    : "border-[#252830] bg-black/25 text-[#8e95a2]"
                }`}
              >
                {assignment.dailyBonus.claimed ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : assignment.dailyBonus.unlocked ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
              </span>

              <div className="min-w-0">
                <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase flex items-center gap-2">
                  Completion Bonus
                  {assignment.dailyBonus.unlocked &&
                    !assignment.dailyBonus.claimed && (
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent)] opacity-70" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                      </span>
                    )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-white tabular-nums">
                    <Coin />
                    {assignment.dailyBonus.reward.gold}
                  </span>
                  <span className="text-xs font-black text-[var(--accent)] tabular-nums">
                    +{assignment.dailyBonus.reward.exp} EXP
                  </span>
                </div>
                <p className="text-[10px] text-[#8e95a2] mt-1 truncate">
                  {assignment.dailyBonus.claimed
                    ? "Claimed for today."
                    : assignment.dailyBonus.unlocked
                    ? `All ${totalCount} claimed — bonus ready.`
                    : `Claim all ${totalCount} contracts to unlock.`}
                </p>
              </div>
            </div>

            {/* Edge-to-edge action segment; the strip's cut slices this corner */}
            {assignment.dailyBonus.claimed ? (
              <span className="sm:border-l border-t border-[#252830] bg-white/[0.04] px-5 py-3 sm:py-0 flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-white/60 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                Done
              </span>
            ) : assignment.dailyBonus.unlocked ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleClaimBonus()}
                className="sm:border-l border-t border-[#252830] sm:min-w-[9rem] px-5 py-3 sm:py-0 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-black italic uppercase tracking-wider text-sm flex items-center justify-center gap-2 transition cursor-pointer hover:brightness-110 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-black/40"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{claimingBonus ? "Claiming..." : "Claim"}</span>
              </button>
            ) : (
              <span className="sm:border-l border-t border-[#252830] bg-black/25 px-5 py-3 sm:py-0 flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8e95a2] shrink-0">
                <Lock className="w-3.5 h-3.5" />
                Locked
              </span>
            )}
          </div>
        </>
      )}

      {/* ── History modal ── */}
      {showHistory && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowHistory(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Daily contracts history"
            className="w-full max-w-lg max-h-[80vh] border border-[#252830] bg-[#14161d] shadow-2xl anim-enter-bottom flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#252830] shrink-0">
              <div>
                <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase">
                  Record
                </div>
                <h3 className="font-display text-lg font-black italic uppercase tracking-tight text-white leading-tight">
                  Contract History
                </h3>
                <p className="text-[10px] font-black text-[#8e95a2] mt-0.5 uppercase tracking-[0.18em]">
                  Last 14 Days
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="w-9 h-9 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-[#9ca3af] hover:text-[var(--accent)] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close history"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="min-h-0 overflow-y-auto p-4 sm:p-5 flex flex-col gap-2.5">
              {historyLoading ? (
                <div className="py-12 text-center text-[10px] font-black uppercase tracking-[0.2em] text-[#8e95a2] animate-pulse">
                  Loading history...
                </div>
              ) : history.length === 0 ? (
                <div className="py-12 text-center border border-[#252830] bg-[#101216]">
                  <History className="w-6 h-6 mx-auto text-[#3a404d] mb-2" />
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                    No contract history yet
                  </p>
                </div>
              ) : (
                history.map((day) => (
                  <div
                    key={day.date}
                    className={`border border-[#252830] bg-[#101216] p-3.5 flex flex-col gap-2.5 ${CUT_SM}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white tabular-nums tracking-wide">
                        {day.date}
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase tracking-[0.18em] tabular-nums ${
                          day.dailyBonus.claimed
                            ? "text-[var(--accent)]"
                            : "text-[#8e95a2]"
                        }`}
                      >
                        {day.dailyBonus.claimed
                          ? `Bonus +${day.dailyBonus.reward.gold}G`
                          : `${day.contracts.filter((c) => c.completed).length}/${day.contracts.length} Done`}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {day.contracts.map((c) => {
                        const style = DIFFICULTY_STYLES[c.difficulty];
                        return (
                          <div
                            key={c.id}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span className={`w-1.5 h-1.5 shrink-0 ${style.dot}`} />
                              <span className="truncate text-[#9ca3af]">
                                {c.title}
                              </span>
                            </div>
                            <span className="shrink-0 tabular-nums">
                              {c.claimed ? (
                                <span className="inline-flex items-center gap-1 text-[var(--accent)] font-bold">
                                  <Coin />
                                  {c.reward.gold}
                                </span>
                              ) : c.completed ? (
                                <span className="text-[9px] font-black uppercase tracking-[0.18em] text-[#8e95a2] border border-[#252830] px-1.5 py-0.5">
                                  Completed
                                </span>
                              ) : (
                                <span className="font-bold text-[#8e95a2]">
                                  {c.progress}/{c.target}
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
