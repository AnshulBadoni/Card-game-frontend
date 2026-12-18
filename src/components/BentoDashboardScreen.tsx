import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Globe,
  Layers,
  Moon,
  Package,
  Skull,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { api, PackItem } from "../api/client";
import type {
  ActiveScreen,
  ClubEvent,
  DailyReward,
  LeaderboardEntry,
  Performer,
  UserProfile,
} from "../types/game";
import { DailyContractsPanel } from "./DailyContractsPanel";
import { GameCard } from "./GameCard";

export interface BentoDashboardScreenProps {
  cards: Performer[];
  ownedIds: string[];
  rewards: DailyReward[];
  events: ClubEvent[];
  leaderboard: LeaderboardEntry[];
  isAdmin?: boolean;
  playerName?: string;
  level?: number;
  userCoins?: number;
  userXpPct?: number;
  userShards?: number;
  packPityCounter?: number;
  userEnergy?: number;
  userMaxEnergy?: number;
  winStreak?: number;
  onEnergyClick?: () => void;
  lobbyAvatarUrl?: string;
  seasonVillainUrl?: string;
  seasonVillainName?: string;
  onClaimReward: (day: number) => void;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onNavigate: (screen: ActiveScreen) => void;
  onOpenPvp?: () => void;
  onNotify?: () => void;
  unreadCount?: number;
  colorMode?: "dark" | "light";
  onToggleColorMode?: () => void;
}

export const BentoDashboardScreen: React.FC<BentoDashboardScreenProps> = ({
  cards,
  ownedIds,
  events,
  playerName = "Player",
  level = 1,
  userXpPct = 0,
  packPityCounter = 0,
  userEnergy = 100,
  userMaxEnergy = 100,
  winStreak = 0,
  lobbyAvatarUrl,
  onUserUpdated,
  onNavigate,
  onOpenPvp,
  colorMode = "dark",
  onToggleColorMode,
  seasonVillainUrl,
  seasonVillainName,
}) => {
  const isLight = colorMode === "light";
  const [contractsOpen, setContractsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [packs, setPacks] = useState<PackItem[]>([]);
  const [heldPacksCount, setHeldPacksCount] = useState(0);
  const [rankName, setRankName] = useState<string>("");
  const [contractSummary, setContractSummary] = useState<{
    claimable: number;
    done: number;
    total: number;
    resetIn: string;
    nextTask: string;
  } | null>(null);

  const mainRef = useRef<HTMLElement | null>(null);
  const scrollAnimRefs = useRef<(HTMLElement | null)[]>([]);
  const scrollRafRef = useRef<number | null>(null);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    scrollLeft: number;
  }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
  });

  const ownedSet = useMemo(() => new Set(ownedIds), [ownedIds]);
  const ownedCards = useMemo(
    () =>
      cards
        .filter((c) => ownedSet.has(c.id))
        .sort((a, b) => b.overall - a.overall),
    [cards, ownedSet]
  );

  const vaultRating = useMemo(() => {
    if (ownedCards.length === 0) return 0;
    const topFive = ownedCards.slice(0, 5);
    return Math.round(
      topFive.reduce((acc, c) => acc + c.overall, 0) / topFive.length
    );
  }, [ownedCards]);

  // Featured deals from actual card catalog data (unowned / highest OVR first)
  const topDealCards = useMemo(() => {
    const sorted = [...cards].sort((a, b) => {
      const aUnowned = ownedSet.has(a.id) ? 0 : 1;
      const bUnowned = ownedSet.has(b.id) ? 0 : 1;
      if (aUnowned !== bUnowned) return bUnowned - aUnowned;
      return b.overall - a.overall;
    });
    return sorted.slice(0, 8);
  }, [cards, ownedSet]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.dailyContracts.getToday().catch(() => null),
      api.marketplace.packs().catch(() => null),
      api.marketplace.packInventory().catch(() => null),
      api.progression.getSummary().catch(() => null),
    ]).then(([contractsRes, packsRes, invRes, progRes]) => {
      if (cancelled) return;
      if (contractsRes) {
        const a = contractsRes.assignment;
        const list = a.contracts ?? [];
        const claimable = list.filter((c) => c.completed && !c.claimed).length;
        const done = list.filter((c) => c.completed).length;
        const diffMs = Math.max(
          0,
          new Date(a.nextResetAt).getTime() - Date.now()
        );
        const h = Math.floor(diffMs / 3_600_000);
        const m = Math.floor((diffMs % 3_600_000) / 60_000);
        const nextContract =
          list.find((c) => !c.completed) ?? list[0] ?? null;
        const nextTask = nextContract
          ? `${nextContract.description || nextContract.title} (${nextContract.progress}/${nextContract.target})`
          : "Tap to view daily objectives";
        setContractSummary({
          claimable,
          done,
          total: list.length,
          resetIn: `${h}h ${m}m`,
          nextTask,
        });
      }
      if (packsRes?.packs) setPacks(packsRes.packs);
      if (invRes?.packs) {
        setHeldPacksCount(
          invRes.packs.reduce((sum, item) => sum + (item.quantity ?? 0), 0)
        );
      }
      if (progRes?.progression?.highestBotRank) {
        setRankName(progRes.progression.highestBotRank);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [contractsOpen]);

  const handleSliderScroll = () => {
    const container = sliderRef.current;
    if (!container) return;
    const centerX = container.scrollLeft + container.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Infinity;
    cardRefs.current.forEach((el, idx) => {
      if (!el) return;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(elCenter - centerX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    if (bestIdx !== activeIndex) setActiveIndex(bestIdx);
  };

  const scrollToCard = (idx: number) => {
    const clamped = Math.max(0, Math.min(topDealCards.length - 1, idx));
    setActiveIndex(clamped);
    cardRefs.current[clamped]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  };

  const handleMainScroll = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const container = mainRef.current;
      if (!container) return;
      const topEdge = container.getBoundingClientRect().top + 8;
      scrollAnimRefs.current.forEach((el) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const pastTop = topEdge - rect.top;
        if (pastTop <= 0) {
          el.style.transform = "translate3d(0, 0, 0) scale(1)";
          el.style.opacity = "1";
          return;
        }
        const progress = Math.min(1, pastTop / Math.max(120, rect.height));
        const scale = 1 - progress * 0.06;
        const translateY = -(progress * 10);
        const opacity = Math.max(0.25, 1 - progress * 0.75);
        el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
      });
    });
  }, []);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const clampedXp = Math.max(0, Math.min(100, Math.round(userXpPct)));
  const totalContracts = contractSummary?.total || 0;
  const doneContracts = contractSummary?.done || 0;
  const contractPct =
    totalContracts > 0 ? Math.round((doneContracts / totalContracts) * 100) : 0;
  const pityTarget = 10;
  const pityPct = Math.min(
    100,
    Math.round((packPityCounter / pityTarget) * 100)
  );
  const featuredEvent = events[0] ?? null;

  return (
    <main
      ref={mainRef}
      onScroll={handleMainScroll}
      className={`min-h-0 flex-1 overflow-y-auto touch-pan-y pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-8 font-['Space_Grotesk','Plus_Jakarta_Sans',sans-serif] transition-colors duration-200 ${
        isLight
          ? "bg-[#F6F8FC] text-[#181B20]"
          : "bg-[#0F1116] text-[#E4E6ED]"
      }`}
    >
      <style>{`
        @keyframes bentoFadeUp {
          from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.985); }
          to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        .bento-enter {
          animation: bentoFadeUp 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .bento-enter { animation: none !important; }
        }
      `}</style>
      <div className="mx-auto w-full max-w-md px-3.5 pt-3 pb-3 sm:max-w-2xl lg:max-w-[1360px] lg:px-6 lg:pt-4 lg:pb-6">
        {/* ── 1. FEATURED COLLECTIBLE CARD CAROUSEL: TODAY'S TOP DEALS ── */}
        <section
          ref={(el) => {
            scrollAnimRefs.current[0] = el;
          }}
          className="mb-3 lg:mb-6 transition-[transform,opacity] duration-150 ease-out will-change-transform"
        >
          <div className="mb-2 lg:mb-3 flex items-center justify-between gap-2">
            <div>
              <div
                className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                  isLight ? "text-[#44474F]" : "text-[#C4C6D0]"
                }`}
              >
                Collectible Showcase
              </div>
              <h1
                className={`mt-0.5 font-display text-lg font-black uppercase italic tracking-tight ${
                  isLight ? "text-[#191C20]" : "text-[#E2E2E9]"
                }`}
              >
                Today's Top Deals
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {onToggleColorMode && (
                <button
                  type="button"
                  onClick={onToggleColorMode}
                  aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
                  className={`grid h-8 w-8 place-items-center rounded-lg cursor-pointer transition-colors ${
                    isLight
                      ? "bg-[#ECEEF4] text-[#191C20] hover:bg-[#E1E3EC]"
                      : "bg-[#282A2F] text-[#E2E2E9] hover:bg-[#33353B]"
                  }`}
                >
                  {isLight ? <Moon size={15} /> : <Sun size={15} className="text-[#FFDF9E]" />}
                </button>
              )}
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollToCard(activeIndex - 1)}
                  disabled={activeIndex <= 0}
                  aria-label="Previous card"
                  className={`grid h-8 w-8 place-items-center rounded-xl disabled:opacity-35 cursor-pointer transition-transform active:scale-95 ${
                    isLight
                      ? "bg-[#E8ECF4] text-[#181B20]"
                      : "bg-[#252830] text-[#E4E6ED]"
                  }`}
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToCard(activeIndex + 1)}
                  disabled={activeIndex >= topDealCards.length - 1}
                  aria-label="Next card"
                  className={`grid h-8 w-8 place-items-center rounded-xl disabled:opacity-35 cursor-pointer transition-transform active:scale-95 ${
                    isLight
                      ? "bg-[#E8ECF4] text-[#181B20]"
                      : "bg-[#252830] text-[#E4E6ED]"
                  }`}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>

          {topDealCards.length === 0 ? (
            <div
              className={`rounded-xl p-6 text-center text-xs ${
                isLight
                  ? "bg-[#ECEEF4] text-[#44474F]"
                  : "bg-[#1D2024] text-[#C4C6D0]"
              }`}
            >
              No collectible offers available.
            </div>
          ) : (
            <>
              <div
                ref={sliderRef}
                onScroll={handleSliderScroll}
                onMouseDown={(e) => {
                  const el = sliderRef.current;
                  if (!el) return;
                  dragStateRef.current = {
                    active: true,
                    startX: e.pageX - el.offsetLeft,
                    scrollLeft: el.scrollLeft,
                  };
                }}
                onMouseMove={(e) => {
                  const el = sliderRef.current;
                  if (!dragStateRef.current.active || !el) return;
                  e.preventDefault();
                  const x = e.pageX - el.offsetLeft;
                  el.scrollLeft =
                    dragStateRef.current.scrollLeft -
                    (x - dragStateRef.current.startX);
                }}
                onMouseUp={() => {
                  dragStateRef.current.active = false;
                }}
                onMouseLeave={() => {
                  dragStateRef.current.active = false;
                }}
                className="keep-card-dark -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 cursor-grab active:cursor-grabbing lg:mx-0 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {topDealCards.map((card, idx) => {
                  const isOwned = ownedSet.has(card.id);
                  return (
                    <div
                      key={card.id}
                      ref={(el) => {
                        cardRefs.current[idx] = el;
                      }}
                      style={{ animationDelay: `${Math.min(idx, 5) * 45}ms` }}
                      className="bento-enter flex w-[64vw] max-w-[240px] shrink-0 snap-center flex-col gap-2 lg:w-[270px] transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <div className="h-[395px] w-full sm:h-[420px] lg:h-[460px]">
                        <GameCard
                          card={card}
                          onClick={() => onNavigate("shop")}
                          className="!h-full !w-full !min-h-0 !max-h-none !min-w-0 !max-w-full"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate("shop")}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs cursor-pointer transition-all active:scale-[0.98] ${
                          isLight
                            ? "bg-[#E8ECF4] hover:bg-[#DCE2EE]"
                            : "bg-[#1C1F26] hover:bg-[#252933]"
                        }`}
                      >
                        <span
                          className={`font-bold tabular-nums ${
                            isLight ? "text-[#614000]" : "text-[#FFDF9E]"
                          }`}
                        >
                          {card.price.toLocaleString()} G
                        </span>
                        <span
                          style={
                            !isOwned && isLight
                              ? { backgroundColor: "#0B5723", color: "#FFFFFF" }
                              : undefined
                          }
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isOwned
                              ? isLight
                                ? "bg-[#DDE1EA] text-[#44474F]"
                                : "bg-[#282A2F] text-[#C4C6D0]"
                              : isLight
                              ? ""
                              : "bg-[#A7F394] text-[#0D2000]"
                          }`}
                        >
                          {isOwned ? "Owned" : "Acquire"}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-1.5 lg:mt-2 flex items-center justify-center gap-1.5">
                {topDealCards.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => scrollToCard(idx)}
                    style={
                      idx === activeIndex && isLight
                        ? { backgroundColor: "#146C2E" }
                        : undefined
                    }
                    className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                      idx === activeIndex
                        ? isLight
                          ? "w-5"
                          : "w-5 bg-[#A7F394]"
                        : isLight
                        ? "w-1.5 bg-[#C4C6D0]"
                        : "w-1.5 bg-[#44474F]"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </section>

        {/* ── 2. DUEL ARENA + MATERIAL 3 BENTO GRID ── */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-12 lg:gap-4">
          {/* DUEL ARENA — Primary Gameplay Card with Blended PNG Avatar */}
          <section
            ref={(el) => {
              scrollAnimRefs.current[1] = el;
            }}
            style={{
              animationDelay: "70ms",
              backgroundColor: isLight ? "#DFF3E6" : "#11281E",
              color: isLight ? "#0B2918" : "#EAF5EE",
            }}
            className="bento-enter relative col-span-2 flex min-h-[168px] items-center justify-between gap-3 overflow-hidden rounded-2xl p-4 lg:col-span-8 lg:min-h-[192px] lg:gap-5 lg:p-6 transition-[transform,opacity,background-color] duration-200 ease-out will-change-transform"
          >
            {lobbyAvatarUrl && (
              <img
                src={lobbyAvatarUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute bottom-0 right-1 h-[94%] w-auto select-none object-contain object-bottom opacity-90 sm:right-3"
              />
            )}

            <div className="relative z-10 flex min-w-0 max-w-[74%] flex-1 flex-col justify-between gap-3 sm:max-w-[76%]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{
                      backgroundColor: isLight ? "#BCE4CA" : "#1B4230",
                      color: isLight ? "#0B2918" : "#A7F394",
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  >
                    <span
                      style={{ backgroundColor: isLight ? "#0E6B35" : "#4ADE80" }}
                      className="h-1.5 w-1.5 rounded-full"
                    />
                    Arena Live
                  </span>
                  <span
                    style={{ color: isLight ? "#18472B" : "#C7DDD0" }}
                    className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums"
                  >
                    <Zap size={12} style={{ color: isLight ? "#0E6B35" : "#A7F394" }} />
                    {userEnergy}/{userMaxEnergy} Energy
                  </span>
                  {winStreak > 0 && (
                    <span
                      style={{ backgroundColor: "#F5C542", color: "#1A1300" }}
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    >
                      {winStreak}W Streak
                    </span>
                  )}
                </div>
                <h2
                  style={{ color: isLight ? "#0B2918" : "#FFFFFF" }}
                  className="mt-1.5 font-display text-2xl lg:text-3xl font-black uppercase italic tracking-tight"
                >
                  Duel Arena
                </h2>
                <p
                  style={{ color: isLight ? "#1F5234" : "#A5C5B2" }}
                  className="mt-1 text-xs"
                >
                  Battle live players online or challenge ranked bot rivals.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPvp ? onOpenPvp() : onNavigate("battle")
                  }
                  style={{
                    backgroundColor: isLight ? "#0E6B35" : "#A7F394",
                    color: isLight ? "#FFFFFF" : "#0D2000",
                  }}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold uppercase tracking-wider shadow-sm hover:brightness-105 cursor-pointer transition-transform active:scale-[0.98]"
                >
                  <Globe size={14} />
                  <span>Online PvP</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("battle")}
                  style={{
                    backgroundColor: isLight ? "#BCE4CA" : "#1C3D2D",
                    color: isLight ? "#0B2918" : "#D2F8DF",
                  }}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold uppercase tracking-wider hover:brightness-95 cursor-pointer transition-transform active:scale-[0.98]"
                >
                  <Bot size={14} />
                  <span>Bot Rivals</span>
                </button>
              </div>
            </div>
          </section>

          {/* SEASON EVENT */}
          <button
            ref={(el) => {
              scrollAnimRefs.current[2] = el;
            }}
            type="button"
            onClick={() => onNavigate("season")}
            style={{
              animationDelay: "120ms",
              backgroundColor: isLight ? "#FCE4E8" : "#2E151E",
              color: isLight ? "#4A1221" : "#FCE6EC",
            }}
            className="bento-enter col-span-2 flex items-center justify-between gap-3 rounded-2xl p-4 lg:p-5 text-left lg:col-span-4 cursor-pointer transition-[transform,opacity] duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.985] will-change-transform"
          >
            <div className="flex min-w-0 items-center gap-3">
              {seasonVillainUrl ? (
                <img
                  src={seasonVillainUrl}
                  alt={seasonVillainName ?? "Season Boss"}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 lg:h-14 lg:w-14 shrink-0 rounded-xl object-cover object-top"
                />
              ) : (
                <span
                  style={{
                    backgroundColor: isLight ? "#F7C6CF" : "#4A202E",
                    color: isLight ? "#6E1A30" : "#FFB2BE",
                  }}
                  className="grid h-12 w-12 lg:h-14 lg:w-14 shrink-0 place-items-center rounded-xl"
                >
                  <Skull size={18} />
                </span>
              )}
              <div className="min-w-0">
                <div
                  style={{ color: isLight ? "#8C223D" : "#FFB2BE" }}
                  className="text-[10px] font-bold uppercase tracking-wider"
                >
                  {featuredEvent
                    ? `Season · ${featuredEvent.timeLeft} left`
                    : "Season Event"}
                </div>
                <div
                  style={{ color: isLight ? "#3D0D1A" : "#FFFFFF" }}
                  className="mt-0.5 truncate text-sm lg:text-base font-bold"
                >
                  {seasonVillainName || featuredEvent?.title || "Active Season"}
                </div>
                <div
                  style={{ color: isLight ? "#6E1A30" : "#F2B8C6" }}
                  className="mt-1 text-xs font-semibold"
                >
                  Challenge Boss →
                </div>
              </div>
            </div>
          </button>

          {/* YOUR VAULT */}
          <button
            ref={(el) => {
              scrollAnimRefs.current[3] = el;
            }}
            type="button"
            onClick={() => onNavigate("collection")}
            style={{
              animationDelay: "170ms",
              backgroundColor: isLight ? "#ECE5FA" : "#241B36",
              color: isLight ? "#241247" : "#EFE8F8",
            }}
            className="bento-enter col-span-1 flex flex-col justify-between rounded-2xl p-4 lg:p-5 text-left lg:col-span-3 cursor-pointer transition-[transform,opacity] duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.985] will-change-transform"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                style={{ color: isLight ? "#4E2E8C" : "#D8BFFF" }}
                className="text-[10px] font-bold uppercase tracking-[0.14em]"
              >
                Your Vault
              </span>
              <span
                style={{
                  backgroundColor: isLight ? "#D7C9F5" : "#382A54",
                  color: isLight ? "#241247" : "#EFE8F8",
                }}
                className="rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums"
              >
                RTG {vaultRating}
              </span>
            </div>

            <div className="my-2.5 lg:my-4">
              <div
                style={{ color: isLight ? "#1D0E3B" : "#FFFFFF" }}
                className="text-2xl lg:text-3xl font-bold leading-none tabular-nums"
              >
                {ownedCards.length}
                <span
                  style={{ color: isLight ? "#5D4294" : "#B8A3DC" }}
                  className="text-sm lg:text-base font-semibold"
                >
                  /{cards.length}
                </span>
              </div>
              <div
                style={{ color: isLight ? "#4E2E8C" : "#CBBCE0" }}
                className="mt-1 text-[11px] lg:text-xs"
              >
                {cards.length > 0
                  ? `${Math.round((ownedCards.length / cards.length) * 100)}% collected`
                  : "Owned cards"}
              </div>
            </div>

            <span
              style={{ color: isLight ? "#241247" : "#EFE8F8" }}
              className="inline-flex items-center gap-1 text-xs font-bold"
            >
              <Layers size={13} style={{ color: isLight ? "#4E2E8C" : "#D8BFFF" }} />
              <span>Open Vault</span>
              <ChevronRight size={13} />
            </span>
          </button>

          {/* PLAYER RANK */}
          <button
            ref={(el) => {
              scrollAnimRefs.current[4] = el;
            }}
            type="button"
            onClick={() => onNavigate("profile")}
            style={{
              animationDelay: "210ms",
              backgroundColor: isLight ? "#DFEAFA" : "#162438",
              color: isLight ? "#0C2142" : "#E8EFFA",
            }}
            className="bento-enter col-span-1 flex flex-col justify-between rounded-2xl p-4 lg:p-5 text-left lg:col-span-3 cursor-pointer transition-[transform,opacity] duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.985] will-change-transform"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                style={{ color: isLight ? "#22457A" : "#B2C8FF" }}
                className="text-[10px] font-bold uppercase tracking-[0.14em]"
              >
                {rankName || "Player Rank"}
              </span>
              <Crown size={14} style={{ color: isLight ? "#8A6200" : "#FFDF9E" }} />
            </div>

            <div className="my-2.5 lg:my-4">
              <div className="flex items-baseline justify-between">
                <span
                  style={{ color: isLight ? "#081936" : "#FFFFFF" }}
                  className="text-2xl lg:text-3xl font-bold leading-none tabular-nums"
                >
                  Lv.{level}
                </span>
                <span
                  style={{ color: isLight ? "#22457A" : "#B2C8FF" }}
                  className="text-xs font-bold tabular-nums"
                >
                  {clampedXp}%
                </span>
              </div>
              <div
                style={{ color: isLight ? "#2B4D82" : "#A9C1E0" }}
                className="mt-1 truncate text-[11px] lg:text-xs"
              >
                {playerName}
              </div>
            </div>

            <div>
              <div
                style={{ backgroundColor: isLight ? "#C1D6F5" : "#263B59" }}
                className="h-2 w-full overflow-hidden rounded-full"
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${clampedXp}%`,
                    backgroundColor: isLight ? "#22457A" : "#93B8FF",
                  }}
                />
              </div>
              <div
                style={{ color: isLight ? "#22457A" : "#A9C1E0" }}
                className="mt-1 text-[10px] lg:mt-1.5 lg:text-[11px]"
              >
                {100 - clampedXp}% to Lv.{level + 1}
              </div>
            </div>
          </button>

          {/* BOOSTER PACKS — Gold Card */}
          <button
            ref={(el) => {
              scrollAnimRefs.current[5] = el;
            }}
            type="button"
            onClick={() => onNavigate("shop")}
            style={{
              animationDelay: "250ms",
              backgroundColor: "#F2C349",
              color: "#1C1400",
            }}
            className="bento-enter col-span-1 flex flex-col justify-between rounded-2xl p-4 lg:p-5 text-left lg:col-span-3 cursor-pointer transition-[transform,opacity] duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.985] will-change-transform"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 lg:gap-2">
                <Package size={15} style={{ color: "#1C1400" }} />
                <span
                  style={{ color: "#362700" }}
                  className="text-[10px] font-black uppercase tracking-[0.14em]"
                >
                  Booster Packs
                </span>
              </div>
              {heldPacksCount > 0 && (
                <span
                  style={{ backgroundColor: "#1C1400", color: "#F2C349" }}
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                >
                  {heldPacksCount} Held
                </span>
              )}
            </div>

            <div className="my-2.5 lg:my-3 flex flex-wrap items-center gap-1">
              {packs.length > 0 ? (
                packs.slice(0, 3).map((p) => (
                  <span
                    key={p.id}
                    style={{ backgroundColor: "rgba(28,20,0,0.13)", color: "#1C1400" }}
                    className="rounded-full px-2 py-0.5 text-[10px] lg:text-[11px] font-bold"
                  >
                    {p.tier} · {p.price}G
                  </span>
                ))
              ) : (
                <span style={{ color: "#362700" }} className="text-[11px] lg:text-xs font-bold">
                  Browse packs in Market
                </span>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[10px] lg:text-[11px]">
                <span style={{ color: "#362700" }} className="font-bold">
                  Pity Progress
                </span>
                <span style={{ color: "#1C1400" }} className="font-black tabular-nums">
                  {packPityCounter}/{pityTarget}
                </span>
              </div>
              <div
                style={{ backgroundColor: "rgba(28,20,0,0.2)" }}
                className="h-2 w-full overflow-hidden rounded-full"
              >
                <div
                  style={{
                    width: `${pityPct}%`,
                    backgroundColor: "#1C1400",
                  }}
                  className="h-full rounded-full transition-all duration-500"
                />
              </div>
            </div>
          </button>

          {/* DAILY CONTRACTS */}
          <button
            ref={(el) => {
              scrollAnimRefs.current[6] = el;
            }}
            type="button"
            onClick={() => setContractsOpen(true)}
            style={{
              animationDelay: "290ms",
              backgroundColor: isLight ? "#E2F2D5" : "#1C2918",
              color: isLight ? "#14260B" : "#E8F0E4",
            }}
            className="bento-enter col-span-1 flex flex-col justify-between rounded-2xl p-4 lg:p-5 text-left lg:col-span-3 cursor-pointer transition-[transform,opacity] duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.985] will-change-transform"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 lg:gap-2">
                <Flame size={14} style={{ color: isLight ? "#B55200" : "#FFB784" }} />
                <span
                  style={{ color: isLight ? "#2E4F1E" : "#B8EA8F" }}
                  className="text-[10px] font-bold uppercase tracking-[0.12em] lg:tracking-[0.14em]"
                >
                  Daily Contracts
                </span>
              </div>
              {contractSummary && (
                <span
                  style={{ color: isLight ? "#2E4F1E" : "#B8EA8F" }}
                  className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold"
                >
                  <Clock size={11} />
                  {contractSummary.resetIn}
                </span>
              )}
            </div>

            <div className="my-2 lg:my-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <div
                  style={{ color: isLight ? "#102107" : "#FFFFFF" }}
                  className="text-sm lg:text-base font-bold"
                >
                  {contractSummary && contractSummary.claimable > 0
                    ? `${contractSummary.claimable} Ready to Claim`
                    : "Today's Goal"}
                </div>
                <span
                  style={{ color: isLight ? "#265211" : "#B8EA8F" }}
                  className="text-xs lg:text-sm font-bold tabular-nums shrink-0"
                >
                  {doneContracts}/{totalContracts || "—"}
                </span>
              </div>
              <p
                style={{ color: isLight ? "#2E4F1E" : "#B8EA8F" }}
                className="mt-1 line-clamp-2 text-[11px] leading-snug opacity-90"
              >
                {contractSummary?.nextTask || "Tap to view daily objectives"}
              </p>
            </div>

            <div
              style={{ backgroundColor: isLight ? "#C4E0B0" : "#2D4227" }}
              className="h-2 w-full overflow-hidden rounded-full"
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${contractPct}%`,
                  backgroundColor: isLight ? "#265211" : "#B8EA8F",
                }}
              />
            </div>
          </button>
        </div>
      </div>

      {/* ── Daily Contracts Modal ── */}
      {contractsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 sm:items-center"
          onClick={() => setContractsOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-xl p-4 ${
              isLight
                ? "bg-[#F8F9FF] text-[#191C20]"
                : "bg-[#1D2024] text-[#E2E2E9]"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame
                  size={16}
                  className={isLight ? "text-[#9A4500]" : "text-[#FFB784]"}
                />
                <h3 className="text-base font-bold">Daily Contracts</h3>
              </div>
              <button
                type="button"
                onClick={() => setContractsOpen(false)}
                className={`grid h-8 w-8 place-items-center rounded-lg cursor-pointer ${
                  isLight
                    ? "bg-[#ECEEF4] text-[#44474F] hover:text-[#191C20]"
                    : "bg-[#282A2F] text-[#C4C6D0] hover:text-[#E2E2E9]"
                }`}
              >
                <X size={15} />
              </button>
            </div>
            <DailyContractsPanel onUserUpdated={onUserUpdated} />
          </div>
        </div>
      )}
    </main>
  );
};
