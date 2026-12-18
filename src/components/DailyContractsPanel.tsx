import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckSquare,
  Clock,
  Gift,
  History,
  RefreshCw,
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
      className="flex-1 rounded-xl border border-white/10 bg-[#13151c]/95 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckSquare className="w-4 h-4 text-zinc-300 shrink-0" />
          <h2 className="text-base font-black italic uppercase tracking-wide text-white truncate">
            Daily Contracts
          </h2>
          <span className="text-xs font-semibold text-zinc-400 tabular-nums shrink-0">
            {completedCount} / {totalCount}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 bg-black/40 border border-white/10 rounded px-2 py-1 text-[10px] font-bold text-zinc-300 tabular-nums">
            <Clock className="w-3 h-3 text-amber-400" />
            {countdown}
          </span>
          <button
            type="button"
            onClick={() => void openHistory()}
            aria-label="View contract history"
            title="Contract History"
            className="w-7 h-7 rounded bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col gap-3 my-auto">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-9 rounded-lg bg-white/[0.04] animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="my-auto flex items-center justify-between gap-2 text-xs text-rose-400">
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={() => void loadContracts()}
            className="inline-flex items-center gap-1 text-white bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {/* Contracts List */}
      {!loading && assignment && (
        <div className="flex flex-col gap-3.5 my-auto">
          {assignment.contracts.map((contract) => {
            const pct = Math.min(
              100,
              Math.round((contract.progress / contract.target) * 100)
            );
            const isClaiming = claimingId === contract.id;

            return (
              <div key={contract.id} className="flex items-center gap-3 min-w-0">
                {/* Checkbox */}
                <div
                  className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                    contract.claimed
                      ? "bg-white border-white text-black"
                      : contract.completed
                      ? "border-amber-400 bg-amber-400/15 text-amber-400"
                      : "border-white/20 bg-white/[0.03]"
                  }`}
                >
                  {(contract.claimed || contract.completed) && (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  )}
                </div>

                {/* Title + Description + Progress Bar */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs sm:text-[13px] font-bold text-white truncate">
                        {contract.title}
                      </span>
                      <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400 shrink-0">
                        {contract.difficulty}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-amber-400/90 tabular-nums shrink-0">
                      +{contract.reward.gold}G{contract.reward.exp ? ` · +${contract.reward.exp} EXP` : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                    {contract.description && contract.description.trim() !== contract.title.trim()
                      ? contract.description
                      : `Complete ${contract.target}× ${contract.title.toLowerCase()} to claim this reward.`}
                  </p>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        contract.claimed ? "bg-zinc-500" : "bg-white"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Right: Counter or Claim */}
                <div className="shrink-0 text-right min-w-[48px]">
                  {contract.completed && !contract.claimed ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleClaimContract(contract.id)}
                      className="bg-amber-400 hover:bg-amber-300 text-black px-2.5 py-1 rounded text-[11px] font-black uppercase tracking-wider transition cursor-pointer disabled:opacity-50"
                    >
                      {isClaiming ? "..." : "Claim"}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-zinc-400 tabular-nums">
                      {contract.progress} / {contract.target}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Completion Bonus Footer */}
          <div className="pt-2.5 mt-1 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                All {totalCount} Bonus:{" "}
              </span>
              <span className="font-bold text-amber-300 tabular-nums">
                +{assignment.dailyBonus.reward.gold}G · +
                {assignment.dailyBonus.reward.exp} EXP
              </span>
            </div>

            {assignment.dailyBonus.claimed ? (
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider shrink-0">
                Claimed
              </span>
            ) : assignment.dailyBonus.unlocked ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleClaimBonus()}
                className="inline-flex items-center gap-1 bg-amber-400 hover:bg-amber-300 text-black px-3 py-1 rounded text-[11px] font-black uppercase tracking-wider transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Gift className="w-3 h-3" />
                <span>{claimingBonus ? "..." : "Claim"}</span>
              </button>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 shrink-0">
                Locked
              </span>
            )}
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistory && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowHistory(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Daily contracts history"
            className="w-full max-w-lg max-h-[80vh] rounded-xl border border-white/10 bg-[#13151c] text-white shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 shrink-0">
              <div>
                <div className="text-[10px] font-bold tracking-[0.2em] text-zinc-400 uppercase">
                  Last 14 Days
                </div>
                <h3 className="text-lg font-black italic uppercase tracking-wide leading-tight">
                  Contract History
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
                aria-label="Close history"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="min-h-0 overflow-y-auto p-4 sm:p-5 flex flex-col gap-2.5">
              {historyLoading ? (
                <div className="py-12 text-center text-xs font-bold uppercase tracking-widest text-zinc-400 animate-pulse">
                  Loading history...
                </div>
              ) : history.length === 0 ? (
                <div className="py-12 text-center rounded-lg border border-white/10 bg-black/20">
                  <History className="w-6 h-6 mx-auto text-zinc-600 mb-2" />
                  <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                    No contract history yet
                  </p>
                </div>
              ) : (
                history.map((day) => (
                  <div
                    key={day.date}
                    className="rounded-lg border border-white/10 bg-black/25 p-3.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                      <span className="text-xs font-bold text-white tabular-nums">
                        {day.date}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider tabular-nums ${
                          day.dailyBonus.claimed
                            ? "text-amber-400"
                            : "text-zinc-400"
                        }`}
                      >
                        {day.dailyBonus.claimed
                          ? `Bonus +${day.dailyBonus.reward.gold}G`
                          : `${day.contracts.filter((c) => c.completed).length}/${day.contracts.length} Done`}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {day.contracts.map((c) => ( 
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="truncate text-zinc-300">
                            {c.title}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {c.claimed ? (
                              <span className="text-amber-400 font-bold">
                                +{c.reward.gold}G
                              </span>
                            ) : c.completed ? (
                              <span className="text-[10px] font-bold uppercase text-emerald-400">
                                Completed
                              </span>
                            ) : (
                              <span className="text-zinc-500 font-semibold">
                                {c.progress}/{c.target}
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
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
