import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Crown,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";
import { api, SeasonData, SeasonEncounter } from "../api/client";
import { BotOpponent, UserProfile } from "../types/game";

interface Props {
  bots: BotOpponent[];
  onStartEncounter: (season: SeasonData, encounter: SeasonEncounter) => void;
  onUserUpdated: (user: UserProfile, message?: string) => void;
  onToast: (message: string) => void;
}

/* ───────────── Shared style tokens (matches Dashboard, Profile & Market) ───────────── */

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";

const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

const formatNum = (value: number) => value.toLocaleString();

const METRIC_LABELS: Record<
  SeasonData["milestones"][number]["metric"],
  string
> = {
  points: "Season Points",
  gold_earned: "Season Gold",
  wins: "Season Victories",
  encounters_defeated: "Encounters Cleared",
};

const metricLabel = (metric: SeasonData["milestones"][number]["metric"]) =>
  METRIC_LABELS[metric] ?? "Season Progress";

function resolveEncounterImage(
  encounter: SeasonEncounter,
  bot?: BotOpponent
): string {
  return (
    bot?.avatarUrl ||
    bot?.bannerUrl ||
    encounter.storyScenes?.firstEncounter?.portraitUrl ||
    encounter.storyScenes?.firstVictory?.portraitUrl ||
    encounter.storyScenes?.firstLoss?.portraitUrl ||
    ""
  );
}

/* ───────────── Small Pieces ───────────── */

const Coin: React.FC = () => (
  <span className="w-3.5 h-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[8px] font-extrabold flex items-center justify-center ring-1 ring-black/30 shrink-0">
    G
  </span>
);

function EncounterArtwork({
  src,
  alt,
  locked,
  fallback,
}: {
  src: string;
  alt: string;
  locked: boolean;
  fallback: React.ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03] select-none ${
        locked ? "opacity-65 saturate-75" : "opacity-90"
      }`}
    />
  );
}

function MilestoneRing({
  percent,
  claimed,
  ready,
  size = 68,
}: {
  percent: number;
  claimed: boolean;
  ready: boolean;
  size?: number;
}) {
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * (260 / 360);
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = arcLength * (clamped / 100);
  const tone = claimed ? "#34d399" : "var(--accent)";

  return (
    <div
      style={{ width: size, height: size }}
      className="relative shrink-0 flex items-center justify-center"
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="rotate-[140deg]"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={stroke}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="butt"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeDasharray={`${filled} ${circumference}`}
          strokeLinecap="butt"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {claimed ? (
          <Check size={18} className="text-emerald-400 stroke-[3]" />
        ) : (
          <span
            className={`font-display text-sm font-black italic tabular-nums ${
              ready ? "text-[var(--accent)]" : "text-white"
            }`}
          >
            {clamped}%
          </span>
        )}
      </div>
    </div>
  );
}

function RewardChip({
  reward,
}: {
  reward: SeasonData["milestones"][number]["rewards"][number];
}) {
  if (reward.type === "gold") {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#252830] bg-[#101216] px-2.5 py-1 text-[11px] font-black text-white tabular-nums">
        <Coin />
        {formatNum(reward.quantity)}
      </span>
    );
  }
  if (reward.type === "exp") {
    return (
      <span className="inline-flex items-center gap-1 border border-[#252830] bg-[#101216] px-2.5 py-1 text-[11px] font-black text-zinc-200 tabular-nums">
        <Zap size={11} className="text-[var(--accent)] shrink-0" />
        {formatNum(reward.quantity)} EXP
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2.5 py-1 text-[11px] font-black uppercase text-[var(--accent)] tabular-nums">
      <Sparkles size={11} className="shrink-0" />
      {reward.quantity > 1 ? `${formatNum(reward.quantity)} ` : ""}
      {reward.type}
    </span>
  );
}

/* ───────────── Screen ───────────── */

export const SeasonScreen: React.FC<Props> = ({
  bots,
  onStartEncounter,
  onUserUpdated,
  onToast,
}) => {
  const [seasons, setSeasons] = useState<SeasonData[]>([]);
  const [selected, setSelected] = useState<SeasonData | null>(null);
  const [activeGroup, setActiveGroup] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const response = await api.seasons.list();
      setSeasons(response.seasons);
      setSelected(
        (old) =>
          response.seasons.find((season) => season.id === old?.id) ??
          response.seasons.find((season) => season.status === "active") ??
          response.seasons[0] ??
          null
      );
    } catch (error) {
      onToast(
        error instanceof Error ? error.message : "Unable to load seasons"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const season = selected ?? seasons[0] ?? null;

  useEffect(() => {
    setActiveGroup("all");
  }, [season?.id]);

  const botFor = (id: string) => bots.find((bot) => bot.id === id);

  const orderedEncounters = useMemo(() => {
    if (!season) return [];
    const nonBoss = season.encounters.filter((e) => e.type !== "final_boss");
    const bosses = season.encounters.filter((e) => e.type === "final_boss");
    return [...nonBoss, ...bosses];
  }, [season]);

  const groups = useMemo(
    () =>
      Array.from(new Set(orderedEncounters.map((e) => e.group))).filter(
        Boolean
      ),
    [orderedEncounters]
  );

  const visibleEncounters = useMemo(() => {
    if (activeGroup === "all") return orderedEncounters;
    return orderedEncounters.filter((e) => e.group === activeGroup);
  }, [orderedEncounters, activeGroup]);

  const defeatedCount =
    season?.encounters.filter((encounter) => encounter.defeated).length ?? 0;
  const encounterCount = season?.encounters.length ?? 0;
  const campaignPercent = encounterCount
    ? Math.round((defeatedCount / encounterCount) * 100)
    : 0;

  const readyMilestoneCount = useMemo(() => {
    if (!season) return 0;
    return season.milestones.filter((milestone) => {
      const claimed =
        season.progress?.claimedRewardIds?.includes(milestone.id) ?? false;
      const ready =
        milestone.completed ?? milestone.rawCurrent >= milestone.pointsRequired;
      return ready && !claimed;
    }).length;
  }, [season]);

  const completedMilestoneCount = useMemo(
    () => season?.milestones.filter((m) => m.completed).length ?? 0,
    [season]
  );

  const claim = async (rewardId: string) => {
    if (!season) return;
    setClaiming(rewardId);
    try {
      const response = await api.seasons.claim(season.id, rewardId);
      onUserUpdated(response.user, "Season milestone reward claimed.");
      await load();
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Reward claim failed");
    } finally {
      setClaiming("");
    }
  };

  if (loading) {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-28 sm:px-6 text-white">
        <div className="mx-auto max-w-[1380px] flex flex-col gap-5 animate-pulse">
          <div className={`h-56 bg-[#14161b] border border-[#252830] ${CUT}`} />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={`h-72 bg-[#14161b] border border-[#252830] ${CUT_SM}`} />
              <div className={`h-72 bg-[#14161b] border border-[#252830] ${CUT_SM}`} />
            </div>
            <div className={`lg:col-span-4 h-72 bg-[#14161b] border border-[#252830] ${CUT_SM}`} />
          </div>
        </div>
      </main>
    );
  }

  if (!season) {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-14 pb-28 text-white sm:px-6">
        <div
          className={`mx-auto max-w-xl border border-[#252830] bg-[#14161b] p-10 text-center ${CUT}`}
        >
          <CalendarDays className="mx-auto mb-3 text-[#8e95a2]" size={30} />
          <h1 className="font-display text-2xl font-black italic uppercase tracking-tight">
            No Active Campaign
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-[#9ca3af]">
            There are no published seasons right now. Check back when the next
            campaign begins.
          </p>
        </div>
      </main>
    );
  }

  const isActive = season.status === "active";
  const showGroupFilters = orderedEncounters.length > 3 && groups.length > 1;
  const singleMilestone = season.milestones.length === 1;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto bg-transparent text-white">
      <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 pt-4 pb-28 flex flex-col gap-5">
        {/* ══════════ TOP HERO BANNER (Clean Unobstructed PNG + Separate Bottom Telemetry Bar) ══════════ */}
        <section
          className={`anim-enter-top overflow-hidden border border-[#252830] bg-[#13151a] flex flex-col ${CUT}`}
        >
          {/* Artwork Stage — completely free of bottom blur or overlapping bars */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#13151a] via-[#161319] to-[#231018] min-h-[175px] sm:min-h-[195px] flex flex-col justify-between">
            {season.bannerUrl && (
              <>
                <img
                  src={season.bannerUrl}
                  alt={`${season.name} banner`}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-y-0 right-2 sm:right-6 h-full max-w-[68%] sm:max-w-[54%] object-contain object-right-bottom pt-2 select-none"
                />
                {/* Left-only fade for copy legibility; right side stays 100% clear */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-[62%] bg-gradient-to-r from-[#13151a] via-[#13151a]/85 to-transparent"
                />
              </>
            )}

            <div className="relative z-10 px-5 sm:px-7 py-5 sm:py-6 flex flex-col justify-between gap-5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.16em]">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-black ${
                      isActive
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "bg-[#252830] text-[#9ca3af]"
                    }`}
                  >
                    {isActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    )}
                    {season.status}
                  </span>
                  <span className="text-zinc-400 tabular-nums">
                    {dateLabel(season.startAt)} — {dateLabel(season.endAt)}
                  </span>
                </div>

                {seasons.length > 1 && (
                  <select
                    value={season.id}
                    onChange={(event) =>
                      setSelected(
                        seasons.find(
                          (item) => item.id === event.target.value
                        ) ?? null
                      )
                    }
                    aria-label="Select season"
                    className={`h-8 border border-white/15 bg-[#0e1014] px-2.5 text-[11px] font-bold uppercase tracking-wider text-white outline-none focus:border-[var(--accent)] cursor-pointer ${FOCUS}`}
                  >
                    {seasons.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                        className="bg-[#14161d] text-white"
                      >
                        {item.name} · {item.status}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="max-w-lg">
                <h1 className="font-display text-3xl sm:text-5xl font-black italic uppercase tracking-tight leading-[0.95] text-white">
                  {season.name}
                </h1>
                {season.description && (
                  <p className="mt-2 text-xs sm:text-sm text-zinc-300/90 line-clamp-2">
                    {season.description}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Separate Solid Telemetry Strip BELOW the image (zero overlap / zero blur) */}
          <div className="border-t border-[#252830] bg-[#101216] px-5 sm:px-7 py-2.5 flex flex-wrap items-center gap-x-8 gap-y-2">
            <div className="flex items-baseline gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                Clear
              </span>
              <span className="font-display text-base font-black tabular-nums text-[var(--accent)]">
                {campaignPercent}%
              </span>
              <span className="text-[11px] font-bold text-zinc-500 tabular-nums">
                ({defeatedCount}/{encounterCount})
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                Points
              </span>
              <span className="font-display text-base font-black tabular-nums text-white">
                {formatNum(season.progress?.points ?? 0)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                Gold
              </span>
              <span className="inline-flex items-center gap-1 font-display text-base font-black tabular-nums text-white">
                <Coin />
                {formatNum(season.progress?.goldEarned ?? 0)}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                Wins
              </span>
              <span className="font-display text-base font-black tabular-nums text-white">
                {formatNum(season.progress?.wins ?? 0)}
              </span>
            </div>
          </div>

          {/* 2px campaign progress line */}
          <div className="h-[2px] w-full bg-white/[0.06]">
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-500"
              style={{ width: `${campaignPercent}%` }}
            />
          </div>
        </section>

        {/* ══════════ BOTTOM SPLIT: Fight Cards (Left) + Upgraded Milestones (Right) ══════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT (8 cols): Campaign Encounters */}
          <section className="lg:col-span-8 flex flex-col gap-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white">
                  Campaign Path
                </h2>
                <span className="text-[11px] font-bold text-[#8e95a2] tabular-nums">
                  {defeatedCount}/{encounterCount} cleared
                </span>
              </div>

              {showGroupFilters && (
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setActiveGroup("all")}
                    className={`h-7 px-2.5 border text-[10px] font-black uppercase tracking-[0.14em] transition cursor-pointer shrink-0 ${FOCUS} ${
                      activeGroup === "all"
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                        : "border-[#252830] bg-[#14161b] text-[#8e95a2] hover:text-white"
                    }`}
                  >
                    All
                  </button>
                  {groups.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setActiveGroup(g)}
                      className={`h-7 px-2.5 border text-[10px] font-black uppercase tracking-[0.14em] transition cursor-pointer shrink-0 ${FOCUS} ${
                        activeGroup === g
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                          : "border-[#252830] bg-[#14161b] text-[#8e95a2] hover:text-white"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {(() => {
              const nextTarget =
                orderedEncounters.find((e) => e.unlocked && !e.defeated) ??
                orderedEncounters.find((e) => !e.defeated);
              if (!nextTarget) return null;
              const targetBot = bots.find((b) => b.id === nextTarget.botId);
              const firstReward = nextTarget.firstWinRewards?.[0];
              return (
                <div className="border border-[var(--accent)]/35 bg-[#14161b] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {targetBot?.avatarUrl && (
                      <img
                        src={targetBot.avatarUrl}
                        alt={nextTarget.name}
                        loading="lazy"
                        className="w-11 h-11 rounded object-cover border border-white/15 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--accent)]">
                        Next Ladder Target · {nextTarget.type.replace("_", " ")}
                      </div>
                      <div className="text-sm font-bold text-white truncate">
                        {nextTarget.name}
                      </div>
                      {firstReward && (
                        <div className="text-[11px] text-zinc-400">
                          Stage Reward: +{firstReward.quantity} {firstReward.type.toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>
                  {nextTarget.unlocked && isActive && (
                    <button
                      type="button"
                      onClick={() => onStartEncounter(season, nextTarget)}
                      className={`h-9 px-4 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider cursor-pointer hover:brightness-110 transition ${CTA_CUT} ${FOCUS}`}
                    >
                      Challenge Now →
                    </button>
                  )}
                </div>
              );
            })()}

            {visibleEncounters.length === 0 ? (
              <div className="flex-1 min-h-[260px] grid place-items-center border border-dashed border-[#252830] bg-[#14161b] text-xs text-[#8e95a2]">
                No encounters available.
              </div>
            ) : (
              <div
                className={`flex-1 grid gap-4 ${
                  visibleEncounters.length >= 3
                    ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
                    : "grid-cols-1 sm:grid-cols-2"
                }`}
              >
                {visibleEncounters.map((encounter, idx) => {
                  const unlocked = Boolean(encounter.unlocked);
                  const defeated = Boolean(encounter.defeated);
                  const isBoss = encounter.type === "final_boss";
                  const isElite = encounter.type === "elite";
                  const bot = botFor(encounter.botId);
                  const artUrl = resolveEncounterImage(encounter, bot);
                  const requiredWins = encounter.requiredWins ?? 1;
                  const currentWins = Math.min(encounter.wins ?? 0, requiredWins);
                  const progressPct =
                    encounter.progressPercentage ??
                    Math.min(100, Math.round((currentWins / requiredWins) * 100));
                  const typeLabel = encounter.type.replace("_", " ");
                  const stageNum = String(idx + 1).padStart(2, "0");

                  return (
                    <article
                      key={encounter.id}
                      className={`group relative overflow-hidden border flex flex-col justify-between min-h-[285px] transition-colors ${CUT_SM} ${
                        isBoss
                          ? defeated
                            ? "border-emerald-400/35 bg-[#121616]"
                            : "border-rose-500/40 bg-gradient-to-b from-[#241016] via-[#151115] to-[#0f1115]"
                          : defeated
                          ? "border-emerald-400/30 bg-gradient-to-b from-[#131d19] via-[#13161a] to-[#0f1115]"
                          : unlocked
                          ? "border-[#252830] bg-gradient-to-b from-[#1a1d24] via-[#14161b] to-[#0f1115] hover:border-[var(--accent)]/60"
                          : "border-[#252830]/70 bg-[#101216] opacity-80"
                      }`}
                    >
                      <EncounterArtwork
                        src={artUrl}
                        alt={bot?.name ?? encounter.name}
                        locked={!unlocked}
                        fallback={
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-20 select-none">
                            <span
                              aria-hidden="true"
                              className="absolute right-4 top-2 font-display text-7xl font-black italic text-white/[0.04] leading-none"
                            >
                              {stageNum}
                            </span>
                            <div
                              className={`grid h-16 w-16 place-items-center rounded-full border ${
                                isBoss
                                  ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                                  : isElite
                                  ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                                  : defeated
                                  ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-400"
                                  : "border-white/10 bg-white/[0.03] text-zinc-400"
                              }`}
                            >
                              {isBoss ? (
                                <Crown size={28} />
                              ) : isElite ? (
                                <Swords size={26} />
                              ) : (
                                <Shield size={26} />
                              )}
                            </div>
                          </div>
                        }
                      />

                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] bg-gradient-to-t from-[#0d0f13] via-[#0d0f13]/92 to-transparent"
                      />

                      {/* Top Badges */}
                      <div className="relative z-10 p-3.5 flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${
                            isBoss
                              ? "bg-rose-500 text-white"
                              : isElite
                              ? "bg-amber-400 text-black"
                              : "bg-black/75 border border-white/10 text-zinc-200"
                          }`}
                        >
                          {stageNum} · {typeLabel}
                        </span>

                        <span className="bg-black/75 border border-white/10 px-2 py-0.5 text-[10px] font-black text-[var(--accent)] tabular-nums">
                          +{encounter.points} PTS
                        </span>
                      </div>

                      {/* Bottom Info Overlay + Action */}
                      <div className="relative z-10 mt-auto p-4 flex flex-col gap-3">
                        <div>
                          <h3
                            className={`font-display text-xl sm:text-2xl font-black italic uppercase tracking-tight leading-none truncate ${
                              isBoss && !defeated ? "text-rose-400" : "text-white"
                            }`}
                          >
                            {encounter.name}
                          </h3>
                          <p className="mt-1 text-xs font-semibold text-zinc-300 truncate">
                            {bot?.name ?? "Season Opponent"}
                            {bot?.title ? ` · ${bot.title}` : ""}
                          </p>
                        </div>

                        {!unlocked &&
                        (encounter.unlockProgress?.length ?? 0) > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {encounter.unlockProgress!.map((item, cIdx) => (
                              <span
                                key={`${item.type}-${cIdx}`}
                                className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold tabular-nums border ${
                                  item.completed
                                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                                    : "border-white/10 bg-black/55 text-zinc-300"
                                }`}
                              >
                                {item.completed ? (
                                  <Check size={10} className="shrink-0" />
                                ) : (
                                  <Lock
                                    size={9}
                                    className="shrink-0 text-rose-400"
                                  />
                                )}
                                <span className="truncate max-w-[130px]">
                                  {item.label}
                                </span>
                                <span className="opacity-80">
                                  {item.current}/{item.target}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div>
                            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.14em] tabular-nums">
                              <span
                                className={
                                  defeated
                                    ? "inline-flex items-center gap-1 text-emerald-400"
                                    : "text-zinc-400"
                                }
                              >
                                {defeated && <Check size={11} />}
                                {defeated ? "Cleared" : "Progress"}
                              </span>
                              <span className="text-zinc-200">
                                {currentWins}/{requiredWins} Wins
                              </span>
                            </div>
                            <div className="h-1 w-full bg-white/[0.1]">
                              <div
                                className={`h-full transition-[width] duration-500 ${
                                  defeated
                                    ? "bg-emerald-400"
                                    : isBoss
                                    ? "bg-rose-500"
                                    : "bg-[var(--accent)]"
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={!unlocked || !isActive}
                          onClick={() => onStartEncounter(season, encounter)}
                          className={`inline-flex h-10 w-full items-center justify-center gap-1.5 text-xs font-black italic uppercase tracking-wider transition ${CTA_CUT} ${FOCUS} ${
                            !unlocked || !isActive
                              ? "cursor-not-allowed bg-white/[0.06] text-zinc-500"
                              : isBoss && !defeated
                              ? "cursor-pointer bg-rose-500 text-white hover:brightness-110 active:scale-[0.98]"
                              : defeated
                              ? "cursor-pointer border border-white/15 bg-black/40 text-white hover:border-[var(--accent)] hover:text-[var(--accent)]"
                              : "cursor-pointer bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 active:scale-[0.98]"
                          }`}
                        >
                          {defeated ? (
                            <>
                              <Swords size={13} />
                              <span>Replay</span>
                            </>
                          ) : unlocked ? (
                            <>
                              <Swords size={13} />
                              <span>
                                {isBoss ? "Confront Boss" : "Enter Encounter"}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 stroke-[3]" />
                            </>
                          ) : (
                            <>
                              <Lock size={12} />
                              <span>Locked</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT (4 cols): Upgraded Milestones with Flat Ring Gauge & Reward Chips */}
          <aside className="lg:col-span-4 flex flex-col gap-3 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white">
                Milestones
              </h2>
              <span className="text-[11px] font-bold tabular-nums text-[#8e95a2]">
                {readyMilestoneCount > 0 ? (
                  <span className="text-[var(--accent)]">
                    {readyMilestoneCount} ready to claim
                  </span>
                ) : (
                  `${completedMilestoneCount}/${season.milestones.length} complete`
                )}
              </span>
            </div>

            {season.milestones.length === 0 ? (
              <div
                className={`flex-1 min-h-[260px] grid place-items-center border border-dashed border-[#252830] bg-[#14161b] p-8 text-center text-xs text-[#8e95a2] ${CUT_SM}`}
              >
                No milestones configured for this season.
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-3">
                {season.milestones.map((milestone, mIdx) => {
                  const claimed =
                    season.progress?.claimedRewardIds?.includes(milestone.id) ??
                    false;
                  const ready =
                    milestone.completed ??
                    milestone.rawCurrent >= milestone.pointsRequired;
                  const current =
                    milestone.rawCurrent ?? milestone.current ?? 0;
                  const target = milestone.target ?? milestone.pointsRequired;
                  const percent =
                    milestone.percentage ??
                    Math.min(
                      100,
                      Math.round((current / Math.max(1, target)) * 100)
                    );
                  const remaining = Math.max(0, target - current);
                  const isClaimable = ready && !claimed;

                  return (
                    <article
                      key={milestone.id}
                      className={`border p-4 flex flex-col justify-between gap-4 transition-colors ${CUT_SM} ${
                        singleMilestone ? "flex-1" : ""
                      } ${
                        claimed
                          ? "border-emerald-400/25 bg-[#131618] opacity-75"
                          : isClaimable
                          ? "border-[var(--accent)] bg-[#141912]"
                          : "border-[#252830] bg-[#14161b]"
                      }`}
                    >
                      {/* Top: Gauge + Objective Readout */}
                      <div className="flex items-center gap-4">
                        <MilestoneRing
                          percent={percent}
                          claimed={claimed}
                          ready={isClaimable}
                          size={singleMilestone ? 84 : 66}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[9px] font-black uppercase tracking-[0.2em] ${
                                isClaimable
                                  ? "text-[var(--accent)]"
                                  : claimed
                                  ? "text-emerald-400"
                                  : "text-[#8e95a2]"
                              }`}
                            >
                              {claimed
                                ? "Completed"
                                : isClaimable
                                ? "Ready to Claim"
                                : `Objective ${String(mIdx + 1).padStart(
                                    2,
                                    "0"
                                  )}`}
                            </span>
                          </div>

                          <h3 className="mt-1 font-display text-lg sm:text-xl font-black italic uppercase tracking-tight leading-none text-white truncate">
                            {metricLabel(milestone.metric)}
                          </h3>

                          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
                            <span className="font-display text-lg font-black text-white leading-none">
                              {formatNum(current)}
                            </span>
                            <span className="text-xs font-bold text-[#8e95a2]">
                              / {formatNum(target)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Middle: Structured Reward Chips */}
                      <div className="border-t border-[#252830] pt-3 flex flex-col gap-2">
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                          Rewards
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {milestone.rewards.map((reward, rIdx) => (
                            <RewardChip
                              key={`${milestone.id}-r-${rIdx}`}
                              reward={reward}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Bottom: Full-width Action / Remaining Bar */}
                      <button
                        type="button"
                        disabled={!isClaimable || claiming === milestone.id}
                        onClick={() => void claim(milestone.id)}
                        className={`inline-flex h-10 w-full items-center justify-center gap-1.5 text-xs font-black italic uppercase tracking-wider transition ${CTA_CUT} ${FOCUS} ${
                          isClaimable
                            ? "cursor-pointer bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 active:scale-[0.98]"
                            : claimed
                            ? "cursor-default border border-emerald-400/25 bg-emerald-400/10 text-emerald-400"
                            : "cursor-not-allowed border border-[#252830] bg-[#101216] text-[#8e95a2]"
                        }`}
                      >
                        {claimed ? (
                          <>
                            <Check size={14} className="stroke-[3]" />
                            <span>Reward Claimed</span>
                          </>
                        ) : isClaimable ? (
                          claiming === milestone.id ? (
                            "Claiming…"
                          ) : (
                            <>
                              <span>Claim Reward</span>
                              <ChevronRight className="w-3.5 h-3.5 stroke-[3]" />
                            </>
                          )
                        ) : (
                          <span className="tabular-nums">
                            {formatNum(remaining)} Remaining
                          </span>
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
};
