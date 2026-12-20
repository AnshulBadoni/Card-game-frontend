import React, { useEffect, useState } from "react";
import { BarChart3, Calculator, Gift, Layers, Plus, RefreshCw, Trophy } from "lucide-react";
import { api } from "../../api/client";

export const EcosystemAdminStudio: React.FC<{ onToast: (msg: string) => void }> = ({ onToast }) => {
  const [subTab, setSubTab] = useState<"analytics" | "simulator" | "events" | "gifts">("analytics");
  const [giftTargetType, setGiftTargetType] = useState<"all" | "user">("all");
  const [giftTargetQuery, setGiftTargetQuery] = useState("");
  const [giftTitle, setGiftTitle] = useState("Admin Gift");
  const [giftMessage, setGiftMessage] = useState("Enjoy this bonus reward!");
  const [giftGifUrl, setGiftGifUrl] = useState("");
  const [giftGold, setGiftGold] = useState(500);
  const [giftShards, setGiftShards] = useState(0);
  const [giftExp, setGiftExp] = useState(0);
  const [sendingGift, setSendingGift] = useState(false);
  const [days, setDays] = useState(30);
  const [overview, setOverview] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  // Economy Simulator state
  const [simInput, setSimInput] = useState({
    dailyRewardGold: 200,
    contractRewardGold: 300,
    packPrice: 500,
    epicRatePct: 12,
    pityThreshold: 10,
    upgradeBaseCost: 100,
    avgMatchesPerDay: 5,
    avgWinGold: 90,
  });
  const [simResult, setSimResult] = useState<any | null>(null);

  // Events (Tournaments + Draft Events)
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [draftEvents, setDraftEvents] = useState<any[]>([]);
  const [newTourneyTitle, setNewTourneyTitle] = useState("");
  const [newDraftTitle, setNewDraftTitle] = useState("");

  const loadAnalytics = async (range = days) => {
    setLoading(true);
    try {
      const data = await api.analytics.overview(range);
      setOverview(data);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async () => {
    setLoading(true);
    try {
      const [tRes, dRes] = await Promise.all([api.tournaments.list(), api.draftEvents.list()]);
      setTournaments(tRes.tournaments);
      setDraftEvents(dRes.events);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === "analytics") loadAnalytics(days);
    if (subTab === "events") loadEvents();
  }, [subTab, days]);

  const runSimulation = async () => {
    try {
      const res = await api.analytics.simulateEconomy(simInput);
      setSimResult(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Simulation failed");
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTourneyTitle.trim()) return;
    try {
      const res = await api.tournaments.create({
        title: newTourneyTitle.trim(),
        format: "bo1",
        mode: "quick_duel",
        maxParticipants: 8,
        entryFeeCoins: 100,
        prizePoolCoins: 1000,
        prizePoolShards: 30,
      });
      setTournaments((prev) => [res.tournament, ...prev]);
      setNewTourneyTitle("");
      onToast("Tournament created");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to create tournament");
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDraftTitle.trim()) return;
    try {
      const res = await api.draftEvents.create({
        title: newDraftTitle.trim(),
        deckSize: 5,
        maxWins: 5,
        entryFeeCoins: 150,
        rewardCoinsPerWin: 120,
        grandPrizeShards: 25,
      });
      setDraftEvents((prev) => [res.event, ...prev]);
      setNewDraftTitle("");
      onToast("Draft Event created");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to create draft event");
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#252830] pb-3">
        {[
          { id: "analytics" as const, label: "Retention & Gameplay Analytics", icon: BarChart3 },
          { id: "simulator" as const, label: "Economy Simulator", icon: Calculator },
          { id: "events" as const, label: "Tournaments & Draft Events", icon: Trophy },
          { id: "gifts" as const, label: "Send Gifts (Money / Shards / GIF)", icon: Gift },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-black uppercase tracking-wider ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[#252830] bg-[#15171c] text-zinc-300"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ANALYTICS */}
      {subTab === "analytics" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`border px-2.5 py-1 text-xs font-bold ${
                    days === d
                      ? "border-[var(--accent)] bg-[var(--accent)]/20 text-[var(--accent)]"
                      : "border-[#252830] bg-[#15171c] text-zinc-400"
                  }`}
                >
                  Last {d}d
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => loadAnalytics(days)}
              className="inline-flex items-center gap-1 border border-[#252830] bg-[#15171c] px-3 py-1 text-xs font-bold text-zinc-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>

          {overview && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border border-[#252830] bg-[#15171c] p-3">
                <div className="text-[10px] font-black uppercase text-zinc-400">Activity (DAU/WAU/MAU)</div>
                <div className="mt-1 text-lg font-black">
                  {overview.activity.dau} / {overview.activity.wau} / {overview.activity.mau}
                </div>
                <div className="text-[11px] text-zinc-400">
                  Total {overview.activity.totalUsers} · New {overview.activity.newRegistrations}
                </div>
              </div>

              <div className="border border-[#252830] bg-[#15171c] p-3">
                <div className="text-[10px] font-black uppercase text-zinc-400">Retention & FTUE</div>
                <div className="mt-1 text-lg font-black">
                  {overview.retention.onboardingCompletionRate}% Onboarded
                </div>
                <div className="text-[11px] text-zinc-400">
                  D1 {overview.retention.d1ActiveRate}% · D7 {overview.retention.d7ActiveRate}%
                </div>
              </div>

              <div className="border border-[#252830] bg-[#15171c] p-3">
                <div className="text-[10px] font-black uppercase text-zinc-400">Gameplay (Bot vs PvP)</div>
                <div className="mt-1 text-lg font-black">
                  {overview.gameplay.botBattlesCount} Bot · {overview.gameplay.pvpMatchesCount} PvP
                </div>
                <div className="text-[11px] text-zinc-400">
                  {overview.gameplay.battlesPerActiveUser} matches / active player
                </div>
              </div>

              <div className="border border-[#252830] bg-[#15171c] p-3">
                <div className="text-[10px] font-black uppercase text-zinc-400">Economy Net Flow</div>
                <div className="mt-1 text-lg font-black">
                  {overview.economy.netGoldFlow >= 0 ? "+" : ""}
                  {overview.economy.netGoldFlow.toLocaleString()} G
                </div>
                <div className="text-[11px] text-zinc-400">
                  Avg Level {overview.progression.avgLevel} · Avg Pity {overview.economy.avgEpicPity}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ECONOMY SIMULATOR */}
      {subTab === "simulator" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="border border-[#252830] bg-[#15171c] p-4 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-zinc-200">
              Simulation Parameters (Sandbox — does not mutate live config)
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {Object.entries(simInput).map(([key, val]) => (
                <label key={key} className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase text-zinc-400">{key}</span>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) =>
                      setSimInput((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                    className="h-8 w-full border border-[#252830] bg-[#0f1115] px-2 text-xs text-white"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={runSimulation}
              className="bg-[var(--accent)] px-4 py-2 text-xs font-black uppercase text-[var(--accent-fg)]"
            >
              Run Economy Simulation
            </button>
          </div>

          <div className="border border-[#252830] bg-[#15171c] p-4 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
              Simulated Projection
            </h3>
            {!simResult ? (
              <p className="text-xs text-zinc-400">Adjust parameters and click Run Economy Simulation.</p>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between border-b border-[#252830] pb-1.5">
                  <span className="text-zinc-400">Projected Daily Gold Inflow</span>
                  <strong>{simResult.projection.projectedDailyGoldIn} G / day</strong>
                </div>
                <div className="flex justify-between border-b border-[#252830] pb-1.5">
                  <span className="text-zinc-400">Packs Affordable / Day</span>
                  <strong>{simResult.projection.packsAffordablePerDay}</strong>
                </div>
                <div className="flex justify-between border-b border-[#252830] pb-1.5">
                  <span className="text-zinc-400">Projected Days to Epic</span>
                  <strong>{simResult.projection.projectedDaysToEpic} days</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Inflation Risk</span>
                  <strong className="text-amber-300">{simResult.projection.inflationRisk}</strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOURNAMENTS & DRAFT EVENTS */}
      {subTab === "events" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="border border-[#252830] bg-[#15171c] p-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-xs font-black uppercase">
              <Trophy className="h-4 w-4 text-amber-400" /> Tournaments ({tournaments.length})
            </h3>
            <form onSubmit={handleCreateTournament} className="flex gap-2">
              <input
                type="text"
                value={newTourneyTitle}
                onChange={(e) => setNewTourneyTitle(e.target.value)}
                placeholder="New Tournament Title..."
                className="h-8 flex-1 border border-[#252830] bg-[#0f1115] px-2.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 bg-[var(--accent)] px-3 text-xs font-black uppercase text-[var(--accent-fg)]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {tournaments.map((t) => (
                <div key={t.id} className="flex items-center justify-between border border-[#252830] bg-[#0f1115] px-3 py-2 text-xs">
                  <div>
                    <div className="font-bold">{t.title}</div>
                    <div className="text-[10px] text-zinc-400">
                      {t.status} · {t.participants.length}/{t.maxParticipants}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {t.status === "registration" && t.participants.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => api.tournaments.start(t.id).then(loadEvents)}
                        className="bg-emerald-600 px-2 py-1 text-[10px] font-black uppercase text-white"
                      >
                        Start
                      </button>
                    )}
                    {t.status !== "completed" && t.status !== "cancelled" && (
                      <button
                        type="button"
                        onClick={() => api.tournaments.cancel(t.id).then(loadEvents)}
                        className="border border-rose-500/40 px-2 py-1 text-[10px] font-black uppercase text-rose-300"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#252830] bg-[#15171c] p-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-xs font-black uppercase">
              <Layers className="h-4 w-4 text-[var(--accent)]" /> Limited Draft Events ({draftEvents.length})
            </h3>
            <form onSubmit={handleCreateDraft} className="flex gap-2">
              <input
                type="text"
                value={newDraftTitle}
                onChange={(e) => setNewDraftTitle(e.target.value)}
                placeholder="New Draft Event Title..."
                className="h-8 flex-1 border border-[#252830] bg-[#0f1115] px-2.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 bg-[var(--accent)] px-3 text-xs font-black uppercase text-[var(--accent-fg)]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {draftEvents.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between border border-[#252830] bg-[#0f1115] px-3 py-2 text-xs">
                  <div>
                    <div className="font-bold">{ev.title}</div>
                    <div className="text-[10px] text-zinc-400">
                      {ev.status} · {ev.participantCount} entries
                    </div>
                  </div>
                  {ev.status === "active" && (
                    <button
                      type="button"
                      onClick={() => api.draftEvents.end(ev.id).then(loadEvents)}
                      className="border border-amber-500/40 px-2 py-1 text-[10px] font-black uppercase text-amber-300"
                    >
                      End Event
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PLAYER GIFTS */}
      {subTab === "gifts" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSendingGift(true);
            try {
              const res = await api.inbox.adminGift({
                targetType: giftTargetType,
                targetQuery: giftTargetType === "user" ? giftTargetQuery.trim() : undefined,
                title: giftTitle.trim(),
                message: giftMessage.trim(),
                gifUrl: giftGifUrl.trim() || undefined,
                gold: giftGold,
                shards: giftShards,
                exp: giftExp,
              });
              onToast(`Gift sent to ${res.sent} player(s)!`);
            } catch (err) {
              onToast(err instanceof Error ? err.message : "Failed to send gift");
            } finally {
              setSendingGift(false);
            }
          }}
          className="border border-[#252830] bg-[#15171c] p-4 space-y-3 max-w-xl"
        >
          <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
            <Gift className="h-4 w-4" /> Send Gift to All Players or Specific User
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setGiftTargetType("all")}
              className={`h-9 border text-xs font-black uppercase ${
                giftTargetType === "all"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[#252830] bg-[#0f1115] text-zinc-300"
              }`}
            >
              All Users
            </button>
            <button
              type="button"
              onClick={() => setGiftTargetType("user")}
              className={`h-9 border text-xs font-black uppercase ${
                giftTargetType === "user"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[#252830] bg-[#0f1115] text-zinc-300"
              }`}
            >
              Specific User
            </button>
          </div>
          {giftTargetType === "user" && (
            <input
              type="text"
              required
              value={giftTargetQuery}
              onChange={(e) => setGiftTargetQuery(e.target.value)}
              placeholder="Username, email, or user ID..."
              className="h-9 w-full border border-[#252830] bg-[#0f1115] px-3 text-xs text-white"
            />
          )}
          <input
            type="text"
            required
            value={giftTitle}
            onChange={(e) => setGiftTitle(e.target.value)}
            placeholder="Gift title..."
            className="h-9 w-full border border-[#252830] bg-[#0f1115] px-3 text-xs text-white"
          />
          <input
            type="text"
            value={giftMessage}
            onChange={(e) => setGiftMessage(e.target.value)}
            placeholder="Gift message..."
            className="h-9 w-full border border-[#252830] bg-[#0f1115] px-3 text-xs text-white"
          />
          <input
            type="url"
            value={giftGifUrl}
            onChange={(e) => setGiftGifUrl(e.target.value)}
            placeholder="Optional GIF URL (https://...)"
            className="h-9 w-full border border-[#252830] bg-[#0f1115] px-3 text-xs text-white"
          />
          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span className="block text-[10px] font-bold uppercase text-zinc-400">Gold (Money)</span>
              <input
                type="number"
                min={0}
                value={giftGold}
                onChange={(e) => setGiftGold(Number(e.target.value))}
                className="h-8 w-full border border-[#252830] bg-[#0f1115] px-2 text-xs text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-bold uppercase text-zinc-400">Shards</span>
              <input
                type="number"
                min={0}
                value={giftShards}
                onChange={(e) => setGiftShards(Number(e.target.value))}
                className="h-8 w-full border border-[#252830] bg-[#0f1115] px-2 text-xs text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-bold uppercase text-zinc-400">EXP</span>
              <input
                type="number"
                min={0}
                value={giftExp}
                onChange={(e) => setGiftExp(Number(e.target.value))}
                className="h-8 w-full border border-[#252830] bg-[#0f1115] px-2 text-xs text-white"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={sendingGift}
            className="bg-[var(--accent)] px-4 py-2 text-xs font-black uppercase text-[var(--accent-fg)] disabled:opacity-40"
          >
            {sendingGift ? "Sending..." : giftTargetType === "all" ? "Send Gift to All Users" : "Send Gift to User"}
          </button>
        </form>
      )}
    </div>
  );
};
