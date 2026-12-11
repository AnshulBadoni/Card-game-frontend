  import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Users,
  X,
  Zap,
} from "lucide-react";
import { api } from "../../api/client";
import type {
  GangDeckCard,
  GangEnemyDef,
  GangMatchSnapshot,
  GangOutcomeStory,
  GangProgressData,
  GangStageDef,
} from "../../gang/types";
import type { UserProfile } from "../../types/game";
import { GangBattlefield } from "./GangBattlefield";

interface GangModeScreenProps {
  onBack: () => void;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onToast?: (msg: string) => void;
}

const ACTIVE_MATCH_KEY = "acc_active_gang_match";

/** Space kept free under the stage-select screen for the floating bottom nav. Set to 0 if hidden here. */
const LOBBY_BOTTOM_GAP = 104;

/* ───────────── style tokens (theme variables only) ───────────── */

const CUT = "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_12px),calc(100%_-_12px)_100%,0_100%)]";
const CUT_SM = "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-app)]";

const PANEL = "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]";
const PANEL_FLOAT = `${PANEL} shadow-lg`;
const INSET = "border border-[var(--border-subtle)] bg-[var(--bg-app)]";
const MUTED = "text-[var(--text-muted)]";
const SUB = "text-[var(--text-secondary)]";
const LABEL = "text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]";
const SCRIM = "bg-[var(--bg-app)]/75 backdrop-blur-sm";

const PRIMARY =
  `inline-flex h-11 items-center justify-center gap-2 bg-[var(--accent)] px-6 ` +
  `text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] ` +
  `transition enabled:hover:bg-[var(--accent-hover)] enabled:active:scale-[0.98] ` +
  `disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${CUT_SM} ${FOCUS}`;
const SECONDARY =
  `inline-flex h-9 items-center justify-center gap-2 border border-[var(--border-subtle)] ` +
  `bg-[var(--bg-surface)] px-4 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] ` +
  `transition enabled:hover:border-[var(--border-strong)] enabled:hover:text-[var(--text-primary)] ` +
  `disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${FOCUS}`;
const ICON_BTN =
  `grid h-10 w-10 shrink-0 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] ` +
  `text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] ` +
  `disabled:opacity-40 cursor-pointer ${FOCUS}`;

const RARITY_BORDER: Record<string, string> = {
  Common: "border-zinc-400",
  Rare: "border-sky-500",
  Epic: "border-violet-500",
  Legendary: "border-orange-500",
};
const ROLE_COLOR: Record<string, string> = {
  Attacker: "text-rose-600 dark:text-rose-400",
  Tank: "text-orange-600 dark:text-orange-400",
  Support: "text-emerald-600 dark:text-emerald-400",
  Control: "text-sky-600 dark:text-sky-400",
  Specialist: "text-violet-600 dark:text-violet-400",
};

/* ───────────── helpers ───────────── */

function useFitHeight(bottomGap: number, active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();

  useLayoutEffect(() => {
    if (!active) return;

    let frame = 0;
    const viewport = window.visualViewport;

    const measure = () => {
      const element = ref.current;
      if (!element) return;
      const viewportBottom = viewport
        ? Math.min(window.innerHeight, viewport.offsetTop + viewport.height)
        : window.innerHeight;
      const top = Math.max(0, element.getBoundingClientRect().top);
      const nextHeight = Math.max(360, Math.floor(viewportBottom - top - bottomGap));
      setHeight((current) => (current === nextHeight ? current : nextHeight));
    };

    const schedule = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    measure();
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);

    const parent = ref.current?.parentElement;
    const observer = parent && typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    if (parent) observer?.observe(parent);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      observer?.disconnect();
    };
  }, [bottomGap, active]);

  return { ref, height };
}

const Coin: React.FC = () => (
  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[9px] font-extrabold text-[var(--accent-fg)]">
    G
  </span>
);

const typingTarget = (e: KeyboardEvent) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
};

/* ───────────── squad picker modal ───────────── */

function SquadPicker({
  pool,
  selectedIds,
  onToggle,
  onAuto,
  onClear,
  onClose,
}: {
  pool: GangDeckCard[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onAuto: () => void;
  onClear: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${SCRIM}`} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Build your squad"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[85dvh] w-full max-w-4xl flex-col overflow-hidden shadow-2xl ${PANEL} ${CUT}`}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-black uppercase italic tracking-tight">Build your squad</h2>
            <p className={`mt-1 text-xs tabular-nums ${SUB}`}>{selectedIds.length} of 6 selected</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onAuto} className={SECONDARY}>
              <Sparkles size={13} className="text-[var(--accent)]" />
              Auto-pick
            </button>
            <button type="button" onClick={onClear} disabled={!selectedIds.length} className={SECONDARY}>
              Clear
            </button>
            <button type="button" onClick={onClose} className={PRIMARY}>
              Done
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {pool.length === 0 ? (
            <p className={`border border-dashed border-[var(--border-subtle)] py-14 text-center text-xs ${SUB}`}>
              You don't own any cards yet. Open a pack in the Market.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {pool.map((card) => {
                const picked = selectedIds.includes(card.cardId);
                return (
                  <button
                    key={card.cardId}
                    type="button"
                    onClick={() => onToggle(card.cardId)}
                    aria-pressed={picked}
                    className={`relative flex items-center gap-3 border-2 bg-[var(--bg-app)] p-2.5 text-left transition ${FOCUS} ${
                      picked
                        ? "border-[var(--accent)] bg-[var(--bg-elevated)]"
                        : `${RARITY_BORDER[card.rarity] ?? "border-[var(--border-subtle)]"} hover:bg-[var(--bg-hover)]`
                    }`}
                  >
                    <img
                      src={card.portraitUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-14 w-11 shrink-0 object-cover object-top"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold">{card.name}</div>
                      <div className={`mt-0.5 text-[10px] font-bold ${ROLE_COLOR[card.category] ?? SUB}`}>
                        {card.category}
                      </div>
                      <div className={`mt-0.5 text-[10px] font-semibold tabular-nums ${SUB}`}>
                        {card.deploymentCost} energy · {card.damage} dmg
                      </div>
                    </div>
                    {picked && (
                      <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center bg-[var(--accent)] text-[var(--accent-fg)]">
                        <Check className="h-3 w-3" strokeWidth={3.5} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────── main ───────────── */

export const GangModeScreen: React.FC<GangModeScreenProps> = ({ onBack, onUserUpdated, onToast }) => {
  const [loading, setLoading] = useState(true);
  const [stages, setStages] = useState<GangStageDef[]>([]);
  const [enemies, setEnemies] = useState<GangEnemyDef[]>([]);
  const [deckPool, setDeckPool] = useState<GangDeckCard[]>([]);
  const [progress, setProgress] = useState<GangProgressData>({
    unlockedStageIds: ["area1-stage1"],
    completedStageIds: [],
    firstClearClaimedIds: [],
    bestByStage: {},
    achievements: [],
    totalWins: 0,
    totalMatches: 0,
    totalEnemiesDefeated: 0,
  });
  const [selectedStageId, setSelectedStageId] = useState<string>("area1-stage1");
  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>([]);
  const [showSquad, setShowSquad] = useState(false);
  const [starting, setStarting] = useState(false);
  const [match, setMatch] = useState<GangMatchSnapshot | null>(null);
  const [outcomeStory, setOutcomeStory] = useState<GangOutcomeStory | null>(null);
  const [storyNodeId, setStoryNodeId] = useState<string>("");
  const [storyVisible, setStoryVisible] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [inspectedUnitId, setInspectedUnitId] = useState<string | null>(null);
  const [confirmRetreat, setConfirmRetreat] = useState(false);
  const storyFetchedForRef = useRef<string | null>(null);
  const lastOutcomeNotifiedRef = useRef<string | null>(null);
  const pickedInitialStage = useRef(false);
  const railRef = useRef<HTMLDivElement>(null);
  const selectedStageRef = useRef<HTMLButtonElement>(null);

  const { ref: lobbyRef, height: lobbyHeight } = useFitHeight(LOBBY_BOTTOM_GAP, !match);

  /* ── data ── */

  const loadLobbyData = useCallback(async () => {
    setLoading(true);
    try {
      const [stagesRes, progressRes, deckRes] = await Promise.all([
        api.gang.getStages(),
        api.gang.getProgress(),
        api.gang.getDeck(),
      ]);
      setStages(stagesRes.stages);
      setEnemies(stagesRes.enemies);
      setProgress(progressRes.progress);
      setDeckPool(deckRes.cards);
      if (deckRes.cards.length > 0) {
        setSelectedDeckIds((prev) => (prev.length > 0 ? prev : deckRes.cards.slice(0, 6).map((c) => c.cardId)));
      }

      const savedMatchId = sessionStorage.getItem(ACTIVE_MATCH_KEY);
      if (savedMatchId) {
        try {
          const resumed = await api.gang.getMatch(savedMatchId);
          if (["preparing", "active", "paused"].includes(resumed.match.status)) {
            setMatch(resumed.match);
            setSelectedCardId(resumed.match.deckCardIds[0] ?? null);
          } else {
            sessionStorage.removeItem(ACTIVE_MATCH_KEY);
          }
        } catch {
          sessionStorage.removeItem(ACTIVE_MATCH_KEY);
        }
      }
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Failed to load Gang Mode");
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadLobbyData();
  }, [loadLobbyData]);

  /* open on the next stage to play */
  useEffect(() => {
    if (pickedInitialStage.current || !stages.length) return;
    pickedInitialStage.current = true;
    const unlocked = stages.filter((s) => progress.unlockedStageIds.includes(s.stageId));
    const next =
      unlocked.find((s) => !progress.completedStageIds.includes(s.stageId)) ??
      unlocked[unlocked.length - 1] ??
      stages[0];
    if (next) setSelectedStageId(next.stageId);
  }, [stages, progress]);

  /* optional outcome story */
  useEffect(() => {
    if (!match || (match.status !== "victory" && match.status !== "defeat")) return;
    if (storyFetchedForRef.current === match.matchId) return;
    storyFetchedForRef.current = match.matchId;
    let cancelled = false;
    void api.gang
      .getOutcomeStory(match.matchId)
      .then(({ story }) => {
        if (cancelled || !story?.nodes?.length) return;
        setOutcomeStory(story);
        setStoryNodeId(story.nodes[0].nodeId);
        setStoryVisible(true);
      })
      .catch(() => {
        /* the result screen is still available */
      });
    return () => {
      cancelled = true;
    };
  }, [match?.matchId, match?.status]);

  const deckCardMap = useMemo(() => new Map(deckPool.map((c) => [c.cardId, c])), [deckPool]);
  const enemyMap = useMemo(() => new Map(enemies.map((e) => [e.enemyId, e])), [enemies]);

  /* only ever send cards the player still owns */
  const validDeckIds = useMemo(
    () => selectedDeckIds.filter((id) => deckCardMap.has(id)),
    [selectedDeckIds, deckCardMap]
  );

  /* ── stage selection ── */

  const stageIdx = Math.max(0, stages.findIndex((s) => s.stageId === selectedStageId));
  const activeStage = stages[stageIdx];
  const unlockedOf = useCallback(
    (s?: GangStageDef) => !!s && progress.unlockedStageIds.includes(s.stageId),
    [progress.unlockedStageIds]
  );

  const stepStage = useCallback(
    (dir: -1 | 1) => {
      const next = stages[stageIdx + dir];
      if (next && unlockedOf(next)) setSelectedStageId(next.stageId);
    },
    [stages, stageIdx, unlockedOf]
  );

  useEffect(() => {
    if (match || showSquad) return;
    const onKey = (e: KeyboardEvent) => {
      if (typingTarget(e)) return;
      if (e.key === "ArrowLeft") stepStage(-1);
      else if (e.key === "ArrowRight") stepStage(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [match, showSquad, stepStage]);

  /* keep the selected stage visible in the rail (scrolls the rail only) */
  useEffect(() => {
    const rail = railRef.current;
    const item = selectedStageRef.current;
    if (!rail || !item) return;
    const railBox = rail.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    let offset = 0;
    if (itemBox.left < railBox.left) offset = itemBox.left - railBox.left - 16;
    else if (itemBox.right > railBox.right) offset = itemBox.right - railBox.right + 16;
    if (!offset) return;
    const reduced =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollBy({ left: offset, behavior: reduced ? "auto" : "smooth" });
  }, [selectedStageId, stages.length]);

  /* ── match polling ── */

  useEffect(() => {
    if (!match) return;
    if (match.status !== "preparing" && match.status !== "active") {
      if (match.status === "victory" || match.status === "defeat" || match.status === "abandoned") {
        sessionStorage.removeItem(ACTIVE_MATCH_KEY);
      }
      return;
    }
    let cancelled = false;
    const interval = window.setInterval(async () => {
      try {
        const res = await api.gang.getMatch(match.matchId);
        if (cancelled) return;
        setMatch(res.match);
        if (res.user && res.match.result && lastOutcomeNotifiedRef.current !== res.match.matchId) {
          lastOutcomeNotifiedRef.current = res.match.matchId;
          onUserUpdated?.(
            res.user,
            res.match.result.outcome === "victory"
              ? `Gang Mode Victory! +${res.match.result.rewardCoins}G & +${res.match.result.rewardExp} EXP`
              : `Base Defeated — +${res.match.result.rewardCoins}G & +${res.match.result.rewardExp} EXP`
          );
          void api.gang
            .getProgress()
            .then((p) => setProgress(p.progress))
            .catch(() => {});
        }
      } catch {
        /* transient network hiccup; next tick recovers */
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [match?.matchId, match?.status, onUserUpdated]);

  /* retreat confirmation resets after 3s */
  useEffect(() => {
    if (!confirmRetreat) return;
    const t = window.setTimeout(() => setConfirmRetreat(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmRetreat]);

  /* ── match actions ── */

  const run = useCallback(
    async (fn: () => Promise<{ match: GangMatchSnapshot }>, fallback: string) => {
      try {
        const res = await fn();
        setMatch(res.match);
      } catch (err) {
        onToast?.(err instanceof Error ? err.message : fallback);
      }
    },
    [onToast]
  );

  const togglePause = useCallback(() => {
    if (!match) return;
    void run(
      () => (match.status === "paused" ? api.gang.resume(match.matchId) : api.gang.pause(match.matchId)),
      "Could not change pause state"
    );
  }, [match, run]);

  /* hotkeys: 1–6 select a card, Space pauses */
  useEffect(() => {
    if (!match) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typingTarget(e)) return;
      if (e.key >= "1" && e.key <= "6") {
        const cid = match.deckCardIds[Number(e.key) - 1];
        if (cid) setSelectedCardId(cid);
      } else if (e.code === "Space" && (match.status === "active" || match.status === "paused")) {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [match, togglePause]);

  const handleStartMatch = async (stageId: string) => {
    if (validDeckIds.length === 0) {
      onToast?.("Select at least 1 owned card for your squad.");
      setShowSquad(true);
      return;
    }
    setStarting(true);
    lastOutcomeNotifiedRef.current = null;
    setOutcomeStory(null);
    setStoryVisible(false);
    setStoryNodeId("");
    try {
      const res = await api.gang.startMatch(stageId, validDeckIds);
      sessionStorage.setItem(ACTIVE_MATCH_KEY, res.match.matchId);
      setMatch(res.match);
      setSelectedCardId(res.match.deckCardIds[0] ?? null);
      setInspectedUnitId(null);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Could not start match");
    } finally {
      setStarting(false);
    }
  };

  const handleDeploy = async (lane: number, col: number, cardIdOverride?: string) => {
    if (!match) return;
    const cardId = cardIdOverride || selectedCardId;
    if (!cardId) return;
    const actionKey = `dep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await run(() => api.gang.deploy(match.matchId, { cardId, lane, col, actionKey }), "Deployment failed");
  };

  const handleTriggerAbility = async (unitId: string) => {
    if (!match) return;
    const actionKey = `ab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await run(() => api.gang.activateAbility(match.matchId, { unitId, actionKey }), "Cannot activate ability");
  };

  const handleRetreat = async () => {
    if (!match) return;
    if (!confirmRetreat) {
      setConfirmRetreat(true);
      return;
    }
    setConfirmRetreat(false);
    try {
      const res = await api.gang.abandon(match.matchId);
      sessionStorage.removeItem(ACTIVE_MATCH_KEY);
      setMatch(res.match);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Failed to abandon match");
    }
  };

  const leaveToStages = () => {
    sessionStorage.removeItem(ACTIVE_MATCH_KEY);
    setMatch(null);
    setConfirmRetreat(false);
  };

  /* ── squad ── */

  const toggleDeckCard = (cardId: string) => {
    setSelectedDeckIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 6) {
        onToast?.("Max 6 cards in a Gang Mode squad.");
        return prev;
      }
      return [...prev, cardId];
    });
  };
  const autoPick = () => setSelectedDeckIds(deckPool.slice(0, 6).map((c) => c.cardId));

  /* ══════════════════ VIEW 1: STAGE SELECT ══════════════════ */
  if (!match) {
    const cleared = activeStage ? progress.completedStageIds.includes(activeStage.stageId) : false;
    const best = activeStage ? progress.bestByStage[activeStage.stageId] : undefined;
    const squad = validDeckIds.map((id) => deckCardMap.get(id)).filter((c): c is GangDeckCard => Boolean(c));

    const areas = Array.from(
      stages.reduce((acc, s) => {
        if (!acc.has(s.areaId)) acc.set(s.areaId, { areaName: s.areaName, items: [] as GangStageDef[] });
        acc.get(s.areaId)!.items.push(s);
        return acc;
      }, new Map<string, { areaName: string; items: GangStageDef[] }>())
    );

    return (
      <div
        ref={lobbyRef}
        style={{ height: lobbyHeight }}
        className="relative flex min-h-[360px] w-full flex-1 flex-col gap-4 overflow-hidden bg-[var(--bg-app)] p-4 text-[var(--text-primary)] sm:p-6"
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={onBack} className={ICON_BTN} aria-label="Back">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <h1 className="font-display text-xl font-black uppercase italic leading-none tracking-tight sm:text-2xl">
              Gang Mode
            </h1>
          </div>
          <p className={`shrink-0 text-xs font-semibold tabular-nums ${SUB}`}>
            {progress.completedStageIds.length} of {stages.length} cleared
          </p>
        </header>

        {/* Hero: one stage, artwork fades into the theme */}
        <section className="relative flex min-h-0 flex-1 items-end overflow-hidden bg-[var(--bg-elevated)]">
          {activeStage && (
            <img
              key={activeStage.stageId}
              src={activeStage.backgroundUrl || "/streets/place_1.png"}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--bg-app)] via-[var(--bg-app)]/50 to-transparent"
          />

          {loading ? (
            <p className={`relative m-auto text-sm ${SUB}`}>Loading campaign…</p>
          ) : !activeStage ? (
            <p className={`relative m-auto text-sm ${SUB}`}>No stages available.</p>
          ) : (
            <>
              {stages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepStage(-1)}
                    disabled={!unlockedOf(stages[stageIdx - 1])}
                    aria-label="Previous stage"
                    className={`${ICON_BTN} absolute left-3 top-1/2 z-20 -translate-y-1/2 bg-[var(--bg-surface)]/90`}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepStage(1)}
                    disabled={!unlockedOf(stages[stageIdx + 1])}
                    aria-label="Next stage"
                    className={`${ICON_BTN} absolute right-3 top-1/2 z-20 -translate-y-1/2 bg-[var(--bg-surface)]/90`}
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}

              <div className="relative z-10 w-full max-w-xl px-16 pb-8 sm:px-20">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className={LABEL}>
                    {activeStage.areaName} · Stage {activeStage.stageNumber}
                  </span>
                  {cleared && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      <Check className="h-3 w-3" strokeWidth={3} /> Cleared
                    </span>
                  )}
                </div>

                <h2 className="mt-2 break-words font-display text-4xl font-black uppercase italic leading-none tracking-tight sm:text-5xl">
                  {activeStage.name}
                </h2>

                <p className={`mt-3 line-clamp-2 max-w-md text-sm leading-relaxed ${SUB}`}>
                  {activeStage.description}
                </p>

                <dl className={`mt-5 flex flex-wrap gap-x-8 gap-y-3 text-xs ${SUB}`}>
                  <div>
                    <dt className={LABEL}>Waves</dt>
                    <dd className="mt-0.5 font-bold tabular-nums text-[var(--text-primary)]">
                      {activeStage.waves.length}
                      {best ? <span className={`ml-2 font-semibold ${SUB}`}>best {best.bestWave}</span> : null}
                    </dd>
                  </div>
                  <div>
                    <dt className={LABEL}>First clear</dt>
                    <dd className="mt-0.5 font-bold tabular-nums text-[var(--text-primary)]">
                      {activeStage.firstClearReward.coins}G · {activeStage.firstClearReward.exp} XP
                    </dd>
                  </div>
                  <div>
                    <dt className={LABEL}>Repeat</dt>
                    <dd className="mt-0.5 font-bold tabular-nums text-[var(--text-primary)]">
                      {activeStage.repeatReward.coins}G · {activeStage.repeatReward.exp} XP
                    </dd>
                  </div>
                </dl>

                {activeStage.bonusObjective && (
                  <p className={`mt-4 text-xs ${SUB}`}>
                    Bonus objective:{" "}
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {activeStage.bonusObjective}
                    </span>
                  </p>
                )}
              </div>
            </>
          )}
        </section>

        {/* Dock */}
        <footer className={`shrink-0 space-y-4 px-4 py-4 sm:px-5 ${PANEL}`}>
          {/* Stage rail */}
          <div
            ref={railRef}
            role="tablist"
            aria-label="Stages"
            className="overflow-x-auto overscroll-x-contain pb-1"
          >
            <div className="flex w-max gap-6">
              {areas.map(([areaId, group]) => (
                <div key={areaId} className="flex shrink-0 flex-col gap-2">
                  <span className={`${LABEL} px-0.5`}>{group.areaName}</span>
                  <div className="flex gap-2">
                    {group.items.map((stage) => {
                      const unlocked = unlockedOf(stage);
                      const done = progress.completedStageIds.includes(stage.stageId);
                      const selected = stage.stageId === selectedStageId;
                      return (
                        <button
                          key={stage.stageId}
                          ref={selected ? selectedStageRef : undefined}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          disabled={!unlocked}
                          onClick={() => setSelectedStageId(stage.stageId)}
                          className={`flex w-[128px] shrink-0 flex-col justify-between border px-3 py-2.5 text-left transition ${FOCUS} ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--bg-elevated)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"
                          } ${unlocked ? "" : "cursor-not-allowed opacity-45"}`}
                        >
                          <span className="flex items-center justify-between">
                            <span className={`text-[9px] font-black uppercase tracking-wider ${MUTED}`}>
                              {stage.stageNumber}
                            </span>
                            {!unlocked ? (
                              <Lock className="h-3 w-3 text-[var(--text-muted)]" />
                            ) : done ? (
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" strokeWidth={3} />
                            ) : null}
                          </span>
                          <span className="mt-2 block truncate text-xs font-bold">{stage.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Squad + start */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setShowSquad(true)}
              aria-label={`Edit squad, ${squad.length} of 6 selected`}
              className={`group flex items-center gap-3 transition ${FOCUS}`}
            >
              <div className="flex gap-1">
                {Array.from({ length: 6 }, (_, i) => {
                  const card = squad[i];
                  return card ? (
                    <img
                      key={card.cardId}
                      src={card.portraitUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className={`h-10 w-8 border object-cover object-top ${
                        RARITY_BORDER[card.rarity] ?? "border-[var(--border-subtle)]"
                      }`}
                    />
                  ) : (
                    <span
                      key={`empty-${i}`}
                      className={`grid h-10 w-8 place-items-center border border-dashed border-[var(--border-strong)] font-display text-[10px] font-black italic ${MUTED}`}
                    >
                      {i + 1}
                    </span>
                  );
                })}
              </div>
              <div className="text-left">
                <div className={LABEL}>Squad</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold tabular-nums group-hover:text-[var(--accent)]">
                  <Users size={12} /> {squad.length} of 6 · Edit
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={starting || !activeStage || !unlockedOf(activeStage) || squad.length === 0}
              onClick={() => activeStage && void handleStartMatch(activeStage.stageId)}
              className={`${PRIMARY} min-w-[220px]`}
            >
              <Swords className="h-4 w-4" />
              {starting ? "Deploying…" : squad.length === 0 ? "Pick a squad" : "Start stage"}
            </button>
          </div>
        </footer>

        {showSquad && (
          <SquadPicker
            pool={deckPool}
            selectedIds={validDeckIds}
            onToggle={toggleDeckCard}
            onAuto={autoPick}
            onClear={() => setSelectedDeckIds([])}
            onClose={() => setShowSquad(false)}
          />
        )}
      </div>
    );
  }

  /* ══════════════════ VIEW 2: BATTLE ══════════════════ */
  const selectedDeckCard = selectedCardId ? deckCardMap.get(selectedCardId) ?? null : null;
  const inspectedUnit = match.friendlyUnits.find((u) => u.unitId === inspectedUnitId) ?? null;
  const basePct = Math.max(0, Math.min(100, (match.baseHealth / match.maxBaseHealth) * 100));
  const energyPct = Math.max(0, Math.min(100, (match.energy / Math.max(1, match.maxEnergy)) * 100));
  const handCards = match.deckCardIds.map((cid) => deckCardMap.get(cid)).filter((c): c is GangDeckCard => Boolean(c));
  const ended = match.status === "victory" || match.status === "defeat" || match.status === "abandoned";
  const baseTone = basePct > 50 ? "bg-emerald-500" : basePct > 25 ? "bg-orange-500" : "bg-rose-500";
  const incoming = match.upcomingEnemyIds
    .slice(0, 3)
    .map((eid) => enemyMap.get(eid)?.name ?? eid)
    .join(", ");

  return (
    <div className="relative h-full min-h-0 w-full flex-1 select-none overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Battlefield fills the screen */}
      <div className="absolute inset-0 flex">
        <GangBattlefield
          match={match}
          selectedCard={selectedDeckCard}
          inspectedUnitId={inspectedUnitId}
          onDeployTile={(lane, col, cardIdOverride) => void handleDeploy(lane, col, cardIdOverride)}
          onInspectUnit={setInspectedUnitId}
        />
      </div>

      {/* Soft fades so HUD reads in light and dark */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-28 bg-gradient-to-b from-[var(--bg-app)]/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-52 bg-gradient-to-t from-[var(--bg-app)]/85 to-transparent" />

      {/* Top-left: stage + base */}
      <div className={`pointer-events-none absolute left-4 top-4 z-30 px-4 py-3 ${PANEL_FLOAT}`}>
        <p className={LABEL}>{match.areaName}</p>
        <p className="mt-0.5 max-w-[220px] truncate font-display text-base font-black uppercase italic leading-tight sm:max-w-[300px]">
          {match.stageName}
        </p>
        <div className="mt-2.5 flex items-center gap-2.5">
          <Shield className={`h-4 w-4 ${basePct > 25 ? "text-emerald-500" : "text-rose-500"}`} />
          <div className="h-2 w-36 bg-[var(--bg-hover)] sm:w-44">
            <div className={`h-full transition-all duration-300 ${baseTone}`} style={{ width: `${basePct}%` }} />
          </div>
          <span className="text-[11px] font-black tabular-nums">
            {match.baseHealth}/{match.maxBaseHealth}
          </span>
        </div>
      </div>

      {/* Top-center: wave only */}
      <div
        className={`pointer-events-none absolute left-1/2 top-4 z-30 hidden -translate-x-1/2 px-5 py-2.5 text-center min-[640px]:block ${PANEL_FLOAT}`}
      >
        <p className="flex items-center justify-center gap-2 font-display text-sm font-black uppercase italic tracking-[0.2em]">
          Wave {match.currentWave}
          <span className={MUTED}>/ {match.totalWaves}</span>
          {match.isBossWave && (
            <span className="bg-rose-600 px-1.5 py-0.5 text-[9px] not-italic tracking-wider text-white">Boss</span>
          )}
        </p>
        <p className={`mt-1 flex items-center justify-center gap-1.5 text-[10px] font-semibold ${SUB}`}>
          <Skull className="h-3 w-3 text-rose-500" />
          {match.enemiesRemaining} left
          {incoming && <span className="hidden truncate lg:inline">· next: {incoming}</span>}
        </p>
      </div>

      {/* Top-right: energy + controls */}
      <div className="absolute right-4 top-4 z-30 flex items-center gap-2">
        <div className={`flex items-center gap-2.5 px-3.5 py-2 ${PANEL_FLOAT}`}>
          <Zap className="h-4 w-4 text-[var(--accent)]" />
          <div className="w-16 sm:w-24">
            <div className="flex justify-between text-[11px] font-black tabular-nums leading-none">
              <span>{match.energy}</span>
              <span className={MUTED}>/{match.maxEnergy}</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full bg-[var(--bg-hover)]">
              <div
                className="h-full bg-[var(--accent)] transition-[width] duration-200"
                style={{ width: `${energyPct}%` }}
              />
            </div>
          </div>
        </div>

        {!ended && (
          <>
            <button
              type="button"
              onClick={() =>
                void run(
                  () => api.gang.setSpeed(match.matchId, match.speedMultiplier === 2 ? 1 : 2),
                  "Could not change speed"
                )
              }
              title="Toggle speed"
              className={`inline-flex h-10 items-center gap-1.5 border px-3 text-xs font-black transition ${FOCUS} ${
                match.speedMultiplier === 2
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : `${PANEL} ${SUB} hover:text-[var(--text-primary)]`
              }`}
            >
              <FastForward className="h-4 w-4" />
              {match.speedMultiplier}×
            </button>
            <button
              type="button"
              onClick={togglePause}
              title={match.status === "paused" ? "Resume (Space)" : "Pause (Space)"}
              className={ICON_BTN}
            >
              {match.status === "paused" ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleRetreat()}
              className={`inline-flex h-10 items-center border px-3 text-[10px] font-black uppercase tracking-wider transition ${FOCUS} ${
                confirmRetreat
                  ? "border-rose-600 bg-rose-600 text-white"
                  : `${PANEL} ${SUB} hover:border-rose-500 hover:text-rose-500`
              }`}
            >
              {confirmRetreat ? "Retreat?" : "Retreat"}
            </button>
          </>
        )}
      </div>

      {/* Prep countdown */}
      {match.status === "preparing" && (
        <div className={`pointer-events-none absolute left-1/2 top-24 z-30 -translate-x-1/2 px-6 py-3 text-center ${PANEL_FLOAT}`}>
          <p className={LABEL}>Preparation</p>
          <p className="mt-0.5 font-display text-base font-black uppercase italic">
            Deploy your crew · {Math.ceil(match.prepTimer)}s
          </p>
        </div>
      )}

      {/* Inspected unit */}
      {inspectedUnit && (
        <div className={`absolute bottom-[200px] right-4 z-40 w-[240px] p-4 shadow-xl ${PANEL}`}>
          <button
            type="button"
            onClick={() => setInspectedUnitId(null)}
            className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-3">
            <img
              src={inspectedUnit.animations?.idle || "/heros/animations/h1_walking.gif"}
              alt=""
              className="h-14 w-11 shrink-0 border border-[var(--border-subtle)] bg-[var(--bg-app)] object-contain"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-black uppercase italic">{inspectedUnit.name}</p>
              <p className={`mt-0.5 ${LABEL}`}>
                Lane {inspectedUnit.lane + 1} · Slot {inspectedUnit.col + 1}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <div className="h-2 flex-1 bg-[var(--bg-hover)]">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${Math.max(0, Math.min(100, (inspectedUnit.hp / inspectedUnit.maxHp) * 100))}%` }}
              />
            </div>
            <span className="text-[11px] font-black tabular-nums">
              {Math.ceil(inspectedUnit.hp)}/{inspectedUnit.maxHp}
            </span>
          </div>

          <dl className="mt-3 space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <dt className={SUB}>Damage</dt>
              <dd className="font-black tabular-nums">{inspectedUnit.damage}</dd>
            </div>
            <div className="flex justify-between">
              <dt className={SUB}>Range</dt>
              <dd className="font-black tabular-nums">{inspectedUnit.attackRange} tiles</dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={
              inspectedUnit.abilityTimer > 0 || match.energy < inspectedUnit.abilityCost || inspectedUnit.disabledTimer > 0
            }
            onClick={() => void handleTriggerAbility(inspectedUnit.unitId)}
            className={`${PRIMARY} mt-4 h-10 w-full text-[10px]`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {inspectedUnit.abilityTimer > 0
              ? `Cooldown ${inspectedUnit.abilityTimer.toFixed(1)}s`
              : `${inspectedUnit.abilityId.replace(/_/g, " ")} · ${inspectedUnit.abilityCost}E`}
          </button>
        </div>
      )}

      {/* Hand */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-3">
        {selectedDeckCard && !inspectedUnit && (
          <p className={`pointer-events-none mb-3 hidden text-center text-[11px] md:block ${SUB}`}>
            <b className="font-display uppercase italic text-[var(--text-primary)]">{selectedDeckCard.name}</b>
            {" · "}
            {selectedDeckCard.abilityName} — {selectedDeckCard.abilityDescription}
          </p>
        )}

        <div className="pointer-events-auto mx-auto max-w-full overflow-x-auto overscroll-x-contain px-2 pb-2 pt-4">
          <div className="mx-auto flex w-max min-w-full items-end justify-center gap-3">
            {handCards.map((card, index) => {
              const cardId = card.cardId;
              const selected = selectedCardId === cardId;
              const deployed = match.friendlyUnits.some((unit) => unit.hp > 0 && unit.cardId === cardId);
              const cooldown = match.cardCooldowns[cardId] ?? 0;
              const cantAfford = match.energy < card.deploymentCost;
              const blocked = deployed || cooldown > 0;

              return (
                <button
                  key={cardId}
                  type="button"
                  draggable={!blocked}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/gang-card-id", cardId);
                    setSelectedCardId(cardId);
                  }}
                  onClick={() => setSelectedCardId(cardId)}
                  title={`${card.name} — ${card.abilityName}`}
                  aria-pressed={selected}
                  className={`relative w-[70px] shrink-0 overflow-hidden border-2 bg-[var(--bg-surface)] text-left text-[var(--text-primary)] shadow-md transition-transform duration-150 sm:w-[108px] ${FOCUS} ${
                    selected
                      ? "-translate-y-3 border-[var(--accent)]"
                      : `${RARITY_BORDER[card.rarity] ?? "border-[var(--border-subtle)]"} hover:-translate-y-1`
                  } ${deployed ? "opacity-60 saturate-50" : ""}`}
                >
                  <div className="relative h-[64px] bg-[var(--bg-elevated)] sm:h-[92px]">
                    <img
                      src={card.portraitUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                    <span
                      className={`absolute left-1 top-1 grid h-6 min-w-6 place-items-center px-1 text-[11px] font-black tabular-nums ${
                        cantAfford ? "bg-rose-600 text-white" : "bg-[var(--accent)] text-[var(--accent-fg)]"
                      }`}
                    >
                      {card.deploymentCost}
                    </span>
                    <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center bg-[var(--bg-surface)] text-[9px] font-bold">
                      {index + 1}
                    </span>
                    <span
                      className={`absolute bottom-1 left-1 bg-[var(--bg-surface)] px-1 text-[8px] font-black uppercase tracking-wide ${
                        ROLE_COLOR[card.category] ?? SUB
                      }`}
                    >
                      {card.category}
                    </span>
                  </div>

                  <div className="truncate px-2 py-1.5 font-display text-[9px] font-black uppercase italic tracking-wide sm:text-[11px]">
                    {card.name}
                  </div>

                  <div className={`hidden items-center justify-between border-t border-[var(--border-subtle)] px-2 py-1.5 text-[9px] font-bold tabular-nums sm:flex`}>
                    <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
                      <Swords className="h-3 w-3" /> {card.damage}
                    </span>
                    <span className={SUB}>RNG {card.attackRange}</span>
                  </div>

                  {selected && !blocked && (
                    <span className="block bg-[var(--accent)] py-0.5 text-center text-[9px] font-black uppercase tracking-wider text-[var(--accent-fg)]">
                      Selected
                    </span>
                  )}

                  {blocked && (
                    <span className="absolute inset-0 grid place-items-center bg-[var(--bg-app)]/85 text-center text-[10px] font-black uppercase tracking-wider">
                      {deployed ? "On field" : `${cooldown.toFixed(1)}s`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Paused */}
      {match.status === "paused" && (
        <div className={`absolute inset-0 z-50 grid place-items-center p-4 ${SCRIM}`}>
          <div className={`w-72 p-7 text-center shadow-2xl ${PANEL} ${CUT}`}>
            <h2 className="font-display text-xl font-black uppercase italic tracking-wide">Paused</h2>
            <p className={`mt-2 text-xs ${SUB}`}>Energy and enemy waves are frozen.</p>
            <button type="button" onClick={togglePause} className={`${PRIMARY} mt-5 w-full`}>
              <Play className="h-4 w-4" /> Resume
            </button>
          </div>
        </div>
      )}

      {/* Result */}
      {ended && (
        <div className={`absolute inset-0 z-50 grid place-items-center p-4 ${SCRIM}`}>
          <div className={`w-full max-w-sm p-7 text-center shadow-2xl ${PANEL} ${CUT}`}>
            <p
              className={`text-[11px] font-black uppercase tracking-[0.25em] ${
                match.status === "victory" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {match.status === "victory" ? "Stage cleared" : match.status === "abandoned" ? "Match abandoned" : "Base breached"}
            </p>
            <h2 className="mt-2 font-display text-5xl font-black uppercase italic leading-none tracking-tight">
              {match.status === "victory" ? "Victory" : match.status === "abandoned" ? "Retreated" : "Defeat"}
            </h2>

            <div className={`mt-5 grid grid-cols-2 gap-3 p-4 text-xs ${INSET}`}>
              <div>
                <div className={LABEL}>Wave</div>
                <div className="mt-1 font-display text-lg font-black tabular-nums">
                  {match.currentWave}/{match.totalWaves}
                </div>
              </div>
              <div>
                <div className={LABEL}>Defeated</div>
                <div className="mt-1 font-display text-lg font-black tabular-nums">{match.enemiesDefeated}</div>
              </div>
            </div>

            {match.result && (
              <div className="mt-4 flex flex-col items-center gap-2">
                <div className="flex items-center gap-4 text-sm font-black tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Coin />+{match.result.rewardCoins}G
                  </span>
                  <span className="text-[var(--accent)]">+{match.result.rewardExp} EXP</span>
                </div>
                {match.result.firstClear && (
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">First-clear bonus awarded</span>
                )}
                {match.result.bonusAchieved && (
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    Bonus objective done (+25G / +20 EXP)
                  </span>
                )}
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-2">
              <button type="button" disabled={starting} onClick={() => void handleStartMatch(match.stageId)} className={PRIMARY}>
                <RotateCcw className="h-3.5 w-3.5" /> Replay
              </button>
              <button type="button" onClick={leaveToStages} className={`${SECONDARY} h-11`}>
                Stages
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Outcome story */}
      {storyVisible &&
        outcomeStory &&
        (() => {
          const node = outcomeStory.nodes.find((item) => item.nodeId === storyNodeId) ?? outcomeStory.nodes[0];

          const moveTo = (nextId: string) => {
            if (!nextId) {
              setStoryVisible(false);
              return;
            }
            if (outcomeStory.nodes.some((item) => item.nodeId === nextId)) setStoryNodeId(nextId);
            else setStoryVisible(false);
          };

          return (
            <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 ${SCRIM}`}>
              <div
                className={`relative flex min-h-[min(78vh,680px)] w-full max-w-3xl flex-col justify-end overflow-hidden shadow-2xl ${PANEL} ${CUT}`}
              >
                {node.backgroundUrl && (
                  <img src={node.backgroundUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-app)] via-[var(--bg-app)]/60 to-transparent" />

                <div className="relative z-10 p-6 sm:p-8">
                  <div className="mb-6 flex items-start justify-between gap-4">
                    <div>
                      <div className={LABEL}>
                        {outcomeStory.outcome === "victory" ? "After the victory" : "After the defeat"}
                      </div>
                      <div className="mt-1.5 font-display text-xl font-black uppercase italic">{outcomeStory.title}</div>
                    </div>
                    <button type="button" onClick={() => setStoryVisible(false)} className={SECONDARY}>
                      Skip
                    </button>
                  </div>

                  <div className="flex items-end gap-5">
                    {node.animationUrl ? (
                      <img
                        src={node.animationUrl}
                        alt={`${node.characterName} animation`}
                        className="max-h-48 w-32 shrink-0 object-contain sm:max-h-64 sm:w-44"
                      />
                    ) : node.portraitUrl ? (
                      <img
                        src={node.portraitUrl}
                        alt={node.characterName}
                        className="h-28 w-24 shrink-0 object-contain sm:h-40 sm:w-32"
                      />
                    ) : null}

                    <div className={`min-w-0 flex-1 p-5 sm:p-6 ${PANEL} ${CUT_SM}`}>
                      <div className="font-display text-xs font-black uppercase italic tracking-[0.16em] text-[var(--accent)]">
                        {node.characterName}
                      </div>
                      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed sm:text-base">{node.text}</p>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                        {node.soundUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              const audio = new Audio(node.soundUrl);
                              void audio.play().catch(() => {});
                            }}
                            className={`${SECONDARY} h-8 text-[10px]`}
                          >
                            Play audio
                          </button>
                        ) : (
                          <span />
                        )}

                        <div className="flex flex-wrap justify-end gap-2">
                          {node.choices.length > 0 ? (
                            node.choices.map((choice, index) => (
                              <button
                                key={`${node.nodeId}-${index}`}
                                type="button"
                                onClick={() => moveTo(choice.nextNodeId)}
                                className={`${PRIMARY} h-10`}
                              >
                                {choice.label}
                              </button>
                            ))
                          ) : (
                            <button type="button" onClick={() => moveTo(node.nextNodeId)} className={PRIMARY}>
                              {node.nextNodeId ? "Continue" : "Finish story"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
