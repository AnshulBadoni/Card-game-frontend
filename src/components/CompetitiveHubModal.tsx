import React, { useEffect, useState } from "react";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  History,
  Search,
  Shield,
  Swords,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import type { UserProfile } from "../types/game";

type HubTab = "ranked" | "leaderboard" | "history" | "tournaments";

interface CompetitiveHubModalProps {
  currentUserId?: string;
  initialTab?: HubTab;
  onClose: () => void;
  onUserUpdated?: (user: UserProfile) => void;
  onLaunchTournamentMatch?: (pvpMatchId: string) => void;
}

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";

export const CompetitiveHubModal: React.FC<CompetitiveHubModalProps> = ({
  currentUserId,
  initialTab = "ranked",
  onClose,
  onUserUpdated,
  onLaunchTournamentMatch,
}) => {
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [rankedMe, setRankedMe] = useState<Awaited<ReturnType<typeof api.ranked.me>> | null>(null);
  const [lbScope, setLbScope] = useState<"rating" | "wins" | "winrate" | "tournaments">("rating");
  const [lbSearch, setLbSearch] = useState("");
  const [lbPage, setLbPage] = useState(1);
  const [lbData, setLbData] = useState<Awaited<ReturnType<typeof api.ranked.leaderboard>> | null>(null);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof api.ranked.history>>["history"]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [selectedTournament, setSelectedTournament] = useState<any | null>(null);

  useEffect(() => {
    setError(null);
    setLoading(true);
    if (tab === "ranked") {
      api.ranked
        .me()
        .then(setRankedMe)
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load ranked data"))
        .finally(() => setLoading(false));
    } else if (tab === "leaderboard") {
      api.ranked
        .leaderboard({ scope: lbScope, page: lbPage, limit: 15, search: lbSearch.trim() || undefined })
        .then(setLbData)
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load leaderboard"))
        .finally(() => setLoading(false));
    } else if (tab === "history") {
      api.ranked
        .history(30)
        .then((r) => setHistory(r.history))
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load match history"))
        .finally(() => setLoading(false));
    } else if (tab === "tournaments") {
      api.tournaments
        .list()
        .then((r) => {
          setTournaments(r.tournaments);
          if (selectedTournament) {
            const refreshed = r.tournaments.find((t: any) => t.id === selectedTournament.id);
            if (refreshed) setSelectedTournament(refreshed);
          }
        })
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load tournaments"))
        .finally(() => setLoading(false));
    }
  }, [tab, lbScope, lbPage, lbSearch]);

  const handleRegister = async (tId: string) => {
    setError(null);
    try {
      const res = await api.tournaments.register(tId);
      setTournaments((prev) => prev.map((t) => (t.id === tId ? res.tournament : t)));
      if (selectedTournament?.id === tId) setSelectedTournament(res.tournament);
      if (res.user) onUserUpdated?.(res.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Registration failed");
    }
  };

  const handleUnregister = async (tId: string) => {
    setError(null);
    try {
      const res = await api.tournaments.unregister(tId);
      setTournaments((prev) => prev.map((t) => (t.id === tId ? res.tournament : t)));
      if (selectedTournament?.id === tId) setSelectedTournament(res.tournament);
      if (res.user) onUserUpdated?.(res.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unregister failed");
    }
  };

  const handleLaunchMatch = async (tId: string, round: number, matchIndex: number) => {
    setError(null);
    try {
      const res = await api.tournaments.launchMatch(tId, round, matchIndex);
      onLaunchTournamentMatch?.(res.pvpMatchId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not launch match");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className={`grid h-9 w-9 place-items-center bg-amber-500/15 border border-amber-500/40 text-amber-400 ${CTA_CUT}`}>
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-black italic uppercase tracking-tight leading-none">
              Competitive Arena
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
              Ranked Ladder · Leaderboards · History · Tournaments
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`grid h-9 w-9 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer ${CTA_CUT}`}
          aria-label="Close Competitive Hub"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-4">
        {[
          { id: "ranked" as const, label: "Ranked", icon: Shield },
          { id: "leaderboard" as const, label: "Ranks", icon: Users },
          { id: "history" as const, label: "History", icon: History },
          { id: "tournaments" as const, label: "Tourneys", icon: Award },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2.5 text-[11px] font-black uppercase tracking-wider transition ${
                active
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-4 pb-24 mx-auto w-full max-w-5xl">
        {error && (
          <div className="border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300">
            {error}
          </div>
        )}

        {loading && <div className="py-8 text-center text-xs text-[var(--text-muted)]">Loading...</div>}

        {/* TAB 1: RANKED */}
        {!loading && tab === "ranked" && rankedMe && (
          <div className="space-y-4">
            <div
              className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] ${CUT}`}
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <span
                    className="inline-block px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-black"
                    style={{ backgroundColor: rankedMe.division.color }}
                  >
                    {rankedMe.division.name} Division
                  </span>
                  <div className="mt-1 font-display text-3xl font-black italic tabular-nums">
                    {rankedMe.rating} <span className="text-xs font-bold text-[var(--text-muted)]">RTG</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Global Rank #{rankedMe.rankPosition} · Peak {rankedMe.peakRating} RTG
                  </p>
                </div>
                <div className="text-right text-xs space-y-1">
                  <div>
                    <span className="text-[var(--text-muted)]">Record:</span>{" "}
                    <strong>{rankedMe.stats.wins}W / {rankedMe.stats.losses}L</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Best Streak:</span>{" "}
                    <strong>{rankedMe.bestWinStreak}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Tourney Wins:</span>{" "}
                    <strong>{rankedMe.tournamentWins}</strong>
                  </div>
                </div>
              </div>

              {rankedMe.nextDivision && (
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-[11px] font-bold">
                    <span>Next: {rankedMe.nextDivision.name}</span>
                    <span>{rankedMe.nextDivision.minRating} RTG</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden bg-[var(--bg-app)] border border-[var(--border-subtle)]">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${rankedMe.progressPct}%`,
                        backgroundColor: rankedMe.nextDivision.color,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-[11px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                Ranked Divisions & Season Rewards
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {rankedMe.divisions.map((d) => {
                  const isCurrent = d.id === rankedMe.division.id;
                  return (
                    <div
                      key={d.id}
                      className={`flex items-center justify-between border px-3 py-2.5 ${
                        isCurrent
                          ? "border-[var(--accent)] bg-[var(--accent)]/10"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 shrink-0"
                          style={{ backgroundColor: d.color }}
                        />
                        <div>
                          <div className="text-xs font-black uppercase">{d.name}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {d.minRating}+ RTG
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-[11px] font-bold text-[var(--text-secondary)]">
                        {d.seasonRewardCoins}G · {d.seasonRewardShards} Shards
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LEADERBOARD */}
        {tab === "leaderboard" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1">
                {[
                  { id: "rating" as const, label: "Rating" },
                  { id: "wins" as const, label: "Wins" },
                  { id: "winrate" as const, label: "Win %" },
                  { id: "tournaments" as const, label: "Tourneys" },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setLbScope(s.id);
                      setLbPage(1);
                    }}
                    className={`px-2.5 py-1.5 text-[10px] font-black uppercase border ${
                      lbScope === s.id
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="relative flex-1 min-w-[140px]">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={lbSearch}
                  onChange={(e) => {
                    setLbSearch(e.target.value);
                    setLbPage(1);
                  }}
                  placeholder="Search player..."
                  className="h-8 w-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 text-xs outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            {!loading && lbData && (
              <>
                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {lbData.entries.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                      No players match this filter.
                    </div>
                  ) : (
                    lbData.entries.map((row) => (
                      <div
                        key={row.userId}
                        className={`flex items-center justify-between px-3 py-2.5 ${
                          row.userId === currentUserId ? "bg-[var(--accent)]/10" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 text-center font-display text-sm font-black italic text-[var(--text-muted)]">
                            #{row.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-black">{row.username}</span>
                              <span
                                className="px-1.5 py-0.5 text-[9px] font-black uppercase text-black"
                                style={{ backgroundColor: row.divisionColor }}
                              >
                                {row.division}
                              </span>
                            </div>
                            <div className="text-[10px] text-[var(--text-muted)]">
                              Lv.{row.level} · {row.wins}W-{row.losses}L ({row.winRate}%)
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-black tabular-nums">{row.rating} RTG</div>
                          {row.tournamentWins > 0 && (
                            <div className="text-[10px] text-amber-400 font-bold">
                              {row.tournamentWins} 🏆
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">
                    Page {lbData.page} of {lbData.totalPages} ({lbData.total} players)
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={lbPage <= 1}
                      onClick={() => setLbPage((p) => Math.max(1, p - 1))}
                      className="grid h-8 w-8 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={lbPage >= lbData.totalPages}
                      onClick={() => setLbPage((p) => p + 1)}
                      className="grid h-8 w-8 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: MATCH HISTORY */}
        {!loading && tab === "history" && (
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {history.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                No completed matches yet. Play a Bot or PvP duel to record history!
              </div>
            ) : (
              history.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 text-[9px] font-black uppercase ${
                          h.result === "win"
                            ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                            : h.result === "loss"
                            ? "bg-rose-500/20 text-rose-700 dark:text-rose-300"
                            : "bg-zinc-500/20 text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {h.result}
                      </span>
                      <span className="truncate text-xs font-black">vs {h.opponentName}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                      {h.kind.toUpperCase()} · {h.mode.replace(/_/g, " ")} · {h.roundsCount} rounds ·{" "}
                      {new Date(h.date).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black tabular-nums">
                      {h.playerScore} - {h.opponentScore}
                    </div>
                    <div className="text-[10px] font-bold text-[var(--text-secondary)]">
                      {h.ratingDelta !== 0 && (
                        <span className={h.ratingDelta > 0 ? "text-emerald-400 mr-1.5" : "text-rose-400 mr-1.5"}>
                          {h.ratingDelta > 0 ? `+${h.ratingDelta}` : h.ratingDelta} RTG
                        </span>
                      )}
                      {h.rewardCoins > 0 ? `+${h.rewardCoins}G` : ""}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: TOURNAMENTS */}
        {!loading && tab === "tournaments" && (
          <div className="space-y-3">
            {selectedTournament ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setSelectedTournament(null)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)]"
                >
                  <ChevronLeft className="h-4 w-4" /> All Tournaments
                </button>
                <div
              className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] ${CUT}`}
            >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                        {selectedTournament.status} · {selectedTournament.format.toUpperCase()} ·{" "}
                        {selectedTournament.mode.replace(/_/g, " ")}
                      </span>
                      <h3 className="text-base font-black">{selectedTournament.title}</h3>
                      {selectedTournament.description && (
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {selectedTournament.description}
                        </p>
                      )}
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-black text-amber-700 dark:text-amber-300">
                        {selectedTournament.prizePoolCoins}G + {selectedTournament.prizePoolShards} Shards
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Entry: {selectedTournament.entryFeeCoins}G · Lv.{selectedTournament.minLevel}+
                      </div>
                    </div>
                  </div>

                  {selectedTournament.status === "registration" && (
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-[var(--text-secondary)]">
                        {selectedTournament.participants.length}/{selectedTournament.maxParticipants} Players
                      </span>
                      {selectedTournament.participants.some((p: any) => p.userId === currentUserId) ? (
                        <button
                          type="button"
                          onClick={() => handleUnregister(selectedTournament.id)}
                          className="border border-rose-500/40 px-3 py-1.5 text-xs font-black uppercase text-rose-300"
                        >
                          Leave & Refund
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRegister(selectedTournament.id)}
                          className="bg-[var(--accent)] px-4 py-1.5 text-xs font-black uppercase text-[var(--accent-fg)]"
                        >
                          Register ({selectedTournament.entryFeeCoins}G)
                        </button>
                      )}
                    </div>
                  )}

                  {selectedTournament.winnerName && (
                    <div className="mt-3 border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-black text-amber-300">
                      🏆 Champion: {selectedTournament.winnerName}
                    </div>
                  )}
                </div>

                {/* Bracket */}
                {selectedTournament.bracket?.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                      Elimination Bracket
                    </h4>
                    <div className="space-y-2">
                      {selectedTournament.bracket.map((m: any) => {
                        const isParticipant =
                          currentUserId &&
                          (m.player1Id === currentUserId || m.player2Id === currentUserId);
                        return (
                          <div
                            key={`${m.round}-${m.matchIndex}`}
                            className="flex items-center justify-between border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] mr-2">
                                R{m.round} #{m.matchIndex + 1}
                              </span>
                              <span className="font-bold">{m.player1Name || "TBD"}</span>
                              <span className="mx-1.5 text-[var(--text-muted)]">vs</span>
                              <span className="font-bold">{m.player2Name || "TBD"}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {isParticipant &&
                                selectedTournament.status === "active" &&
                                m.status !== "completed" &&
                                m.status !== "bye" &&
                                m.player1Id &&
                                m.player2Id && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleLaunchMatch(selectedTournament.id, m.round, m.matchIndex)
                                    }
                                    className="inline-flex items-center gap-1 bg-emerald-600 px-2.5 py-1 text-[10px] font-black uppercase text-white"
                                  >
                                    <Swords className="h-3 w-3" /> Play
                                  </button>
                                )}
                              <span className="text-[10px] font-black uppercase text-[var(--text-muted)]">
                                {m.status}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : tournaments.length === 0 ? (
              <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                No active tournaments right now. Admins can schedule new brackets from Admin Studio.
              </div>
            ) : (
              tournaments.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTournament(t)}
                  className={`w-full text-left border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--accent)] transition ${CUT}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      {t.status} · {t.format.toUpperCase()}
                    </span>
                    <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                      {t.participants.length}/{t.maxParticipants} Players
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-black">{t.title}</div>
                  <div className="mt-1 text-xs text-[var(--text-muted)]">
                    Prize: {t.prizePoolCoins}G + {t.prizePoolShards} Shards · Entry: {t.entryFeeCoins}G
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
