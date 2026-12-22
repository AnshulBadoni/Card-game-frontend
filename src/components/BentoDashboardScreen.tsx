import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  PackageOpen,
  ShieldAlert,
  Target,
  Users,
  X,
} from "lucide-react";
import { api, DailyContractItem, PackItem } from "../api/client";
import type {
  ActiveScreen,
  ClubEvent,
  DailyReward,
  LeaderboardEntry,
  Performer,
  UserProfile,
} from "../types/game";
import { resolveMediaUrl } from "../utils/mediaUrl";
import { DailyContractsPanel } from "./DailyContractsPanel";
import { GameCard } from "./GameCard";
import { ConfettiCelebration } from "./ConfettiCelebration";
import { ClaimedRewardPayload, RewardClaimModal } from "./RewardClaimModal";
import { playLevelUpChime } from "../utils/feedback";
import { BENTO_SETTINGS_EVENT, loadBentoSettings } from "../utils/bentoSettings";

function useCountUp(target: number, focusTick: number, durationMs = 650): number {
  const [val, setVal] = useState(target);
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVal(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(target * eased));
      if (p < 1) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [target, focusTick, durationMs]);
  return val;
}

const BENTO_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_12px),calc(100%_-_12px)_100%,0_100%)]";
const BTN_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";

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
  dailyStreak?: number;
  lastDailyClaimDate?: string;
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
  leaderboard = [],
  playerName = "Player",
  level = 1,
  userXpPct = 0,
  packPityCounter = 0,
  userEnergy: _userEnergy = 100,
  userMaxEnergy: _userMaxEnergy = 100,
  winStreak = 0,
  dailyStreak = 0,
  lastDailyClaimDate,
  lobbyAvatarUrl: _lobbyAvatarUrl,
  onUserUpdated,
  onNavigate,
  onOpenPvp,
  colorMode = "dark",
  onToggleColorMode: _onToggleColorMode,
  seasonVillainUrl,
  seasonVillainName,
}) => {
  const isLight = colorMode === "light";
  const [contractsOpen, setContractsOpen] = useState(false);
  const [claimingDaily, setClaimingDaily] = useState(false);
  const [justClaimedDaily, setJustClaimedDaily] = useState(false);
  const [claimableList, setClaimableList] = useState<DailyContractItem[]>([]);
  const [claimingTaskId, setClaimingTaskId] = useState<string | null>(null);
  const [rewardsExpanded, setRewardsExpanded] = useState(false);
  const [claimingAllTasks, setClaimingAllTasks] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [claimedModal, setClaimedModal] = useState<ClaimedRewardPayload | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [bentoBgMode, setBentoBgMode] = useState<"blur" | "gradient" | "solid">(
    () => loadBentoSettings().bgMode
  );
  const [bentoBgColor, setBentoBgColor] = useState<string>(
    () => loadBentoSettings().bgColor
  );
  const [bentoGradC1, setBentoGradC1] = useState<string>(
    () => loadBentoSettings().gradientColor1
  );
  const [bentoGradC2, setBentoGradC2] = useState<string>(
    () => loadBentoSettings().gradientColor2
  );
  const [bentoGradDir, setBentoGradDir] = useState<"bottom" | "diagonal">(
    () => loadBentoSettings().gradientDir
  );
  const [bentoBlurPct, setBentoBlurPct] = useState<number>(
    () => loadBentoSettings().blurPct
  );
  const [bentoHeroMode, setBentoHeroMode] = useState<"cards" | "full_image">(
    () => loadBentoSettings().heroMode
  );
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
  const [recentBattles, setRecentBattles] = useState<
    {
      id: string;
      kind: "pve" | "pvp";
      mode: string;
      opponentName: string;
      result: "win" | "loss" | "draw";
      playerScore: number;
      opponentScore: number;
      ratingDelta: number;
      date: string;
    }[]
  >([]);
  const [weeklyRatingDelta, setWeeklyRatingDelta] = useState<number | null>(null);
  const [nextTournament, setNextTournament] = useState<{
    id: string;
    name: string;
    status: string;
    startsAt?: string;
    prizePoolCoins?: number;
    prizePoolShards?: number;
  } | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  const mainRef = useRef<HTMLElement | null>(null);
  const existingSheetRef = useRef<HTMLDivElement | null>(null);
  const clubSheetRef = useRef<HTMLDivElement | null>(null);
  const [existingStickyTop, setExistingStickyTop] = useState(0);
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
    return sorted.slice(0, 16);
  }, [cards, ownedSet]);

  const dealCount = topDealCards.length;
  const loopCards = useMemo(
    () => (dealCount > 1 ? [...topDealCards, ...topDealCards, ...topDealCards] : topDealCards),
    [dealCount, topDealCards]
  );
  const [virtualIndex, setVirtualIndex] = useState(0);
  const [isAutoSliding, setIsAutoSliding] = useState(false);
  const animScrollRafRef = useRef<number | null>(null);
  const isAnimatingScrollRef = useRef(false);
  const isInteractingRef = useRef(false);
  const settleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.dailyContracts.getToday().catch(() => null),
      api.marketplace.packs().catch(() => null),
      api.marketplace.packInventory().catch(() => null),
      api.progression.getSummary().catch(() => null),
      api.ranked.history(25).catch(() => null),
      api.tournaments.list().catch(() => null),
    ]).then(([contractsRes, packsRes, invRes, progRes, historyRes, tourneyRes]) => {
      if (cancelled) return;
      if (contractsRes) {
        const a = contractsRes.assignment;
        const list = a.contracts ?? [];
        const readyList = list.filter((c) => c.completed && !c.claimed);
        setClaimableList(readyList);
        const claimable = readyList.length;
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
      if (historyRes?.history) {
        setRecentBattles(historyRes.history.slice(0, 3));
        const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const delta = historyRes.history
          .filter((h) => new Date(h.date).getTime() >= weekAgoMs)
          .reduce((sum, h) => sum + (h.ratingDelta ?? 0), 0);
        setWeeklyRatingDelta(delta);
      }
      if (tourneyRes?.tournaments && tourneyRes.tournaments.length > 0) {
        const activeOrOpen =
          tourneyRes.tournaments.find((t) => t.status === "active" || t.status === "registration") ??
          tourneyRes.tournaments[0];
        if (activeOrOpen) {
          setNextTournament({
            id: String(activeOrOpen.id ?? activeOrOpen._id ?? ""),
            name: String(activeOrOpen.name ?? "Weekly Cup"),
            status: String(activeOrOpen.status ?? "upcoming"),
            startsAt: activeOrOpen.startsAt,
            prizePoolCoins: activeOrOpen.prizePoolCoins,
            prizePoolShards: activeOrOpen.prizePoolShards,
          });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [contractsOpen]);

  const recenterLoop = useCallback(
    (vIdx: number) => {
      if (dealCount <= 1) return;
      const container = sliderRef.current;
      if (!container) return;
      if (vIdx >= dealCount && vIdx < dealCount * 2) return;
      const wrapped = ((vIdx % dealCount) + dealCount) % dealCount;
      const targetVIdx = dealCount + wrapped;
      const currentEl = cardRefs.current[vIdx];
      const targetEl = cardRefs.current[targetVIdx];
      if (currentEl && targetEl) {
        container.scrollLeft += targetEl.offsetLeft - currentEl.offsetLeft;
      } else if (targetEl) {
        container.scrollLeft = Math.max(
          0,
          targetEl.offsetLeft - (container.clientWidth - targetEl.offsetWidth) / 2
        );
      }
      setVirtualIndex(targetVIdx);
    },
    [dealCount]
  );

  // Initialize carousel at the middle copy so both left & right are circular
  useEffect(() => {
    if (dealCount <= 1 || bentoHeroMode !== "cards") return;
    const raf = window.requestAnimationFrame(() => {
      const container = sliderRef.current;
      const midIdx = dealCount;
      const el = cardRefs.current[midIdx];
      if (container && el) {
        container.scrollLeft = Math.max(
          0,
          el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2
        );
        setVirtualIndex(midIdx);
        setActiveIndex(0);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [bentoHeroMode, dealCount]);

  const handleSliderScroll = () => {
    const container = sliderRef.current;
    if (!container || loopCards.length === 0) return;
    const centerX = container.scrollLeft + container.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let idx = 0; idx < loopCards.length; idx++) {
      const el = cardRefs.current[idx];
      if (!el) continue;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(elCenter - centerX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    }
    const logicalIdx = dealCount > 0 ? bestIdx % dealCount : 0;
    if (bestIdx !== virtualIndex) setVirtualIndex(bestIdx);
    if (logicalIdx !== activeIndex) setActiveIndex(logicalIdx);

    if (!isAnimatingScrollRef.current && dealCount > 1) {
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => {
        if (dragStateRef.current.active || isAnimatingScrollRef.current) return;
        const bestEl = cardRefs.current[bestIdx];
        const diff = bestEl
          ? Math.abs(bestEl.offsetLeft + bestEl.offsetWidth / 2 - (container.scrollLeft + container.clientWidth / 2))
          : 0;
        if (diff > 6) {
          scrollToVirtual(bestIdx);
        } else {
          recenterLoop(bestIdx);
        }
      }, 130);
    }
  };

  const scrollToVirtual = useCallback(
    (targetVIdx: number) => {
      if (loopCards.length === 0) return;
      const clampedV = Math.max(0, Math.min(loopCards.length - 1, targetVIdx));
      const logicalIdx = dealCount > 0 ? clampedV % dealCount : 0;
      setVirtualIndex(clampedV);
      setActiveIndex(logicalIdx);

      const container = sliderRef.current;
      const el = cardRefs.current[clampedV];
      if (!container || !el) return;

      const targetLeft = Math.max(
        0,
        el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2
      );
      if (animScrollRafRef.current !== null) {
        window.cancelAnimationFrame(animScrollRafRef.current);
        animScrollRafRef.current = null;
      }

      const startLeft = container.scrollLeft;
      const delta = targetLeft - startLeft;
      if (Math.abs(delta) < 1) {
        recenterLoop(clampedV);
        return;
      }

      isAnimatingScrollRef.current = true;
      setIsAutoSliding(true);
      const duration = 520;
      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        container.scrollLeft = startLeft + delta * eased;
        if (t < 1) {
          animScrollRafRef.current = window.requestAnimationFrame(step);
        } else {
          animScrollRafRef.current = null;
          isAnimatingScrollRef.current = false;
          setIsAutoSliding(false);
          recenterLoop(clampedV);
        }
      };
      animScrollRafRef.current = window.requestAnimationFrame(step);
    },
    [dealCount, loopCards.length, recenterLoop]
  );

  const scrollToCard = useCallback(
    (idx: number) => {
      if (dealCount <= 0) return;
      const wrapped = ((idx % dealCount) + dealCount) % dealCount;
      if (dealCount === 1) {
        scrollToVirtual(0);
        return;
      }
      // Pick closest virtual copy relative to current virtualIndex
      const base = Math.floor(virtualIndex / dealCount) * dealCount;
      const candidates = [base + wrapped, base - dealCount + wrapped, base + dealCount + wrapped].filter(
        (c) => c >= 0 && c < loopCards.length
      );
      const best = candidates.reduce((a, b) =>
        Math.abs(b - virtualIndex) < Math.abs(a - virtualIndex) ? b : a
      );
      scrollToVirtual(best);
    },
    [dealCount, loopCards.length, scrollToVirtual, virtualIndex]
  );

  // Auto-advance top deals carousel forward automatically in a circular loop
  useEffect(() => {
    if (dealCount <= 1 || contractsOpen) return;
    const timer = window.setInterval(() => {
      if (dragStateRef.current.active || isInteractingRef.current || document.hidden) return;
      if (bentoHeroMode === "full_image") {
        setActiveIndex((prev) => (prev + 1) % dealCount);
      } else {
        scrollToVirtual(virtualIndex + 1);
      }
    }, 3800);
    return () => window.clearInterval(timer);
  }, [bentoHeroMode, contractsOpen, dealCount, scrollToVirtual, virtualIndex]);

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
      const bgEl = scrollAnimRefs.current[0];
      if (!container || !bgEl) return;
      // Uber-like background shrink & fade as sheet scrolls over the top cards
      const progress = Math.min(1, Math.max(0, container.scrollTop / 280));
      const scale = 1 - progress * 0.06;
      const opacity = 1 - progress * 0.45;
      bgEl.style.transform = `scale(${scale.toFixed(3)})`;
      bgEl.style.opacity = opacity.toFixed(3);

      // Second Bento layer (THE CLUB) slides over the pinned existing Bento section
      const existingEl = existingSheetRef.current;
      const clubEl = clubSheetRef.current;
      if (existingEl && clubEl) {
        const cRect = container.getBoundingClientRect();
        const clubRect = clubEl.getBoundingClientRect();
        const vh = cRect.height || container.clientHeight || 700;
        const overlapPx = cRect.bottom - clubRect.top;
        const clubProgress = Math.min(1, Math.max(0, overlapPx / (vh * 0.85)));
        const eScale = 1 - clubProgress * 0.07;
        const eBrightness = 1 - clubProgress * 0.45;
        existingEl.style.transform = `scale(${eScale.toFixed(3)})`;
        existingEl.style.filter = `brightness(${eBrightness.toFixed(3)})`;
      }
    });
  }, []);

  const handleClaimTask = async (task: DailyContractItem) => {
    if (claimingTaskId) return;
    setClaimingTaskId(task.id);
    try {
      const res = await api.dailyContracts.claimContract(task.id);
      const list = res.assignment.contracts ?? [];
      setClaimableList(list.filter((c) => c.completed && !c.claimed));
      setCelebrate(true);
      playLevelUpChime();
      setClaimedModal({
        title: task.title,
        subtitle: "Daily Contract Complete",
        gold: res.reward.gold,
        exp: res.reward.exp,
      });
      onUserUpdated?.(
        res.user,
        `Claimed ${task.title}: +${res.reward.gold}G${
          res.reward.exp ? `, +${res.reward.exp} EXP` : ""
        }`
      );
    } catch {
      // Ignore if already claimed
    } finally {
      setClaimingTaskId(null);
    }
  };

  const handleClaimAllTasks = async () => {
    if (claimingAllTasks || claimableList.length === 0) return;
    setClaimingAllTasks(true);
    try {
      let latestUser = null;
      let totalGold = 0;
      let totalExp = 0;
      for (const task of claimableList) {
        const res = await api.dailyContracts.claimContract(task.id);
        latestUser = res.user;
        totalGold += res.reward.gold ?? 0;
        totalExp += res.reward.exp ?? 0;
      }
      setClaimableList([]);
      setRewardsExpanded(false);
      setCelebrate(true);
      playLevelUpChime();
      setClaimedModal({
        title: "All Contracts Claimed",
        subtitle: "Daily objectives reward bundle",
        gold: totalGold,
        exp: totalExp,
      });
      if (latestUser) {
        onUserUpdated?.(
          latestUser,
          `Claimed all rewards: +${totalGold}G${totalExp ? `, +${totalExp} EXP` : ""}`
        );
      }
    } finally {
      setClaimingAllTasks(false);
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const dailyClaimed = justClaimedDaily || lastDailyClaimDate === todayIso;

  const handleClaimDaily = async () => {
    if (claimingDaily || dailyClaimed) return;
    setClaimingDaily(true);
    try {
      const res = await api.users.claimDaily();
      setJustClaimedDaily(true);
      setCelebrate(true);
      playLevelUpChime();
      setClaimedModal({
        title: `Day ${Math.max(1, dailyStreak + 1)} Login`,
        subtitle: "Come back tomorrow for your next streak bonus",
        gold: res.rewardCoins,
        shards: res.rewardShards,
      });
      onUserUpdated?.(
        res.user,
        `Daily Reward Claimed: +${res.rewardCoins}G${
          res.rewardShards ? `, +${res.rewardShards} Shards` : ""
        }`
      );
    } catch {
      // Silently ignore if already claimed today
      setJustClaimedDaily(true);
    } finally {
      setClaimingDaily(false);
    }
  };

  useEffect(() => {
    const bump = () => setFocusTick((t) => t + 1);
    const onVis = () => {
      if (document.visibilityState === "visible") bump();
    };
    const syncBentoSettings = () => {
      const next = loadBentoSettings();
      setBentoBgMode(next.bgMode);
      setBentoBgColor(next.bgColor);
      setBentoGradC1(next.gradientColor1);
      setBentoGradC2(next.gradientColor2);
      setBentoGradDir(next.gradientDir);
      setBentoBlurPct(next.blurPct);
      setBentoHeroMode(next.heroMode);
    };
    const updateStickyTop = () => {
      const c = mainRef.current;
      const e = existingSheetRef.current;
      if (!c || !e) return;
      setExistingStickyTop(Math.min(0, Math.floor(c.clientHeight - e.offsetHeight)));
    };
    updateStickyTop();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateStickyTop)
        : null;
    if (ro) {
      if (mainRef.current) ro.observe(mainRef.current);
      if (existingSheetRef.current) ro.observe(existingSheetRef.current);
    }
    window.addEventListener("focus", bump);
    window.addEventListener("resize", updateStickyTop);
    window.addEventListener(BENTO_SETTINGS_EVENT, syncBentoSettings);
    window.addEventListener("storage", syncBentoSettings);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      ro?.disconnect();
      window.removeEventListener("focus", bump);
      window.removeEventListener("resize", updateStickyTop);
      window.removeEventListener(BENTO_SETTINGS_EVENT, syncBentoSettings);
      window.removeEventListener("storage", syncBentoSettings);
      document.removeEventListener("visibilitychange", onVis);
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

  const animVaultRating = useCountUp(vaultRating, focusTick);
  const animOwnedCount = useCountUp(ownedCards.length, focusTick);
  const animLevel = useCountUp(level, focusTick);
  const animXp = useCountUp(clampedXp, focusTick);
  const animPity = useCountUp(packPityCounter, focusTick);
  const animDoneContracts = useCountUp(doneContracts, focusTick);

  return (
    <main
      ref={mainRef}
      onScroll={handleMainScroll}
      className={`min-h-0 flex-1 overflow-y-auto touch-pan-y lg:-mt-16 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-8 font-['Space_Grotesk','Plus_Jakarta_Sans',sans-serif] transition-colors duration-200 ${
        isLight
          ? "bg-[#F4F5F7] text-[#181B20]"
          : "bg-[#000000] text-[#E4E6ED]"
      }`}
    >
      <style>{`
        @keyframes bentoFadeUp {
          from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.985); }
          to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes bentoGradientMove {
          0% { background-position: 0% 0%; }
          25% { background-position: 100% 25%; }
          50% { background-position: 85% 100%; }
          75% { background-position: 15% 80%; }
          100% { background-position: 0% 0%; }
        }
        @keyframes cardFocusPop {
          0% { transform: scale(0.94); }
          60% { transform: scale(1.025); }
          100% { transform: scale(1); }
        }
        .bento-enter {
          animation: bentoFadeUp 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .card-focus-pop {
          animation: cardFocusPop 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .bento-gradient-move {
          background-size: 280% 280% !important;
          animation: bentoGradientMove 9s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .bento-enter, .bento-gradient-move, .card-focus-pop { animation: none !important; }
        }
      `}</style>
      <div className="mx-auto w-full max-w-md sm:max-w-2xl lg:max-w-[1360px]">
        {/* ── 1. STACKED CARD DECK STICKY BACKGROUND WITH BOTTOM-BLACK 2D GEMINI MOVING GRADIENT ── */}
        <section
          ref={(el) => {
            scrollAnimRefs.current[0] = el;
          }}
          style={{
            backgroundColor: isLight ? "#E2E8F0" : "#000000",
          }}
          className="sticky top-0 z-0 h-[572px] w-full overflow-hidden pt-[env(safe-area-inset-top)] lg:pt-14 transition-[transform,opacity] duration-100 ease-out will-change-transform origin-top sm:h-[612px]"
        >
          {/* Top stage backdrop: Full Image mode, Blurred Card mode, or Moving Gradient mode */}
          {bentoHeroMode === "full_image" && topDealCards[activeIndex]?.portraitUrl ? (
            <>
              <img
                key={`hero-${topDealCards[activeIndex].id}`}
                src={topDealCards[activeIndex].portraitUrl}
                alt={topDealCards[activeIndex].name}
                referrerPolicy="no-referrer"
                onClick={() => onNavigate("shop")}
                className="absolute inset-0 h-full w-full object-cover object-top transition-all duration-500 cursor-pointer"
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${
                  isLight
                    ? "from-[#F4F5F7]/85 via-transparent to-transparent"
                    : "from-black/75 via-black/15 to-transparent"
                }`}
              />
              <div className="pointer-events-none absolute bottom-16 left-5 right-5 z-20 flex items-end justify-between gap-3">
                <div>
                  <span
                    style={{ color: isLight ? "#9A4500" : "#F3C552" }}
                    className="text-[10px] font-black uppercase tracking-[0.2em]"
                  >
                    {topDealCards[activeIndex].rarity} · {topDealCards[activeIndex].overall} OVR
                  </span>
                  <h2
                    style={{ color: isLight ? "#181B20" : "#FFFFFF" }}
                    className="font-display text-2xl font-black italic uppercase leading-tight"
                  >
                    {topDealCards[activeIndex].name}
                  </h2>
                </div>
                {topDealCards.length > 1 && (
                  <div className="pointer-events-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveIndex((i) => (i - 1 + dealCount) % dealCount)}
                      aria-label="Previous featured card"
                      style={{ backgroundColor: "rgba(0,0,0,0.68)", color: "#FFFFFF" }}
                      className="grid h-8 w-8 place-items-center rounded-full backdrop-blur-md cursor-pointer"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveIndex((i) => (i + 1) % dealCount)}
                      aria-label="Next featured card"
                      style={{ backgroundColor: "rgba(0,0,0,0.68)", color: "#FFFFFF" }}
                      className="grid h-8 w-8 place-items-center rounded-full backdrop-blur-md cursor-pointer"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : bentoBgMode === "blur" && topDealCards[activeIndex]?.portraitUrl ? (
            <>
              <img
                key={topDealCards[activeIndex].id}
                src={topDealCards[activeIndex].portraitUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                style={{
                  filter: `blur(${((bentoBlurPct / 100) * 18).toFixed(1)}px) saturate(1.25)`,
                }}
                className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center transition-all duration-500"
              />
              <div
                aria-hidden="true"
                style={{
                  backgroundColor: isLight
                    ? "rgba(244,245,247,0.32)"
                    : "rgba(0,0,0,0.42)",
                }}
                className="pointer-events-none absolute inset-0"
              />
            </>
          ) : bentoBgMode === "solid" ? (
            <div
              aria-hidden="true"
              style={{ backgroundColor: bentoBgColor }}
              className="pointer-events-none absolute inset-0 transition-colors duration-300"
            />
          ) : (
            <div
              aria-hidden="true"
              style={{
                backgroundImage:
                  bentoGradDir === "bottom"
                    ? `linear-gradient(to top, ${bentoGradC1} 0%, ${bentoGradC2} 50%, ${bentoGradC1} 100%)`
                    : `linear-gradient(125deg, ${bentoGradC1} 0%, ${bentoGradC2} 50%, ${bentoGradC1} 100%)`,
                opacity: isLight ? 0.58 : 0.78,
              }}
              className="bento-gradient-move pointer-events-none absolute inset-0"
            />
          )}
          {/* Static bottom anchor fade (AMOLED black at bottom in dark, sheet tone in light) */}
          <div
            aria-hidden="true"
            style={{
              background: isLight
                ? "linear-gradient(to top, #F4F5F7 0%, #F4F5F7 18%, rgba(244,245,247,0) 62%)"
                : "linear-gradient(to top, #000000 0%, #000000 22%, rgba(0,0,0,0) 65%)",
            }}
            className="pointer-events-none absolute inset-0"
          />
          {bentoHeroMode === "full_image" ? null : topDealCards.length === 0 ? (
            <div className="grid h-full w-full place-items-center text-xs text-zinc-400">
              No collectible offers available.
            </div>
          ) : (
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
                isInteractingRef.current = false;
              }}
              onPointerEnter={() => {
                isInteractingRef.current = true;
              }}
              onPointerLeave={() => {
                isInteractingRef.current = false;
              }}
              onTouchStart={() => {
                isInteractingRef.current = true;
              }}
              onTouchEnd={() => {
                isInteractingRef.current = false;
              }}
              className={`keep-card-dark relative z-10 flex h-full w-full items-start gap-0.5 overflow-x-auto px-[16%] pb-12 pt-3 cursor-grab active:cursor-grabbing sm:gap-1 sm:px-[28%] lg:px-[35%] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                isAutoSliding ? "snap-none" : "snap-x snap-proximity"
              }`}
            >
              {loopCards.map((card, vIdx) => {
                const dist = Math.abs(vIdx - virtualIndex);
                const stackCls =
                  dist === 0
                    ? "z-20 scale-100 opacity-100 translate-y-0 card-focus-pop"
                    : dist === 1
                    ? "z-10 scale-[0.86] opacity-80 translate-y-3 -mx-3 sm:-mx-4"
                    : "z-0 scale-[0.76] opacity-45 translate-y-5 -mx-4 sm:-mx-5";
                return (
                  <div
                    key={`${card.id}-${vIdx}`}
                    ref={(el) => {
                      cardRefs.current[vIdx] = el;
                    }}
                    className={`relative shrink-0 snap-center transition-all duration-300 ease-out ${stackCls}`}
                  >
                    <div className="h-[468px] w-[298px] sm:h-[500px] sm:w-[322px] select-none">
                      <GameCard
                        card={card}
                        onClick={() => {
                          if (vIdx === virtualIndex) {
                            onNavigate("shop");
                          } else {
                            scrollToVirtual(vIdx);
                          }
                        }}
                        className="!h-full !w-full !min-h-0 !max-h-none !min-w-0 !max-w-full shadow-[0_18px_40px_rgba(0,0,0,0.5)]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Minimal floating top-right HUD */}
          <div className="pointer-events-none absolute right-4 top-3 z-20 flex items-center justify-end sm:right-6">
            <div className="pointer-events-auto flex items-center gap-1.5">
              {topDealCards.length > 1 && (
                <div className="hidden sm:flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      bentoHeroMode === "full_image"
                        ? setActiveIndex((i) => (i - 1 + dealCount) % dealCount)
                        : scrollToVirtual(virtualIndex - 1)
                    }
                    aria-label="Previous card"
                    style={{ backgroundColor: "rgba(0,0,0,0.68)", color: "#FFFFFF" }}
                    className="grid h-8 w-8 place-items-center rounded-full backdrop-blur-md cursor-pointer"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      bentoHeroMode === "full_image"
                        ? setActiveIndex((i) => (i + 1) % dealCount)
                        : scrollToVirtual(virtualIndex + 1)
                    }
                    aria-label="Next card"
                    style={{ backgroundColor: "rgba(0,0,0,0.68)", color: "#FFFFFF" }}
                    className="grid h-8 w-8 place-items-center rounded-full backdrop-blur-md cursor-pointer"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Focused card quick-status pill + Pagination dots */}
          {bentoHeroMode === "cards" && topDealCards[activeIndex] && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[66px] z-20 flex justify-center px-4">
              <span
                style={{ backgroundColor: "rgba(0,0,0,0.72)", color: "#FFFFFF" }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md"
              >
                {ownedSet.has(topDealCards[activeIndex].id) ? (
                  <>
                    <span className="text-emerald-400">Owned</span>
                    <span>· Lv.{topDealCards[activeIndex].cardLevel ?? 1}</span>
                    <span className="text-zinc-400">· Hold 3D</span>
                  </>
                ) : (
                  <>
                    <span className="text-[#F3C552]">
                      {topDealCards[activeIndex].price.toLocaleString()}G
                    </span>
                    <span>· Tap Buy</span>
                    <span className="text-zinc-400">· Hold 3D</span>
                  </>
                )}
              </span>
            </div>
          )}

          {/* Pagination dots */}
          {topDealCards.length > 1 && (
            <div className="pointer-events-auto absolute inset-x-0 bottom-12 z-20 flex items-center justify-center gap-1.5">
              {topDealCards.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => scrollToCard(idx)}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex
                      ? "w-5 bg-[#F3C552]"
                      : isLight
                      ? "w-1.5 bg-black/25"
                      : "w-1.5 bg-white/35"
                  }`}
                />
              ))}
            </div>
          )}
        </section>

        {/* ── 2. SLIDING BENTO SHEET (HARD CHAMFERED TOP MATCHING BENTO CARDS) ── */}
        <div
          ref={existingSheetRef}
          style={{
            top: `${existingStickyTop}px`,
            backgroundColor: isLight ? "#F4F5F7" : "#000000",
            color: isLight ? "#141619" : "#F3F4F6",
          }}
          className="sticky z-10 -mt-9 [clip-path:polygon(18px_0,calc(100%_-_18px)_0,100%_18px,100%_100%,0_100%,0_18px)] px-3.5 pt-2.5 pb-16 shadow-[0_-14px_40px_rgba(0,0,0,0.55)] transition-[transform,filter] duration-100 ease-out will-change-transform origin-center lg:px-6 lg:pt-4 lg:pb-20"
        >
          {/* Sheet handle */}
          <div className="mb-2 flex justify-center lg:hidden" aria-hidden="true">
            <span
              style={{
                backgroundColor: isLight ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.22)",
              }}
              className="h-1 w-10 rounded-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-12 lg:gap-3.5">
            {/* COMPLETED TASKS READY TO CLAIM (COMPACT COMBINED BAR + EXPANDABLE DETAILS) */}
            {claimableList.length > 0 && (
              <div
                style={{
                  backgroundColor: isLight ? "#DCFCE7" : "#0B2414",
                  color: isLight ? "#052E16" : "#DCFCE7",
                  border: isLight ? "1px solid #86EFAC" : "1px solid rgba(74,222,128,0.35)",
                }}
                className={`bento-enter col-span-2 lg:col-span-12 ${BENTO_CUT}`}
              >
                <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => setRewardsExpanded((v) => !v)}
                    aria-expanded={rewardsExpanded}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      style={{ backgroundColor: "#16A34A", color: "#FFFFFF" }}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
                    >
                      <Check size={15} strokeWidth={3} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-black leading-tight">
                        {claimableList.length}{" "}
                        {claimableList.length === 1 ? "Reward Ready" : "Rewards Ready"}
                      </div>
                      <div
                        style={{ color: isLight ? "#15803D" : "#4ADE80" }}
                        className="text-xs font-semibold truncate"
                      >
                        {rewardsExpanded ? "Tap to collapse details" : "Tap to view rewards"}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={claimingAllTasks}
                    onClick={() => void handleClaimAllTasks()}
                    style={{ backgroundColor: "#16A34A", color: "#FFFFFF" }}
                    className={`inline-flex h-8 shrink-0 items-center gap-1 px-3 text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-60 ${BTN_CUT}`}
                  >
                    {claimingAllTasks ? "Claiming…" : "Claim All"}
                  </button>
                </div>

                {rewardsExpanded && (
                  <div
                    style={{
                      borderTop: isLight
                        ? "1px solid rgba(22,163,74,0.22)"
                        : "1px solid rgba(74,222,128,0.2)",
                    }}
                    className="divide-y divide-emerald-500/15 px-3.5 py-1.5"
                  >
                    {claimableList.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-2 py-1.5 text-xs"
                      >
                        <span className="min-w-0 truncate font-bold">
                          {task.title} (+{task.reward.gold}G
                          {task.reward.exp ? ` · +${task.reward.exp} EXP` : ""})
                        </span>
                        <button
                          type="button"
                          disabled={claimingTaskId === task.id || claimingAllTasks}
                          onClick={() => void handleClaimTask(task)}
                          style={{ backgroundColor: "#16A34A", color: "#FFFFFF" }}
                          className="shrink-0 px-2.5 py-1 text-[11px] font-black uppercase cursor-pointer disabled:opacity-60"
                        >
                          {claimingTaskId === task.id ? "…" : "Claim"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* DAILY LOGIN REWARD — Compact single-row when claimed */}
            {dailyClaimed ? (
              <div
                style={{
                  backgroundColor: isLight ? "#ECE6D8" : "#1D1A14",
                  color: isLight ? "#4A453B" : "#D6CBB8",
                }}
                className={`col-span-2 lg:col-span-12 flex items-center justify-between gap-3 px-3.5 py-2 ${BENTO_CUT}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src="/assets/icons/gold.png"
                    alt=""
                    className="h-5 w-5 shrink-0 object-contain opacity-80"
                  />
                  <span className="truncate text-xs font-bold">
                    Daily Login · Day {Math.max(1, dailyStreak)} Claimed
                  </span>
                </div>
                <span
                  style={{
                    backgroundColor: isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.08)",
                  }}
                  className={`inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[11px] font-black uppercase ${BTN_CUT}`}
                >
                  <Check size={12} strokeWidth={3} />
                  <span>Done</span>
                </span>
              </div>
            ) : (
            <button
              type="button"
              disabled={claimingDaily}
              onClick={() => void handleClaimDaily()}
              style={{
                animationDelay: "40ms",
                backgroundColor: isLight ? "#F6C86E" : "#4D3800",
                color: isLight ? "#261900" : "#FFDF9E",
              }}
              className={`bento-enter col-span-2 flex items-center justify-between gap-3 p-3.5 text-left lg:col-span-12 transition-transform duration-150 cursor-pointer hover:brightness-[1.03] active:scale-[0.99] ${BENTO_CUT}`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  style={{
                    backgroundColor: dailyClaimed
                      ? isLight
                        ? "rgba(0,0,0,0.08)"
                        : "rgba(255,255,255,0.08)"
                      : isLight
                      ? "#614000"
                      : "#FFDF9E",
                    color: dailyClaimed
                      ? "inherit"
                      : isLight
                      ? "#FFFFFF"
                      : "#261900",
                  }}
                  className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl overflow-hidden"
                >
                  <img
                    src="/assets/icons/gold.png"
                    alt=""
                    className="h-7 w-7 object-contain"
                  />
                  {!dailyClaimed && (
                    <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#B3261E] ring-2 ring-[#FFDF9E] animate-pulse" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] opacity-85">
                    <span>
                      Daily Login · Day {dailyClaimed ? Math.max(1, dailyStreak) : dailyStreak + 1}
                    </span>
                    {!dailyClaimed && (
                      <span
                        style={{
                          backgroundColor: isLight ? "#614000" : "#FFDF9E",
                          color: isLight ? "#FFFFFF" : "#261900",
                        }}
                        className="rounded px-1.5 py-0.5 text-[9px] font-black"
                      >
                        Ready
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-base font-black">
                    {claimingDaily
                      ? "Claiming Reward…"
                      : dailyClaimed
                      ? "Today's Reward Claimed"
                      : "Claim Today's Gold & Shards"}
                  </div>
                </div>
              </div>
              <span
                style={{
                  backgroundColor: dailyClaimed
                    ? isLight
                      ? "rgba(0,0,0,0.08)"
                      : "rgba(255,255,255,0.08)"
                    : isLight
                    ? "#614000"
                    : "#FFDF9E",
                  color: dailyClaimed
                    ? "inherit"
                    : isLight
                    ? "#FFFFFF"
                    : "#261900",
                }}
                className={`inline-flex h-9 shrink-0 items-center gap-1 px-3.5 text-[11px] font-black uppercase tracking-wider ${BTN_CUT}`}
              >
                {dailyClaimed ? (
                  <>
                    <Check size={14} strokeWidth={3} />
                    <span>Done</span>
                  </>
                ) : (
                  <>
                    <span>Claim</span>
                    <ArrowUpRight size={14} />
                  </>
                )}
              </span>
            </button>
            )}

            {/* BATTLE CARD — Material 3 Sage-Emerald Gradient Container */}


            <section
              ref={(el) => (scrollAnimRefs.current[1] = el)}
              style={{ animationDelay: "90ms" }}
              className="col-span-2 lg:col-span-8"
            >
              <div className="flex gap-3 sm:gap-4">
                {/* ONLINE PVP */}
                <button
                  type="button"
                  onClick={() =>
                    onOpenPvp ? onOpenPvp() : onNavigate("battle")
                  }
                  className={`group relative flex-1 min-w-0 h-[300px] sm:h-[330px] overflow-hidden text-left transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] ${BENTO_CUT}`}
                  style={{
                    background: isLight ? "#C5E8E7" : "#123E46",
                    clipPath: BENTO_CUT,
                  }}
                >

                  {/* Content */}
                  <div className="relative z-10 flex h-full flex-col items-start p-4 sm:p-5">
                    <span
                      className="text-[10px] font-bold tracking-[0.18em] uppercase"
                      style={{ color: isLight ? "#246B69" : "#75D9D1" }}
                    >
                      Multiplayer
                    </span>

                    <h3
                      className="absolute left-32 top-[235px] -rotate-90 origin-top-left whitespace-nowrap text-[23px] sm:text-[27px] font-black leading-none tracking-[0.12em]"
                      style={{ color: isLight ? "#103D3B" : "#E2FFFC" }}
                    >
                      ONLINE PVP
                    </h3>

                    <p
                      className="mt-3 max-w-[120px] text-xs font-medium leading-relaxed"
                      style={{ color: isLight ? "#285B59" : "#B2D8D5" }}
                    >
                      Battle Live players.
                    </p>

                    <div className="mt-auto left-36 flex items-center gap-2">
                      <span
                        className="w-26 text-[11px] font-extrabold tracking-wider uppercase"
                        style={{ color: isLight ? "#103D3B" : "#FFFFFF" }}
                      >
                        {/*Play now*/}
                      </span>
                      <span
                        className="h-[2px] w-7 transition-all duration-200 group-hover:w-11"
                        style={{ background: isLight ? "#103D3B" : "#75D9D1" }}
                      />
                    </div>
                  </div>

                  {/* Character artwork */}
                  <img
                    src="/assets/temp/online.png"
                    alt=""
                    aria-hidden="true"
                    className="absolute right-[26%] bottom-0 h-[78%] w-[75%] object-contain object-bottom pointer-events-none select-none transition-transform duration-300 group-hover:scale-105"
                  />

                </button>

                {/* BOT RIVALS */}
                <button
                  type="button"
                  onClick={() => onNavigate("battle")}
                  className={`group relative flex-1 min-w-0 h-[300px] sm:h-[330px] overflow-hidden text-left transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] ${BENTO_CUT}`}
                  style={{
                    background: isLight ? "#DDD5F4" : "#302653",
                    clipPath: BENTO_CUT,
                  }}
                >
                  {/* Character artwork */}
                  <img
                    src="/assets/temp/bot.png"
                    alt=""
                    aria-hidden="true"
                    className="absolute right-[-12%] bottom-0 h-[78%] w-[75%] object-contain object-bottom pointer-events-none select-none transition-transform duration-300 group-hover:scale-105"
                  />

                  {/* Content */}
                  <div className="relative z-10 flex h-full flex-col items-start p-4 sm:p-5">
                    <span
                      className="text-[10px] font-bold tracking-[0.18em] uppercase"
                      style={{ color: isLight ? "#65518F" : "#C4A9FF" }}
                    >
                      Practice mode
                    </span>

                    <h3
                      className="absolute left-5 top-[235px] -rotate-90 origin-top-left whitespace-nowrap text-[23px] sm:text-[27px] font-black leading-none tracking-[0.12em]"
                      style={{ color: isLight ? "#352454" : "#F0E9FF" }}
                    >
                      BOT RIVALS
                    </h3>

                    <p
                      className="mt-3 max-w-[120px] text-xs font-medium leading-relaxed"
                      style={{ color: isLight ? "#594875" : "#C8BDE0" }}
                    >
                      Battle AI opponents.
                    </p>

                    <div className="mt-auto flex items-center gap-2">
                      {/*<span
                        className="text-[11px] font-extrabold tracking-wider uppercase"
                        style={{ color: isLight ? "#352454" : "#FFFFFF" }}
                      >
                        Play now
                      </span>*/}
                      <span
                        className="h-[2px] w-7 transition-all duration-200 group-hover:w-11"
                        style={{ background: isLight ? "#352454" : "#C4A9FF" }}
                      />
                    </div>
                  </div>
                </button>
              </div>
            </section>

            {/* SEASON EVENT — Material 3 Rose Container */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[2] = el;
              }}
              type="button"
              onClick={() => onNavigate("season")}
              style={{
                animationDelay: "140ms",
                backgroundColor: isLight ? "#FFDAD6" : "#4A1525",
                color: isLight ? "#410002" : "#FFFFFF",
              }}
              className={`bento-enter relative overflow-hidden col-span-2 flex min-h-[184px] items-center justify-between gap-3 p-4 lg:p-5 text-left lg:col-span-4 lg:min-h-[196px] cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985] ${BENTO_CUT}`}
            >
              {seasonVillainUrl && (
                <img
                  src={seasonVillainUrl}
                  alt={seasonVillainName ?? "Season Boss"}
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute bottom-0 left-1 h-[90%] w-[35%] select-none object-contain object-bottom"
                />
              )}
              <div className="relative z-10 ml-auto flex min-w-0 max-w-[58%] flex-col items-end text-right gap-1">
                {!seasonVillainUrl && (
                  <span
                    style={{
                      backgroundColor: isLight ? "#FFB4AB" : "#5C2830",
                      color: isLight ? "#410002" : "#FFDAD6",
                    }}
                    className="grid h-14 w-12 shrink-0 place-items-center rounded-xl"
                  >
                    <ShieldAlert size={20} />
                  </span>
                )}
                <div className="min-w-0 w-full">
                  <div
                    style={{ color: isLight ? "#93000A" : "#FFB4AB" }}
                    className="text-[10px] font-bold uppercase tracking-[0.14em]"
                  >
                    {featuredEvent
                      ? featuredEvent.timeLeft.toLowerCase().includes("left")
                        ? `Season · ${featuredEvent.timeLeft}`
                        : `Season · ${featuredEvent.timeLeft} left`
                      : "Season Event"}
                  </div>
                  <div
                    style={{ color: isLight ? "#410002" : "#FFFFFF" }}
                    className="mt-0.5 truncate text-base font-bold tracking-tight"
                  >
                    {seasonVillainName || featuredEvent?.title || "Active Season"}
                  </div>
                  <div
                    style={{ color: isLight ? "#7A272B" : "#F0B9C0" }}
                    className="mt-0.5 text-xs"
                  >
                    Challenge Season Boss
                  </div>
                </div>
              </div>
              <span
                style={{
                  backgroundColor: isLight ? "#93000A" : "#FFB4AB",
                  color: isLight ? "#FFFFFF" : "#410002",
                }}
                className="relative z-10 grid h-8 w-8 shrink-0 self-start place-items-center rounded-full"
              >
                <ArrowUpRight size={15} />
              </span>
            </button>

            {/* 1. PLAYER PROGRESSION — Full-width Feature Card */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[3] = el;
              }}
              type="button"
              onClick={() => onNavigate("profile")}
              style={{
                animationDelay: "190ms",
                backgroundColor: isLight ? "#FFFFFF" : "#171A23",
                borderColor: isLight ? "#DFE3EC" : "#282E3F",
                color: isLight ? "#14171F" : "#FFFFFF",
              }}
              className={`bento-enter relative overflow-hidden col-span-2 lg:col-span-6 flex min-h-[172px] flex-col justify-between gap-2.5 border p-4 lg:p-5 text-left cursor-pointer transition-transform duration-150 active:scale-[0.99] ${BENTO_CUT}`}
            >
              <img
                src="/assets/temp/359ab740-01b0-4fb3-9b4e-781f3d2642a4.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 h-[90%] w-[35%] select-none object-contain object-bottom"
              />
              <div className="relative z-10 flex max-w-[64%] items-start justify-between gap-2">
                <div className="min-w-0">
                  <div
                    style={{ color: isLight ? "#5B6475" : "#8E96A8" }}
                    className="text-[11px] font-bold uppercase tracking-[0.14em]"
                  >
                    Player Progression
                  </div>
                  <div className="mt-1 flex flex-col items-baseline gap-2.5">
                    <span
                      style={{ color: isLight ? "#14171F" : "#FFFFFF" }}
                      className="font-display text-[40px] font-black italic leading-none tracking-tight tabular-nums"
                    >
                      Lv.{animLevel}
                    </span>
                    <span
                      style={{ color: isLight ? "#3E4756" : "#C9CED9" }}
                      className="truncate text-base font-bold leading-none"
                    >
                      {playerName}
                    </span>
                  </div>
                </div>

                <span
                  style={{
                    backgroundColor: isLight ? "#EEF2F9" : "#1B202C",
                    borderColor: isLight ? "#D6DEEC" : "#2E3547",
                    color: isLight ? "#0B57D0" : "#A8C7FA",
                  }}
                  className="inline-flex shrink-0 items-center gap-1 border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                >
                  <img
                    src="/assets/icons/exp-icon.jpg"
                    alt=""
                    className="h-3.5 w-3.5 rounded-full object-cover"
                  />
                  {/*<span>{rankName || "Contender"}</span>*/}
                </span>
              </div>

              <div className="relative z-10 max-w-[64%]">
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                  <span style={{ color: isLight ? "#5B6475" : "#9AA2B2" }}>
                    Progress to Lv.{level + 1}
                  </span>
                  <span
                    style={{ color: isLight ? "#0B57D0" : "#A8C7FA" }}
                    className="font-black tabular-nums"
                  >
                    {animXp}% EXP
                  </span>
                </div>
                <div
                  style={{ backgroundColor: isLight ? "#E6EAF2" : "#222632" }}
                  className="h-3 w-full overflow-hidden rounded-sm"
                >
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${Math.max(2, clampedXp)}%`,
                      backgroundColor: isLight ? "#0B57D0" : "#A8C7FA",
                    }}
                  />
                </div>
              </div>
            </button>

            {/* 2. VAULT — Compact Purple-Toned Card */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[4] = el;
              }}
              type="button"
              onClick={() => onNavigate("collection")}
              style={{
                animationDelay: "240ms",
                backgroundColor: isLight ? "#E4D7FF" : "#2B1D42",
                borderColor: isLight ? "#C9B4F8" : "#432E66",
                color: isLight ? "#21005D" : "#FFFFFF",
              }}
              className={`bento-enter col-span-1 lg:col-span-3 flex flex-col justify-between gap-2.5 border p-4 lg:p-5 text-left cursor-pointer transition-transform duration-150 active:scale-[0.99] ${BENTO_CUT}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  style={{ color: isLight ? "#4F378B" : "#D0BCFF" }}
                  className="text-[11px] font-black uppercase tracking-[0.14em]"
                >
                  Vault
                </span>
                <span
                  style={{
                    backgroundColor: isLight ? "#D2BEFC" : "#33254B",
                    color: isLight ? "#21005D" : "#EADDFF",
                  }}
                  className="grid h-7 w-7 place-items-center rounded-md"
                >
                  <Archive size={15} />
                </span>
              </div>

              <div>
                <div
                  style={{ color: isLight ? "#21005D" : "#FFFFFF" }}
                  className="font-display text-[34px] font-black leading-none tracking-tight tabular-nums"
                >
                  {animOwnedCount}
                  <span
                    style={{ color: isLight ? "#6750A4" : "#B69DF8" }}
                    className="ml-0.5 text-base font-bold"
                  >
                    /{cards.length}
                  </span>
                </div>
                <div className="mt-2">
                  <div
                    style={{
                      backgroundColor: isLight ? "rgba(33,0,93,0.14)" : "rgba(208,188,255,0.18)",
                    }}
                    className="h-1.5 w-full overflow-hidden rounded-sm"
                  >
                    <div
                      className="h-full transition-all duration-500"
                      style={{
                        width: `${cards.length > 0 ? Math.max(3, Math.round((ownedCards.length / cards.length) * 100)) : 0}%`,
                        backgroundColor: isLight ? "#4F378B" : "#D0BCFF",
                      }}
                    />
                  </div>
                  <div
                    style={{ color: isLight ? "#4F378B" : "#D0BCFF" }}
                    className="mt-1 text-xs font-semibold tabular-nums"
                  >
                    {cards.length > 0
                      ? `${Math.round((ownedCards.length / cards.length) * 100)}% complete`
                      : "0% complete"}
                  </div>
                </div>
              </div>

              <span
                style={{ color: isLight ? "#21005D" : "#EADDFF" }}
                className="inline-flex items-center gap-1 text-xs font-bold"
              >
                <span>Open Vault</span>
                <ChevronRight size={14} />
              </span>
            </button>

            {/* 3. COMPETITIVE RANK — Compact Blue-Toned Card */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[5] = el;
              }}
              type="button"
              onClick={() => onNavigate("battle")}
              style={{
                animationDelay: "265ms",
                backgroundColor: isLight ? "#D1E2FC" : "#142642",
                borderColor: isLight ? "#ABC7F5" : "#233E6B",
                color: isLight ? "#041E49" : "#FFFFFF",
              }}
              className={`bento-enter col-span-1 lg:col-span-3 flex flex-col justify-between gap-2.5 border p-4 lg:p-5 text-left cursor-pointer transition-transform duration-150 active:scale-[0.99] ${BENTO_CUT}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  style={{ color: isLight ? "#0B57D0" : "#A8C7FA" }}
                  className="text-[11px] font-black uppercase tracking-[0.14em]"
                >
                  Rank
                </span>
                <img
                  src="/assets/icons/trophy-icon.jpg"
                  alt=""
                  className="h-7 w-7 rounded-md border border-white/10 object-cover"
                />
              </div>

              <div>
                <div className="flex items-baseline gap-1.5">
                  <span
                    style={{ color: isLight ? "#041E49" : "#FFFFFF" }}
                    className="font-display text-[34px] font-black leading-none tracking-tight tabular-nums"
                  >
                    {animVaultRating}
                  </span>
                  <span
                    style={{ color: isLight ? "#0B57D0" : "#A8C7FA" }}
                    className="text-xs font-black uppercase tracking-wider"
                  >
                    RTG
                  </span>
                </div>
                <div
                  style={{
                    backgroundColor: isLight ? "rgba(11,87,208,0.12)" : "rgba(168,199,250,0.12)",
                    color: isLight ? "#0B57D0" : "#A8C7FA",
                  }}
                  className="mt-2 inline-block max-w-full truncate px-2 py-0.5 text-xs font-bold"
                >
                  {rankName || "Contender"}
                </div>
              </div>

              <span
                style={{ color: isLight ? "#041E49" : "#D3E3FD" }}
                className="inline-flex items-center gap-1 text-xs font-bold"
              >
                <span>
                  {winStreak > 0 ? `${winStreak}W Streak` : "Ranked Arena"}
                </span>
                <ChevronRight size={14} />
              </span>
            </button>

            {/* 4. BOOSTER PACKS — Solid Gold Container */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[6] = el;
              }}
              type="button"
              onClick={() => onNavigate("shop")}
              style={{
                animationDelay: "290ms",
                backgroundColor: isLight ? "#E9C35C" : "#38290A",
                borderColor: isLight ? "#CFA53A" : "#594112",
                color: isLight ? "#241A00" : "#FFFFFF",
              }}
              className={`bento-enter col-span-1 lg:col-span-3 flex flex-col justify-between gap-2.5 border p-4 lg:p-5 text-left cursor-pointer transition-transform duration-150 active:scale-[0.99] ${BENTO_CUT}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <PackageOpen size={15} style={{ color: isLight ? "#241A00" : "#FFE08A" }} />
                  <span
                    style={{ color: isLight ? "#4A3600" : "#F6D57A" }}
                    className="text-[11px] font-black uppercase tracking-[0.14em]"
                  >
                    Packs
                  </span>
                </div>
                {heldPacksCount > 0 ? (
                  <span
                    style={{
                      backgroundColor: isLight ? "#241A00" : "#FFE08A",
                      color: isLight ? "#F6D57A" : "#241A00",
                    }}
                    className="px-2 py-0.5 text-[11px] font-black uppercase"
                  >
                    Open {heldPacksCount}
                  </span>
                ) : (
                  <img
                    src="/assets/packs/pack-epic.jpg"
                    alt=""
                    className="h-7 w-10 rounded-sm border border-amber-400/35 object-cover"
                  />
                )}
              </div>

              <div className="space-y-1">
                {packs.length > 0 ? (
                  packs.slice(0, 2).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs font-bold"
                    >
                      <span style={{ color: isLight ? "#3B2B00" : "#FFE08A" }}>
                        {p.tier}
                      </span>
                      <span
                        style={{ color: isLight ? "#241A00" : "#F6D57A" }}
                        className="tabular-nums font-black"
                      >
                        {p.price}G
                      </span>
                    </div>
                  ))
                ) : (
                  <div
                    style={{ color: isLight ? "#4A3600" : "#F6D57A" }}
                    className="text-xs font-bold"
                  >
                    Browse packs in Market
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span style={{ color: isLight ? "#4A3600" : "#F6D57A" }} className="font-bold">
                    Epic Pity
                  </span>
                  <span style={{ color: isLight ? "#241A00" : "#FFE08A" }} className="font-black tabular-nums">
                    {animPity}/{pityTarget}
                  </span>
                </div>
                <div
                  style={{
                    backgroundColor: isLight ? "rgba(36,26,0,0.18)" : "rgba(255,224,138,0.2)",
                  }}
                  className="h-2.5 w-full overflow-hidden rounded-sm"
                >
                  <div
                    style={{
                      width: `${Math.max(4, pityPct)}%`,
                      backgroundColor: isLight ? "#241A00" : "#FFE08A",
                    }}
                    className="h-full transition-all duration-500"
                  />
                </div>
              </div>
            </button>

            {/* 5. DAILY CONTRACTS — Solid Olive-Mint Container */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[7] = el;
              }}
              type="button"
              onClick={() => setContractsOpen(true)}
              style={{
                animationDelay: "340ms",
                backgroundColor: isLight ? "#C9E8AC" : "#172E15",
                borderColor: isLight ? "#A7CF82" : "#284D24",
                color: isLight ? "#122106" : "#FFFFFF",
              }}
              className={`bento-enter col-span-1 lg:col-span-3 flex flex-col justify-between gap-2.5 border p-4 lg:p-5 text-left cursor-pointer transition-transform duration-150 active:scale-[0.99] ${BENTO_CUT}`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Target size={15} style={{ color: isLight ? "#2A4714" : "#B8EA8F" }} />
                  <span
                    style={{ color: isLight ? "#2A4714" : "#B8EA8F" }}
                    className="text-[11px] font-black uppercase tracking-[0.12em]"
                  >
                    Contracts
                  </span>
                </div>
                {contractSummary && contractSummary.claimable > 0 ? (
                  <span
                    style={{
                      backgroundColor: isLight ? "#2A4714" : "#A7F394",
                      color: isLight ? "#FFFFFF" : "#0D1A0B",
                    }}
                    className="px-2 py-0.5 text-[11px] font-black uppercase"
                  >
                    {contractSummary.claimable} Ready
                  </span>
                ) : contractSummary ? (
                  <span
                    style={{ color: isLight ? "#354E1F" : "#97BD83" }}
                    className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold tabular-nums"
                  >
                    <Clock size={11} />
                    {contractSummary.resetIn}
                  </span>
                ) : null}
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    style={{ color: isLight ? "#122106" : "#FFFFFF" }}
                    className="text-sm font-black"
                  >
                    {contractSummary && contractSummary.claimable > 0
                      ? "Claim Reward"
                      : totalContracts > 0 && doneContracts >= totalContracts
                      ? "All Complete"
                      : "In Progress"}
                  </span>
                  <span
                    style={{ color: isLight ? "#2A4714" : "#A7F394" }}
                    className="text-sm font-black tabular-nums shrink-0"
                  >
                    {animDoneContracts}/{totalContracts || "—"}
                  </span>
                </div>
                <p
                  style={{ color: isLight ? "#2D4B16" : "#B5D4A6" }}
                  className="mt-1 line-clamp-2 text-xs leading-snug font-medium"
                >
                  {contractSummary?.nextTask || "Tap to view daily objectives"}
                </p>
              </div>

              <div
                style={{
                  backgroundColor: isLight ? "rgba(18,33,6,0.16)" : "rgba(167,243,148,0.18)",
                }}
                className="h-2.5 w-full overflow-hidden rounded-sm"
              >
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${Math.max(4, contractPct)}%`,
                    backgroundColor: isLight ? "#2A4714" : "#A7F394",
                  }}
                />
              </div>
            </button>

            {/* GANG MODE — Material 3 Deep Crimson Container */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[7] = el;
              }}
              type="button"
              onClick={() => onNavigate("gang")}
              style={{
                animationDelay: "390ms",
                backgroundColor: isLight ? "#F2C6CC" : "#3E141F",
                color: isLight ? "#3B0912" : "#FFFFFF",
              }}
              className={`bento-enter relative overflow-hidden col-span-2 flex min-h-[158px] flex-col justify-between p-4 lg:p-5 text-left lg:col-span-6 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985] ${BENTO_CUT}`}
            >
              <img
                src="/assets/temp/451710e2-f607-4433-bead-6907c17c49ff.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-1 h-[92%] w-[34%] select-none object-contain object-bottom"
              />
              <div className="relative z-10 flex max-w-[64%] items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Users size={15} style={{ color: isLight ? "#7A1626" : "#F2A0AC" }} />
                  <span
                    style={{ color: isLight ? "#7A1626" : "#F2A0AC" }}
                    className="text-[10px] font-black uppercase tracking-[0.14em]"
                  >
                    Gang Mode
                  </span>
                </div>
              </div>

              <div className="relative z-10 my-2 max-w-[64%] lg:my-2.5">
                <div
                  style={{ color: isLight ? "#3B0912" : "#FFFFFF" }}
                  className="text-base lg:text-lg font-black leading-tight"
                >
                  Gang Turf
                </div>
                <p
                  style={{ color: isLight ? "#6E1D2B" : "#E5B4BC" }}
                  className="mt-1 text-[11px] leading-snug"
                >
                  Squad up, raid rival districts &amp; earn turf rewards
                </p>
              </div>

              <span
                style={{ color: isLight ? "#7A1626" : "#F2A0AC" }}
                className="inline-flex items-center gap-1 text-xs font-bold"
              >
                <span>Enter Gang</span>
                <ChevronRight size={13} />
              </span>
            </button>

            {/* STORY MODE — Material 3 Deep Teal Container */}
            <button
              ref={(el) => {
                scrollAnimRefs.current[8] = el;
              }}
              type="button"
              onClick={() => onNavigate("stories")}
              style={{
                animationDelay: "440ms",
                backgroundColor: isLight ? "#B7E2DF" : "#0F3331",
                color: isLight ? "#062A28" : "#FFFFFF",
              }}
              className={`bento-enter relative overflow-hidden col-span-2 flex min-h-[158px] flex-col justify-between p-4 lg:p-5 text-left lg:col-span-6 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985] ${BENTO_CUT}`}
            >
              <img
                src="/assets/temp/fade90b8-5fe4-4e2c-ba44-75d6154c568a.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1 h-[92%] w-[34%] select-none object-contain object-bottom"
              />
              <div className="relative pb-64 z-10 ml-auto flex max-w-[64%] items-center justify-end gap-2 text-right">
                <div className="flex items-center gap-1.5">
                  <BookOpen size={15} style={{ color: isLight ? "#0F5B56" : "#80D9D2" }} />
                  <span
                    style={{ color: isLight ? "#0F5B56" : "#80D9D2" }}
                    className="text-[10px] font-black uppercase tracking-[0.14em]"
                  >
                    Story Mode
                  </span>
                </div>
              </div>

              <div className="relative z-10 ml-auto my-2 max-w-[64%] text-right lg:my-2.5">
                <div
                  style={{ color: isLight ? "#062A28" : "#FFFFFF" }}
                  className="text-base lg:text-lg font-black leading-tight"
                >
                  Campaign
                </div>
                <p
                  style={{ color: isLight ? "#144C48" : "#A2DBD6" }}
                  className="mt-1 text-[11px] leading-snug"
                >
                  Play story chapters &amp; unlock exclusive scenes
                </p>
              </div>

              <span
                style={{ color: isLight ? "#0F5B56" : "#80D9D2" }}
                className="relative z-10 ml-auto inline-flex items-center gap-1 text-xs font-bold"
              >
                <span>Play Story</span>
                <ChevronRight size={13} />
              </span>
            </button>
          </div>
        </div>

        {/* ── 3. SECOND BENTO LAYER — THE CLUB (COMPETITIVE & SOCIAL) ── */}
        {(() => {
          const topThree = leaderboard.slice(0, 3);
          const selfIdx = leaderboard.findIndex(
            (e) => e.isSelf || e.player.toLowerCase() === playerName.toLowerCase()
          );
          const selfEntry = selfIdx >= 0 ? leaderboard[selfIdx] : null;
          const prevEntry = selfIdx > 0 ? leaderboard[selfIdx - 1] : null;
          const nextEntry =
            selfIdx >= 0 && selfIdx + 1 < leaderboard.length ? leaderboard[selfIdx + 1] : null;
          const ratingGap =
            selfEntry && prevEntry ? Math.max(0, prevEntry.rating - selfEntry.rating) : null;

          const formatRelativeTime = (iso: string) => {
            const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
            const mins = Math.floor(diffMs / 60_000);
            if (mins < 1) return "Just now";
            if (mins < 60) return `${mins}m ago`;
            const hrs = Math.floor(mins / 60);
            if (hrs < 24) return `${hrs}h ago`;
            const days = Math.floor(hrs / 24);
            return `${days}d ago`;
          };

          const formatCountdown = (iso?: string) => {
            if (!iso) return "Scheduled";
            const diffMs = new Date(iso).getTime() - Date.now();
            if (diffMs <= 0) return "Live now";
            const days = Math.floor(diffMs / 86_400_000);
            const hrs = Math.floor((diffMs % 86_400_000) / 3_600_000);
            return days > 0 ? `${days}d ${hrs}h left` : `${hrs}h left`;
          };

          return (
            <section
              ref={clubSheetRef}
              aria-label="The Club"
              style={{
                backgroundColor: isLight ? "#ECEEF3" : "#050609",
                color: isLight ? "#141619" : "#F3F4F6",
              }}
              className="relative z-20 mt-6 [clip-path:polygon(18px_0,calc(100%_-_18px)_0,100%_18px,100%_100%,0_100%,0_18px)] px-3.5 pt-3.5 pb-24 shadow-[0_-20px_50px_rgba(0,0,0,0.7)] lg:px-6 lg:pt-5 lg:pb-14"
            >
              {/* Sheet handle + section header */}
              <div className="mb-3 flex flex-col items-center">
                <div
                  style={{
                    backgroundColor: isLight
                      ? "rgba(20,22,25,0.18)"
                      : "rgba(255,255,255,0.22)",
                  }}
                  className="mb-2.5 h-1 w-10 rounded-full"
                />
                <div className="flex w-full items-baseline justify-between">
                  <div>
                    <span
                      style={{ color: isLight ? "#4E5766" : "#8E96A8" }}
                      className="text-[10px] font-black uppercase tracking-[0.18em]"
                    >
                      Competitive Social Layer
                    </span>
                    <h2 className="font-display text-xl font-black uppercase italic tracking-tight">
                      The Club
                    </h2>
                  </div>
                  <span
                    style={{
                      backgroundColor: isLight ? "#DDE2EC" : "#151822",
                      color: isLight ? "#3E4756" : "#A8B0C2",
                    }}
                    className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${BTN_CUT}`}
                  >
                    Season Ladder
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-12 lg:gap-4">
                {/* A. GLOBAL LEADERBOARD — Full-Width Feature Tile (Deep Blue) */}
                <div
                  style={{
                    backgroundColor: isLight ? "#D1E2FC" : "#142642",
                    borderColor: isLight ? "#ABC7F5" : "#233E6B",
                    color: isLight ? "#041E49" : "#FFFFFF",
                  }}
                  className={`col-span-2 lg:col-span-12 flex flex-col gap-3 border p-4 lg:p-5 ${BENTO_CUT}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span
                        style={{ color: isLight ? "#0B57D0" : "#A8C7FA" }}
                        className="text-[10px] font-black uppercase tracking-[0.14em]"
                      >
                        Global Leaderboard
                      </span>
                      <div className="text-base font-black leading-tight">
                        Top Contenders
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLeaderboardOpen(true)}
                      style={{
                        backgroundColor: isLight ? "#0B57D0" : "#A8C7FA",
                        color: isLight ? "#FFFFFF" : "#041E49",
                      }}
                      className={`inline-flex h-8 shrink-0 items-center gap-1 px-3 text-[10px] font-black uppercase tracking-wider cursor-pointer hover:brightness-110 ${BTN_CUT}`}
                    >
                      <span>View Full</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </div>

                  {/* Top 3 Players */}
                  {topThree.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {topThree.map((entry, idx) => {
                        const avatarSrc = resolveMediaUrl(entry.avatarUrl);
                        const rankAccent =
                          idx === 0
                            ? "#F59E0B"
                            : idx === 1
                            ? "#CBD5E1"
                            : "#D97706";
                        return (
                          <div
                            key={`${entry.rank}-${entry.player}`}
                            style={{
                              backgroundColor: isLight
                                ? "rgba(255,255,255,0.72)"
                                : "rgba(0,0,0,0.34)",
                              borderColor: isLight
                                ? "rgba(11,87,208,0.18)"
                                : idx === 0
                                ? "rgba(245,158,11,0.4)"
                                : "rgba(168,199,250,0.16)",
                            }}
                            className={`flex flex-col gap-2 border p-2.5 ${BTN_CUT}`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                style={{
                                  backgroundColor: rankAccent,
                                  color: "#090B10",
                                }}
                                className="px-1.5 py-0.5 text-[10px] font-black tabular-nums"
                              >
                                #{entry.rank}
                              </span>
                              <span className="font-display text-sm font-black italic tabular-nums">
                                {entry.rating}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 min-w-0">
                              {avatarSrc ? (
                                <img
                                  src={avatarSrc}
                                  alt={entry.player}
                                  className="h-8 w-8 shrink-0 rounded-full object-cover border border-white/20"
                                />
                              ) : (
                                <span
                                  style={{
                                    backgroundColor: isLight ? "#0B57D0" : "#25467A",
                                    color: "#FFFFFF",
                                  }}
                                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black"
                                >
                                  {entry.player.slice(0, 1).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold leading-tight">
                                  {entry.player}
                                </div>
                                {typeof entry.wins === "number" && (
                                  <div className="text-[10px] opacity-65 tabular-nums">
                                    {entry.wins}W
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      style={{
                        backgroundColor: isLight
                          ? "rgba(255,255,255,0.5)"
                          : "rgba(0,0,0,0.22)",
                      }}
                      className="p-3 text-xs font-medium opacity-80"
                    >
                      Leaderboard rankings are currently unavailable.
                    </div>
                  )}

                  {/* Current User Position & Neighbors */}
                  <div
                    style={{
                      backgroundColor: isLight
                        ? "rgba(11,87,208,0.1)"
                        : "rgba(0,0,0,0.32)",
                      borderColor: isLight
                        ? "rgba(11,87,208,0.2)"
                        : "rgba(168,199,250,0.16)",
                    }}
                    className="flex flex-wrap items-center justify-between gap-2 border px-3 py-2.5"
                  >
                    {selfEntry ? (
                      <>
                        <div className="flex items-center gap-3">
                          <span className="font-display text-xl font-black italic tabular-nums">
                            #{selfEntry.rank}
                          </span>
                          <div>
                            <div className="text-xs font-black">
                              {selfEntry.player} · {selfEntry.rating} RTG
                            </div>
                            <div
                              style={{ color: isLight ? "#1D4ED8" : "#A8C7FA" }}
                              className="text-[11px] font-semibold"
                            >
                              {weeklyRatingDelta !== null
                                ? `${weeklyRatingDelta >= 0 ? "+" : ""}${weeklyRatingDelta} RTG this week`
                                : "Active ranked standing"}
                              {ratingGap !== null && prevEntry
                                ? ` · ${ratingGap} RTG behind #${prevEntry.rank}`
                                : ""}
                            </div>
                          </div>
                        </div>
                        {(prevEntry || nextEntry) && (
                          <div
                            style={{ color: isLight ? "#244785" : "#C4D9FC" }}
                            className="flex items-center gap-2 text-[10px] font-bold tabular-nums"
                          >
                            {prevEntry && <span>Above: #{prevEntry.rank} ({prevEntry.rating})</span>}
                            {nextEntry && <span>Below: #{nextEntry.rank} ({nextEntry.rating})</span>}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-xs font-semibold opacity-85">
                        Your global rank is unavailable — complete ranked matches to place on the ladder.
                      </div>
                    )}
                  </div>
                </div>

                {/* B. YOUR RIVALS — Compact Tile (Muted Crimson/Brown) */}
                <div
                  style={{
                    backgroundColor: isLight ? "#F5D5D8" : "#3D1C22",
                    borderColor: isLight ? "#E2AEB3" : "#5D2A33",
                    color: isLight ? "#3B0912" : "#FFFFFF",
                  }}
                  className={`col-span-1 lg:col-span-6 flex flex-col justify-between gap-3 border p-4 ${BENTO_CUT}`}
                >
                  <div>
                    <span
                      style={{ color: isLight ? "#8C1D2E" : "#F2A0AC" }}
                      className="text-[10px] font-black uppercase tracking-[0.14em]"
                    >
                      Your Rivals
                    </span>
                    <div className="mt-1 text-sm font-black leading-tight">
                      No Rivals Tracked
                    </div>
                    <p
                      style={{ color: isLight ? "#6E1D2B" : "#E5B4BC" }}
                      className="mt-1 text-[11px] leading-snug"
                    >
                      Challenge live players in Online PvP to establish head-to-head rivalries.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => (onOpenPvp ? onOpenPvp() : onNavigate("battle"))}
                    style={{
                      backgroundColor: isLight ? "#8C1D2E" : "#F2A0AC",
                      color: isLight ? "#FFFFFF" : "#3B0912",
                    }}
                    className={`inline-flex h-8 w-full items-center justify-center gap-1 px-2.5 text-[10px] font-black uppercase tracking-wider cursor-pointer hover:brightness-110 ${BTN_CUT}`}
                  >
                    <span>Discover Opponents</span>
                    <ChevronRight size={13} />
                  </button>
                </div>

                {/* C. WEEKLY CUP — Compact Tile (Deep Violet) */}
                <div
                  style={{
                    backgroundColor: isLight ? "#E4D7FF" : "#2B1D42",
                    borderColor: isLight ? "#C9B4F8" : "#432E66",
                    color: isLight ? "#21005D" : "#FFFFFF",
                  }}
                  className={`col-span-1 lg:col-span-6 flex flex-col justify-between gap-3 border p-4 ${BENTO_CUT}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        style={{ color: isLight ? "#4F378B" : "#D0BCFF" }}
                        className="text-[10px] font-black uppercase tracking-[0.14em]"
                      >
                        Weekly Cup
                      </span>
                      <span
                        style={{
                          backgroundColor: isLight ? "#D2BEFC" : "#3B285A",
                          color: isLight ? "#21005D" : "#EADDFF",
                        }}
                        className="px-1.5 py-0.5 text-[9px] font-black uppercase"
                      >
                        {nextTournament ? nextTournament.status : "Upcoming"}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-sm font-black leading-tight">
                      {nextTournament ? nextTournament.name : "Club Championship"}
                    </div>
                    <p
                      style={{ color: isLight ? "#4F378B" : "#C9B8EE" }}
                      className="mt-1 text-[11px] leading-snug"
                    >
                      {nextTournament
                        ? `${formatCountdown(nextTournament.startsAt)}${
                            nextTournament.prizePoolCoins
                              ? ` · ${nextTournament.prizePoolCoins}G Pool`
                              : ""
                          }`
                        : "Scheduled brackets & rewards opening soon."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate("battle")}
                    style={{
                      backgroundColor: isLight ? "#4F378B" : "#D0BCFF",
                      color: isLight ? "#FFFFFF" : "#21005D",
                    }}
                    className={`inline-flex h-8 w-full items-center justify-center gap-1 px-2.5 text-[10px] font-black uppercase tracking-wider cursor-pointer hover:brightness-110 ${BTN_CUT}`}
                  >
                    <span>{nextTournament ? "Compete" : "View Arena"}</span>
                    <ChevronRight size={13} />
                  </button>
                </div>

                {/* D. RECENT BATTLES — Full-Width Tile (Deep Teal) */}
                <div
                  style={{
                    backgroundColor: isLight ? "#B7E2DF" : "#0F3331",
                    borderColor: isLight ? "#8BC8C3" : "#1C5450",
                    color: isLight ? "#062A28" : "#FFFFFF",
                  }}
                  className={`col-span-2 lg:col-span-12 flex flex-col gap-2.5 border p-4 lg:p-5 ${BENTO_CUT}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span
                        style={{ color: isLight ? "#0F5B56" : "#80D9D2" }}
                        className="text-[10px] font-black uppercase tracking-[0.14em]"
                      >
                        Recent Battles
                      </span>
                      <div className="text-base font-black leading-tight">
                        Latest Match Log
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("battle")}
                      style={{
                        backgroundColor: isLight ? "#0F5B56" : "#80D9D2",
                        color: isLight ? "#FFFFFF" : "#062A28",
                      }}
                      className={`inline-flex h-8 shrink-0 items-center gap-1 px-3 text-[10px] font-black uppercase tracking-wider cursor-pointer hover:brightness-110 ${BTN_CUT}`}
                    >
                      <span>View History</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </div>

                  {recentBattles.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {recentBattles.map((m) => {
                        const won = m.result === "win";
                        const draw = m.result === "draw";
                        return (
                          <div
                            key={m.id}
                            style={{
                              backgroundColor: isLight
                                ? "rgba(255,255,255,0.65)"
                                : "rgba(0,0,0,0.28)",
                              borderColor: isLight
                                ? "rgba(15,91,86,0.16)"
                                : "rgba(128,217,210,0.16)",
                            }}
                            className="flex items-center justify-between gap-2 border px-3 py-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                style={{
                                  backgroundColor: won
                                    ? "#16A34A"
                                    : draw
                                    ? "#D97706"
                                    : "#E11D48",
                                  color: "#FFFFFF",
                                }}
                                className="grid h-7 w-7 shrink-0 place-items-center text-[10px] font-black uppercase"
                              >
                                {won ? "W" : draw ? "D" : "L"}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold">
                                  {m.opponentName}
                                </div>
                                <div
                                  style={{ color: isLight ? "#144C48" : "#A2DBD6" }}
                                  className="text-[10px] font-medium"
                                >
                                  {m.playerScore}–{m.opponentScore} · {formatRelativeTime(m.date)}
                                </div>
                              </div>
                            </div>
                            <span
                              style={{
                                color:
                                  m.ratingDelta > 0
                                    ? isLight
                                      ? "#15803D"
                                      : "#4ADE80"
                                    : m.ratingDelta < 0
                                    ? isLight
                                      ? "#BE123C"
                                      : "#FB7185"
                                    : isLight
                                    ? "#475569"
                                    : "#94A3B8",
                              }}
                              className="shrink-0 text-xs font-black tabular-nums"
                            >
                              {m.ratingDelta > 0
                                ? `+${m.ratingDelta}`
                                : m.ratingDelta}{" "}
                              RTG
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      style={{
                        backgroundColor: isLight
                          ? "rgba(255,255,255,0.5)"
                          : "rgba(0,0,0,0.22)",
                      }}
                      className="flex items-center justify-between gap-3 p-3 text-xs"
                    >
                      <span className="font-medium opacity-85">
                        No recent battles recorded yet.
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate("battle")}
                        className="shrink-0 font-black uppercase tracking-wider underline cursor-pointer"
                      >
                        Battle Now
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })()}
      </div>

      {/* ── Full Leaderboard Modal ── */}
      {leaderboardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 sm:items-center"
          onClick={() => setLeaderboardOpen(false)}
        >
          <div
            className={`w-full max-w-md max-h-[80vh] flex flex-col rounded-xl p-4 ${
              isLight
                ? "bg-[#F8F9FF] text-[#191C20]"
                : "bg-[#141720] text-[#E2E2E9] border border-white/10"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-black uppercase tracking-wide">
                Global Leaderboard
              </h3>
              <button
                type="button"
                onClick={() => setLeaderboardOpen(false)}
                className={`grid h-8 w-8 place-items-center rounded-lg cursor-pointer ${
                  isLight
                    ? "bg-[#ECEEF4] text-[#44474F] hover:text-[#191C20]"
                    : "bg-[#282A2F] text-[#C4C6D0] hover:text-[#E2E2E9]"
                }`}
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-white/10 pr-1">
              {leaderboard.length === 0 ? (
                <div className="py-6 text-center text-xs opacity-70">
                  No leaderboard entries available.
                </div>
              ) : (
                leaderboard.map((entry) => {
                  const avatarSrc = resolveMediaUrl(entry.avatarUrl);
                  return (
                    <div
                      key={`${entry.rank}-${entry.player}`}
                      className={`flex items-center justify-between gap-2 py-2.5 px-2 ${
                        entry.isSelf ? "bg-blue-500/15" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 text-xs font-black tabular-nums opacity-80">
                          #{entry.rank}
                        </span>
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={entry.player}
                            className="h-7 w-7 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-600 text-[11px] font-black text-white">
                            {entry.player.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">
                            {entry.player}
                            {entry.isSelf ? " (You)" : ""}
                          </div>
                          {typeof entry.wins === "number" && (
                            <div className="text-[10px] opacity-65">
                              {entry.wins}W · {entry.losses ?? 0}L
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-black tabular-nums">
                        {entry.rating} RTG
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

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
                <Target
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
      <ConfettiCelebration
        active={celebrate}
        onComplete={() => setCelebrate(false)}
      />
      <RewardClaimModal
        reward={claimedModal}
        onClose={() => setClaimedModal(null)}
      />
    </main>
  );
};
