"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Crown,
  Gift,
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

/* ───────────── Shared style tokens ───────────── */
const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)]";

const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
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
  <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[8px] font-extrabold text-[var(--accent-fg)] ring-1 ring-black/20">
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
  if (!src || failedSrc === src) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-top transition-transform duration-500 group-hover:scale-[1.03] ${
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
  const tone = claimed ? "#10b981" : "var(--accent)";
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center"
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
          stroke="var(--border-subtle)"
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
          <Check size={18} className="stroke-3 text-emerald-500" />
        ) : (
          <span
            className={`font-display text-sm font-black italic tabular-nums ${
              ready ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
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
      <span className="inline-flex items-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-black tabular-nums text-[var(--text-primary)]">
        <Coin />
        {formatNum(reward.quantity)}
      </span>
    );
  }
  if (reward.type === "exp") {
    return (
      <span className="inline-flex items-center gap-1 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-black tabular-nums text-[var(--text-primary)]">
        <Zap size={11} className="shrink-0 text-[var(--accent)]" />
        {formatNum(reward.quantity)} EXP
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2.5 py-1 text-[11px] font-black uppercase tabular-nums text-[var(--accent)]">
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
      onToast(error instanceof Error ? error.message : "Unable to load seasons");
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
    () => Array.from(new Set(orderedEncounters.map((e) => e.group))).filter(Boolean),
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

  const scrollToMilestones = () =>
    document.getElementById("season-milestones")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

  if (loading) {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] pt-3 text-[var(--text-primary)] sm:px-6 sm:pt-4 lg:pb-8">
        <div className="mx-auto flex w-full max-w-[1380px] animate-pulse flex-col gap-4 sm:gap-5">
          <div className={`h-44 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] sm:h-56 ${CUT}`} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:col-span-8">
              <div className={`h-64 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] sm:h-72 ${CUT_SM}`} />
              <div className={`hidden border border-[var(--border-subtle)] bg-[var(--bg-elevated)] sm:block sm:h-72 ${CUT_SM}`} />
            </div>
            <div className={`hidden h-72 lg:col-span-4 lg:block border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ${CUT_SM}`} />
          </div>
        </div>
      </main>
    );
  }

  if (!season) {
    return (
      <main className="min-h-0 flex-1 overflow-y-auto px-3 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] py-14 text-[var(--text-primary)] sm:px-6 sm:pb-8">
        <div className={`mx-auto max-w-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center sm:p-10 ${CUT}`}>
          <CalendarDays className="mx-auto mb-3 text-[var(--text-secondary)]" size={30} />
          <h1 className="font-display text-xl font-black italic uppercase tracking-tight sm:text-2xl">
            No Active Campaign
          </h1>
          <p className="mt-2 text-xs text-[var(--text-secondary)] sm:text-sm">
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

  const nextTarget =
    orderedEncounters.find((e) => e.unlocked && !e.defeated) ??
    orderedEncounters.find((e) => !e.defeated);
  const nextTargetBot = nextTarget ? bots.find((b) => b.id === nextTarget.botId) : undefined;
  const nextTargetReward = nextTarget?.firstWinRewards?.[0];

  return (
    <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden text-[var(--text-primary)]">
      <div className="mx-auto flex w-full max-w-[1380px] flex-col gap-4 px-3 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] pt-3 sm:gap-5 sm:px-6 sm:pt-4 lg:pb-8">
        {/* ══════════ HERO BANNER ══════════ */}
        <section className={`anim-enter-top flex flex-col overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${CUT}`}>
          {/* Artwork stage */}
          <div className="relative flex min-h-[150px] flex-col justify-between overflow-hidden bg-[var(--bg-elevated)] sm:min-h-[200px]">
            {season.bannerUrl && (
              <>
                <img
                  src={season.bannerUrl}
                  alt={`${season.name} banner`}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-y-0 right-1 h-full max-w-[62%] select-none object-contain object-right-bottom pt-2 sm:right-6 sm:max-w-[54%]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-[68%] bg-gradient-to-r from-[var(--bg-elevated)] via-[var(--bg-elevated)]/85 to-transparent sm:w-[62%]"
                />
              </>
            )}

            <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 px-4 py-4 sm:gap-5 sm:px-7 sm:py-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] sm:gap-3 sm:text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-black ${
                      isActive
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "bg-[var(--bg-hover)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {isActive && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                    {season.status}
                  </span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {dateLabel(season.startAt)} — {dateLabel(season.endAt)}
                  </span>
                </div>
                {seasons.length > 1 && (
                  <select
                    value={season.id}
                    onChange={(event) =>
                      setSelected(seasons.find((item) => item.id === event.target.value) ?? null)
                    }
                    aria-label="Select season"
                    className={`h-8 max-w-[150px] cursor-pointer truncate border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)] outline-none focus:border-[var(--accent)] sm:max-w-none ${FOCUS}`}
                  >
                    {seasons.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {item.status}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="max-w-lg">
                <h1 className="font-display text-[26px] font-black italic uppercase leading-[0.95] tracking-tight sm:text-5xl">
                  {season.name}
                </h1>
                {season.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-[var(--text-secondary)] sm:mt-2 sm:text-sm">
                    {season.description}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Telemetry strip — wraps to 2 rows on small screens */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 sm:gap-x-8 sm:px-7">
            <div className="flex items-baseline gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">
                Clear
              </span>
              <span className="font-display text-sm font-black tabular-nums text-[var(--accent)] sm:text-base">
                {campaignPercent}%
              </span>
              <span className="text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
                ({defeatedCount}/{encounterCount})
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">
                Points
              </span>
              <span className="font-display text-sm font-black tabular-nums sm:text-base">
                {formatNum(season.progress?.points ?? 0)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">
                Gold
              </span>
              <span className="inline-flex items-center gap-1 font-display text-sm font-black tabular-nums sm:text-base">
                <Coin />
                {formatNum(season.progress?.goldEarned ?? 0)}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">
                Wins
              </span>
              <span className="font-display text-sm font-black tabular-nums sm:text-base">
                {formatNum(season.progress?.wins ?? 0)}
              </span>
            </div>
          </div>

          {/* Campaign progress line */}
          <div className="h-[3px] w-full bg-[var(--border-subtle)]">
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-500"
              style={{ width: `${campaignPercent}%` }}
            />
          </div>
        </section>

        {/* ══════════ SPLIT: Encounters + Milestones ══════════ */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* LEFT (8): Campaign Path */}
          <section className="flex min-w-0 flex-col gap-3 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-display text-sm font-black italic uppercase tracking-wider sm:text-base">
                  Campaign Path
                </h2>
                <span className="text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
                  {defeatedCount}/{encounterCount} cleared
                </span>
              </div>
              {readyMilestoneCount > 0 && (
                <button
                  type="button"
                  onClick={scrollToMilestones}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 bg-[var(--accent)] px-2.5 text-[10px] font-black uppercase tracking-[0.14em] text-[var(--accent-fg)] transition hover:brightness-110 lg:hidden ${CTA_CUT} ${FOCUS}`}
                >
                  <Gift size={12} />
                  {readyMilestoneCount} Reward{readyMilestoneCount > 1 ? "s" : ""} Ready
                </button>
              )}
              {showGroupFilters && (
                <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {["all", ...groups].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setActiveGroup(g)}
                      className={`h-7 shrink-0 cursor-pointer border px-2.5 text-[10px] font-black uppercase tracking-[0.14em] transition ${FOCUS} ${
                        activeGroup === g
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {g === "all" ? "All" : g}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Next target banner */}
            {nextTarget && (
              <div className="flex flex-col gap-3 border border-[var(--accent)]/35 bg-[var(--bg-surface)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  {nextTargetBot?.avatarUrl && (
                    <img
                      src={nextTargetBot.avatarUrl}
                      alt={nextTarget.name}
                      loading="lazy"
                      className="h-11 w-11 shrink-0 rounded border border-[var(--border-subtle)] object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--accent)]">
                      Next Target · {nextTarget.type.replace("_", " ")}
                    </div>
                    <div className="truncate text-sm font-bold">{nextTarget.name}</div>
                    {nextTargetReward && (
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        Stage Reward: +{nextTargetReward.quantity}{" "}
                        {nextTargetReward.type.toUpperCase()}
                      </div>
                    )}
                  </div>
                </div>
                {nextTarget.unlocked && isActive && (
                  <button
                    type="button"
                    onClick={() => onStartEncounter(season, nextTarget)}
                    className={`flex h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-1 bg-[var(--accent)] px-4 text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] transition hover:brightness-110 active:scale-[0.98] sm:h-10 sm:w-auto ${CTA_CUT} ${FOCUS}`}
                  >
                    Challenge Now
                    <ChevronRight className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                )}
              </div>
            )}

            {/* Encounter cards */}
            {visibleEncounters.length === 0 ? (
              <div className="grid min-h-[240px] flex-1 place-items-center border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)]">
                No encounters available.
              </div>
            ) : (
              <div
                className={`grid flex-1 gap-3 sm:gap-4 ${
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
                      className={`group relative flex min-h-[230px] flex-col justify-between overflow-hidden border transition-colors sm:min-h-[285px] ${CUT_SM} ${
                        isBoss
                          ? defeated
                            ? "border-emerald-500/35 bg-[var(--bg-surface)]"
                            : "border-rose-500/40 bg-[var(--bg-surface)]"
                          : defeated
                          ? "border-emerald-500/30 bg-[var(--bg-surface)]"
                          : unlocked
                          ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-80"
                      }`}
                    >
                      <EncounterArtwork
                        src={artUrl}
                        alt={bot?.name ?? encounter.name}
                        locked={!unlocked}
                        fallback={
                          <div className="pointer-events-none absolute inset-0 flex select-none items-center justify-center pb-24">
                            <span
                              aria-hidden="true"
                              className="absolute right-4 top-2 font-display text-6xl font-black italic leading-none text-[var(--text-primary)]/[0.05] sm:text-7xl"
                            >
                              {stageNum}
                            </span>
                            <div
                              className={`grid h-16 w-16 place-items-center rounded-full border ${
                                isBoss
                                  ? "border-rose-500/30 bg-rose-500/10 text-rose-500"
                                  : isElite
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-500"
                                  : defeated
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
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

                      {/* Dark scrim — intentionally stays dark in both themes
                          because all text on it is light-on-dark */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] bg-gradient-to-t from-black/95 via-black/85 to-transparent"
                      />

                      {/* Top badges */}
                      <div className="relative z-10 flex items-center justify-between gap-2 p-3">
                        <span
                          className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${
                            isBoss
                              ? "bg-rose-500 text-white"
                              : isElite
                              ? "bg-amber-400 text-black"
                              : "border border-white/15 bg-black/75 text-zinc-200"
                          }`}
                        >
                          {stageNum} · {typeLabel}
                        </span>
                        <span className="border border-white/10 bg-black/75 px-2 py-0.5 text-[10px] font-black tabular-nums text-[var(--accent)]">
                          +{encounter.points} PTS
                        </span>
                      </div>

                      {/* Bottom info + action */}
                      <div className="relative z-10 mt-auto flex flex-col gap-2.5 p-3.5 sm:p-4">
                        <div>
                          <h3
                            className={`truncate font-display text-xl font-black italic uppercase leading-none tracking-tight sm:text-2xl ${
                              isBoss && !defeated ? "text-rose-400" : "text-white"
                            }`}
                          >
                            {encounter.name}
                          </h3>
                          <p className="mt-1 truncate text-[11px] font-semibold text-zinc-300 sm:text-xs">
                            {bot?.name ?? "Season Opponent"}
                            {bot?.title ? ` · ${bot.title}` : ""}
                          </p>
                        </div>

                        {!unlocked && (encounter.unlockProgress?.length ?? 0) > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {encounter.unlockProgress!.map((item, cIdx) => (
                              <span
                                key={`${item.type}-${cIdx}`}
                                className={`inline-flex items-center gap-1 border px-2 py-1 text-[10px] font-bold tabular-nums ${
                                  item.completed
                                    ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                                    : "border-white/15 bg-black/55 text-zinc-200"
                                }`}
                              >
                                {item.completed ? (
                                  <Check size={10} className="shrink-0" />
                                ) : (
                                  <Lock size={9} className="shrink-0 text-rose-400" />
                                )}
                                <span className="max-w-[130px] truncate">{item.label}</span>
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
                                    : "text-zinc-300"
                                }
                              >
                                {defeated && <Check size={11} />}
                                {defeated ? "Cleared" : "Progress"}
                              </span>
                              <span className="text-zinc-100">
                                {currentWins}/{requiredWins} Wins
                              </span>
                            </div>
                            <div className="h-1 w-full bg-white/15">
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
                          className={`inline-flex h-11 w-full items-center justify-center gap-1.5 text-xs font-black italic uppercase tracking-wider transition sm:h-10 ${CTA_CUT} ${FOCUS} ${
                            !unlocked || !isActive
                              ? "cursor-not-allowed border border-white/10 bg-white/10 text-zinc-400"
                              : isBoss && !defeated
                              ? "cursor-pointer bg-rose-500 text-white hover:brightness-110 active:scale-[0.98]"
                              : defeated
                              ? "cursor-pointer border border-white/25 bg-black/40 text-white hover:border-[var(--accent)] hover:text-[var(--accent)]"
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
                              <span>{isBoss ? "Confront Boss" : "Enter Encounter"}</span>
                              <ChevronRight className="h-3.5 w-3.5 stroke-[3]" />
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

          {/* RIGHT (4): Milestones */}
          <aside
            id="season-milestones"
            className="flex min-w-0 scroll-mt-4 flex-col gap-3 lg:col-span-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-black italic uppercase tracking-wider sm:text-base">
                Milestones
              </h2>
              <span className="text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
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
              <div className={`grid min-h-[240px] flex-1 place-items-center border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-secondary)] ${CUT_SM}`}>
                No milestones configured for this season.
              </div>
            ) : (
              /* Mobile: horizontal swipe rail (battle-pass style).
                 Desktop: vertical stack. Same content, no hiding. */
              <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-col lg:overflow-visible lg:pb-0">
                {season.milestones.map((milestone, mIdx) => {
                  const claimed =
                    season.progress?.claimedRewardIds?.includes(milestone.id) ?? false;
                  const ready =
                    milestone.completed ?? milestone.rawCurrent >= milestone.pointsRequired;
                  const current = milestone.rawCurrent ?? milestone.current ?? 0;
                  const target = milestone.target ?? milestone.pointsRequired;
                  const percent =
                    milestone.percentage ??
                    Math.min(100, Math.round((current / Math.max(1, target)) * 100));
                  const remaining = Math.max(0, target - current);
                  const isClaimable = ready && !claimed;

                  return (
                    <article
                      key={milestone.id}
                      className={`flex w-[280px] shrink-0 snap-start flex-col justify-between gap-3 border p-3.5 transition-colors sm:w-[320px] sm:p-4 lg:w-auto ${CUT_SM} ${
                        singleMilestone ? "lg:flex-1" : ""
                      } ${
                        claimed
                          ? "border-emerald-500/25 bg-[var(--bg-surface)] opacity-80"
                          : isClaimable
                          ? "border-[var(--accent)] bg-[var(--bg-elevated)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      }`}
                    >
                      {/* Gauge + objective */}
                      <div className="flex items-center gap-3.5">
                        <MilestoneRing
                          percent={percent}
                          claimed={claimed}
                          ready={isClaimable}
                          size={singleMilestone ? 76 : 62}
                        />
                        <div className="min-w-0 flex-1">
                          <span
                            className={`text-[9px] font-black uppercase tracking-[0.2em] ${
                              isClaimable
                                ? "text-[var(--accent)]"
                                : claimed
                                ? "text-emerald-500"
                                : "text-[var(--text-secondary)]"
                            }`}
                          >
                            {claimed
                              ? "Completed"
                              : isClaimable
                              ? "Ready to Claim"
                              : `Objective ${String(mIdx + 1).padStart(2, "0")}`}
                          </span>
                          <h3 className="mt-1 truncate font-display text-base font-black italic uppercase leading-none tracking-tight sm:text-xl">
                            {metricLabel(milestone.metric)}
                          </h3>
                          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
                            <span className="font-display text-base font-black leading-none sm:text-lg">
                              {formatNum(current)}
                            </span>
                            <span className="text-xs font-bold text-[var(--text-secondary)]">
                              / {formatNum(target)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Rewards */}
                      <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">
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

                      {/* Action */}
                      <button
                        type="button"
                        disabled={!isClaimable || claiming === milestone.id}
                        onClick={() => void claim(milestone.id)}
                        className={`inline-flex h-11 w-full items-center justify-center gap-1.5 text-xs font-black italic uppercase tracking-wider transition sm:h-10 ${CTA_CUT} ${FOCUS} ${
                          isClaimable
                            ? "cursor-pointer bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 active:scale-[0.98]"
                            : claimed
                            ? "cursor-default border border-emerald-500/25 bg-emerald-500/10 text-emerald-500"
                            : "cursor-not-allowed border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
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
                              <ChevronRight className="h-3.5 w-3.5 stroke-[3]" />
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
