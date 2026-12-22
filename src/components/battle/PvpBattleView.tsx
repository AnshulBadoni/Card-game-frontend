import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Loader2,
  Lock,
  ScrollText,
  Swords,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import type {
  PvpBattleMode,
  PvpMatchState,
  PvpRoundResult,
} from "../../api/client";
import type { Performer, PerformerAttributes, UserProfile } from "../../types/game";
import { GameCard } from "../GameCard";
import { PowerMeter } from "./PowerMeter";
import { MediaPlayer } from "../MediaPlayer";
import { playRoundWinChime } from "../../utils/feedback";
import { STAKE_TIERS } from "../../utils/battleStakes";

interface PvpBattleViewProps {
  ownedCards: Performer[];
  fullCatalog: Performer[];
  playerName?: string;
  playerAvatarUrl?: string;
  playerLevel?: number;
  playerCoins?: number;
  onUserUpdated: (user: UserProfile, toastMsg?: string) => void;
  onExit: () => void;
  onGoToShop: () => void;
}

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg-app)]";
const PANEL = "border border-[var(--border-subtle)] bg-[var(--bg-surface)]";
const LABEL =
  "text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]";
const SUB = "text-[var(--text-secondary)]";
const PRIMARY =
  `inline-flex h-10 items-center justify-center gap-2 bg-[var(--accent)] px-5 ` +
  `text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] ` +
  `transition enabled:hover:bg-[var(--accent-hover)] enabled:active:scale-[0.98] ` +
  `disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${CTA_CUT} ${FOCUS}`;
const SECONDARY =
  `inline-flex h-9 items-center justify-center gap-2 border border-[var(--border-subtle)] ` +
  `bg-[var(--bg-surface)] px-3.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] ` +
  `transition enabled:hover:border-[var(--border-strong)] enabled:hover:text-[var(--text-primary)] ` +
  `disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${FOCUS}`;

const PVP_MODES: {
  id: PvpBattleMode;
  title: string;
  desc: string;
  deckSize: number;
}[] = [
  {
    id: "quick_duel",
    title: "Quick Duel",
    desc: "Auto-dealt owned squad. Jump straight in.",
    deckSize: 0,
  },
  {
    id: "best_of_five",
    title: "Best of Five",
    desc: "Bring 5 owned cards.",
    deckSize: 5,
  },
  {
    id: "draft",
    title: "Draft Battle",
    desc: "Pick any 5 cards from the full catalog.",
    deckSize: 5,
  },
  {
    id: "team",
    title: "Team Battle",
    desc: "3-card squad clash.",
    deckSize: 3,
  },
];

const ATTRS: { key: keyof PerformerAttributes; label: string }[] = [
  { key: "face", label: "Face" },
  { key: "ass", label: "Ass" },
  { key: "kink", label: "Kink" },
  { key: "breasts", label: "Breasts" },
  { key: "nasty", label: "Nasty" },
  { key: "pop", label: "Pop" },
];

const AI_RIVAL_NAMES = [
  "AI Rival — Echo",
  "AI Rival — Nova",
  "AI Rival — Vex",
  "AI Rival — Lynx",
  "AI Rival — Sable",
  "AI Rival — Onyx",
];

const FALLBACK_AVATAR_URLS = [
  "/assets/bots/6b0fe9563e6b184f8159a7e4.png",
  "/assets/bots/6b0fe9563e6b184f8159a7e5.png",
  "/assets/bots/6b0fe9563e6b184f8159a7e6.png",
  "/assets/bots/6b0fe9563e6b184f8159a7e7.png",
];

function buildSimulatedPvpMatch(
  mode: PvpBattleMode,
  ownedCards: Performer[],
  fullCatalog: Performer[],
  selectedIds: string[],
  deckSize: number,
  playerName?: string,
  playerAvatarUrl?: string,
  avatarPool: string[] = FALLBACK_AVATAR_URLS
): PvpMatchState {
  const count = deckSize > 0 ? deckSize : mode === "quick_duel" ? 5 : 3;
  const sourcePool = mode === "draft" ? fullCatalog : ownedCards.length >= count ? ownedCards : fullCatalog;
  const chosenPlayer =
    selectedIds.length >= count
      ? selectedIds
          .map((id) => sourcePool.find((c) => c.id === id))
          .filter((c): c is Performer => Boolean(c))
      : [...sourcePool].sort(() => Math.random() - 0.5).slice(0, count);

  const usedPlayerSet = new Set(chosenPlayer.map((c) => c.id));
  const oppPool = fullCatalog.filter((c) => !usedPlayerSet.has(c.id));
  const chosenOpp = (oppPool.length >= count ? oppPool : fullCatalog)
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, count);

  const playerCardHp: Record<string, number> = {};
  chosenPlayer.forEach((c) => {
    playerCardHp[c.id] = c.hp ?? 6;
  });
  const opponentCardHp: Record<string, number> = {};
  chosenOpp.forEach((c) => {
    opponentCardHp[c.id] = c.hp ?? 6;
  });

  const fakeName = AI_RIVAL_NAMES[Math.floor(Math.random() * AI_RIVAL_NAMES.length)];
  const usableAvatars = avatarPool.filter((u) => u && u !== playerAvatarUrl);
  const oppAvatarPool = usableAvatars.length > 0 ? usableAvatars : FALLBACK_AVATAR_URLS;
  const fakeAvatarUrl = oppAvatarPool[Math.floor(Math.random() * oppAvatarPool.length)];

  return {
    id: `bot-pvp-${Date.now()}`,
    mode,
    status: "active",
    isPrivate: false,
    roomCode: null,
    version: 1,
    role: "player1",
    currentRound: 1,
    maxRounds: mode === "team" ? 3 : 5,
    turnPhase: "pick_lead",
    isMyTurn: true,
    pendingAttribute: null,
    playerName: playerName || "You",
    playerAvatarUrl,
    opponentName: fakeName,
    opponentAvatarUrl: fakeAvatarUrl,
    playerScore: 0,
    opponentScore: 0,
    playerDeck: chosenPlayer,
    opponentDeck: chosenOpp,
    playerCardHp,
    opponentCardHp,
    playerCooldowns: {},
    usedAttributes: [],
    currentRoundModifier: "normal",
    rewardCoins: 150,
    rewardExp: 60,
    latestRoundResult: null,
    opponentJoined: true,
    narrativeLog: [`Matched with ${fakeName}! Your turn to lead Round 1.`],
    turnDeadline: new Date(Date.now() + 45_000).toISOString(),
  };
}

export const PvpBattleView: React.FC<PvpBattleViewProps> = ({
  ownedCards,
  fullCatalog,
  playerName,
  playerAvatarUrl,
  playerLevel = 1,
  playerCoins = 0,
  onUserUpdated,
  onExit,
  onGoToShop,
}) => {
  const [mode, setMode] = useState<PvpBattleMode>("quick_duel");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [match, setMatch] = useState<PvpMatchState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [selectedAttr, setSelectedAttr] = useState<keyof PerformerAttributes>("face");
  const [useAbility, setUseAbility] = useState(false);
  const [doubleDown, setDoubleDown] = useState(false);
  const [activateSpecial, setActivateSpecial] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [clashModal, setClashModal] = useState<PvpRoundResult | null>(null);
  const [clashVideoFull, setClashVideoFull] = useState(false);
  const [stakeCoins, setStakeCoins] = useState(0);
  const [stakeAnimatingAmt, setStakeAnimatingAmt] = useState<number | null>(null);
  const [modifierFlash, setModifierFlash] = useState<"reverse" | "double_damage" | null>(null);
  const [botAvatarPool, setBotAvatarPool] = useState<string[]>(FALLBACK_AVATAR_URLS);

  useEffect(() => {
    if (!match || match.status !== "active") {
      setModifierFlash(null);
      return;
    }
    const mod = match.currentRoundModifier;
    if (mod === "reverse" || mod === "double_damage") {
      setModifierFlash(mod);
      const t = window.setTimeout(() => setModifierFlash(null), 1800);
      return () => window.clearTimeout(t);
    }
    setModifierFlash(null);
  }, [match?.id, match?.currentRound, match?.currentRoundModifier, match?.status]);

  useEffect(() => {
    if (!match || match.status !== "active") return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [match]);

  useEffect(() => {
    let active = true;
    api.users
      .avatars()
      .then((res) => {
        if (!active || !res.avatars?.length) return;
        const urls = res.avatars.map((a) => a.imageUrl).filter(Boolean);
        if (urls.length > 0) setBotAvatarPool(urls);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [showVersus, setShowVersus] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(45);
  const [queueSecondsLeft, setQueueSecondsLeft] = useState<number>(120);

  const lastSeenRoundRef = useRef<number>(0);
  const rewardedAppliedRef = useRef<boolean>(false);
  const versusShownForIdRef = useRef<string | null>(null);
  const botMatchTimerRef = useRef<number | null>(null);
  const simOppLeadCardRef = useRef<Performer | null>(null);

  const modeCfg = useMemo(
    () => PVP_MODES.find((m) => m.id === mode) ?? PVP_MODES[0],
    [mode]
  );

  const cardPool = mode === "draft" ? fullCatalog : ownedCards;

  // Reset selected deck when switching modes
  useEffect(() => {
    if (modeCfg.deckSize === 0) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(cardPool.slice(0, modeCfg.deckSize).map((c) => c.id));
  }, [mode, modeCfg.deckSize, cardPool]);

  // Keep selectedAttr valid against usedAttributes
  useEffect(() => {
    if (!match) return;
    if (match.usedAttributes.includes(selectedAttr)) {
      const next = ATTRS.find((a) => !match.usedAttributes.includes(a.key));
      if (next) setSelectedAttr(next.key);
    }
  }, [match, selectedAttr]);

  // Show round clash modal whenever a new round resolves
  useEffect(() => {
    if (!match?.latestRoundResult) return;
    if (match.latestRoundResult.roundNumber > lastSeenRoundRef.current) {
      lastSeenRoundRef.current = match.latestRoundResult.roundNumber;
      setClashVideoFull(false);
      setClashModal(match.latestRoundResult);
      if (match.latestRoundResult.winner === "player") {
        playRoundWinChime();
      }
    }
  }, [match?.latestRoundResult]);

  // Update countdown timer from turnDeadline
  useEffect(() => {
    if (!match || match.status !== "active" || !match.turnDeadline) {
      setSecondsLeft(45);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(match.turnDeadline!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [match?.id, match?.status, match?.turnDeadline]);

  // Show Versus splash once when a PvP match starts (Round 1 active)
  useEffect(() => {
    if (!match || match.status !== "active" || match.currentRound !== 1) return;
    if (versusShownForIdRef.current === match.id) return;
    versusShownForIdRef.current = match.id;
    setShowVersus(true);
    const id = window.setTimeout(() => setShowVersus(false), 2600);
    return () => window.clearTimeout(id);
  }, [match?.id, match?.status, match?.currentRound]);

  // 2-minute Quick Match timer + realistic player-bot fallback if no real player joins
  useEffect(() => {
    if (!match || match.status !== "waiting" || match.isPrivate) {
      setQueueSecondsLeft(120);
      return;
    }
    setQueueSecondsLeft(120);
    const interval = window.setInterval(() => {
      setQueueSecondsLeft((prev) => {
        const next = Math.max(0, prev - 1);
        // Match with a realistic bot disguised as a player after 12s (well under 2 min)
        if (next === 108) {
          const waitingId = match.id;
          api.pvp.cancel(waitingId).catch(() => {});
          setMatch(
            buildSimulatedPvpMatch(
              mode,
              ownedCards,
              fullCatalog,
              selectedIds,
              modeCfg.deckSize,
              playerName,
              playerAvatarUrl,
              botAvatarPool
            )
          );
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [match?.id, match?.status, match?.isPrivate, mode, ownedCards, fullCatalog, selectedIds, modeCfg.deckSize, playerName, playerAvatarUrl, botAvatarPool]);

  // When it's the simulated PvP bot's turn to lead, bot picks a card & attribute after a short delay
  useEffect(() => {
    if (
      !match ||
      !match.id.startsWith("bot-pvp-") ||
      match.status !== "active" ||
      match.isMyTurn ||
      match.turnPhase !== "pick_lead"
    ) {
      return;
    }

    const delayMs = 1200 + Math.floor(Math.random() * 800);
    const id = window.setTimeout(() => {
      setMatch((prev) => {
        if (
          !prev ||
          !prev.id.startsWith("bot-pvp-") ||
          prev.status !== "active" ||
          prev.isMyTurn ||
          prev.turnPhase !== "pick_lead"
        ) {
          return prev;
        }
        const aliveOpp = prev.opponentDeck.filter(
          (c) => (prev.opponentCardHp[c.id] ?? 0) > 0
        );
        if (aliveOpp.length === 0) return prev;
        const botCard = aliveOpp[Math.floor(Math.random() * aliveOpp.length)];
        simOppLeadCardRef.current = botCard;

        const unused = ATTRS.map((a) => a.key).filter(
          (k) => !prev.usedAttributes.includes(k)
        );
        const attrPool = unused.length > 0 ? unused : ATTRS.map((a) => a.key);
        const botAttr = [...attrPool].sort(
          (a, b) => (botCard.attributes[b] ?? 0) - (botCard.attributes[a] ?? 0)
        )[0];

        return {
          ...prev,
          turnPhase: "pick_counter",
          pendingAttribute: botAttr,
          isMyTurn: true,
          turnDeadline: new Date(Date.now() + 45_000).toISOString(),
          narrativeLog: [
            ...prev.narrativeLog,
            `${prev.opponentName} challenged ${botAttr.toUpperCase()}! Pick your counter card.`,
          ],
        };
      });
    }, delayMs);

    return () => window.clearTimeout(id);
  }, [match?.id, match?.status, match?.isMyTurn, match?.turnPhase]);

  // Poll when waiting in queue/room OR when waiting for opponent's move OR when timer hit 0
  useEffect(() => {
    if (!match || match.id.startsWith("bot-pvp-")) return;
    const shouldPoll =
      match.status === "waiting" ||
      (match.status === "active" && (!match.isMyTurn || secondsLeft === 0));

    if (!shouldPoll) return;

    let cancelled = false;
    api.pvp
      .active()
      .then((res) => {
        if (!cancelled && res.match) {
          if (stakeCoins > 0) {
        setStakeAnimatingAmt(stakeCoins);
        window.setTimeout(() => setStakeAnimatingAmt(null), 1100);
      }
      setMatch(res.match);
        }
      })
      .catch(() => {});

    const poll = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await api.pvp.get(match.id);
        if (cancelled) return;
        if (stakeCoins > 0) {
        setStakeAnimatingAmt(stakeCoins);
        window.setTimeout(() => setStakeAnimatingAmt(null), 1100);
      }
      setMatch(res.match);
        if (res.user && !rewardedAppliedRef.current) {
          rewardedAppliedRef.current = true;
          onUserUpdated(res.user);
        }
      } catch {
        // Ignore transient poll errors; next tick will retry
      }
    };

    const interval = window.setInterval(poll, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [match?.id, match?.status, match?.isMyTurn, secondsLeft, onUserUpdated]);

  const toggleCard = (id: string) => {
    if (modeCfg.deckSize === 0) return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= modeCfg.deckSize) return prev;
      return [...prev, id];
    });
  };

  const getDeckPayload = (): string[] | undefined => {
    if (modeCfg.deckSize === 0) return undefined;
    return selectedIds;
  };

  const resetMatchRefs = () => {
    lastSeenRoundRef.current = 0;
    rewardedAppliedRef.current = false;
    setClashModal(null);
    setConfirmForfeit(false);
    setError(null);
  };

  const handleQuickMatch = async () => {
    setLoading(true);
    resetMatchRefs();
    try {
      const res = await api.pvp.quickMatch({
        mode,
        playerCardIds: getDeckPayload(),
        stakeCoins,
      });
      if (stakeCoins > 0) {
        setStakeAnimatingAmt(stakeCoins);
        window.setTimeout(() => setStakeAnimatingAmt(null), 1100);
      }
      setMatch(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join Quick Match");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    setLoading(true);
    resetMatchRefs();
    try {
      const res = await api.pvp.createRoom({
        mode,
        playerCardIds: getDeckPayload(),
        stakeCoins,
      });
      if (stakeCoins > 0) {
        setStakeAnimatingAmt(stakeCoins);
        window.setTimeout(() => setStakeAnimatingAmt(null), 1100);
      }
      setMatch(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create room");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) {
      setError("Enter a room code to join");
      return;
    }
    setLoading(true);
    resetMatchRefs();
    try {
      const res = await api.pvp.joinRoom({
        roomCode: code,
        playerCardIds: getDeckPayload(),
        stakeCoins,
      });
      if (stakeCoins > 0) {
        setStakeAnimatingAmt(stakeCoins);
        window.setTimeout(() => setStakeAnimatingAmt(null), 1100);
      }
      setMatch(res.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join room");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrForfeit = async () => {
    if (!match) {
      onExit();
      return;
    }
    if (match.id.startsWith("bot-pvp-")) {
      if (botMatchTimerRef.current) {
        window.clearTimeout(botMatchTimerRef.current);
        botMatchTimerRef.current = null;
      }
      setMatch(null);
      setConfirmForfeit(false);
      return;
    }
    if (match.status === "completed" || match.status === "cancelled") {
      setMatch(null);
      return;
    }
    setLoading(true);
    try {
      const res = await api.pvp.cancel(match.id);
      if (res.user && !rewardedAppliedRef.current) {
        rewardedAppliedRef.current = true;
        onUserUpdated(res.user);
      }
      if (res.match.status === "cancelled") {
        setMatch(null);
      } else {
        if (stakeCoins > 0) {
        setStakeAnimatingAmt(stakeCoins);
        window.setTimeout(() => setStakeAnimatingAmt(null), 1100);
      }
      setMatch(res.match);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel match");
    } finally {
      setLoading(false);
      setConfirmForfeit(false);
    }
  };

  const handlePlayCard = useCallback(
    async (cardId: string) => {
      if (!match || !match.isMyTurn || loading) return;

      // Simulated PvP player-bot turn-based resolution
      if (match.id.startsWith("bot-pvp-")) {
        const playerCard = match.playerDeck.find((c) => c.id === cardId);
        if (!playerCard) return;
        const aliveOpp = match.opponentDeck.filter(
          (c) => (match.opponentCardHp[c.id] ?? 0) > 0
        );
        if (aliveOpp.length === 0) return;

        const resolveRound = (
          prev: PvpMatchState,
          oppCard: Performer,
          attr: keyof PerformerAttributes
        ): PvpMatchState => {
          const pVal = playerCard.attributes[attr] ?? 75;
          const oVal = oppCard.attributes[attr] ?? 75;
          const isReverse = prev.currentRoundModifier === "reverse";
          const dmg = 2;
          let winner: "player" | "opponent" | "draw" = "draw";
          if (pVal !== oVal) {
            const playerHigher = pVal > oVal;
            winner = isReverse
              ? playerHigher
                ? "opponent"
                : "player"
              : playerHigher
              ? "player"
              : "opponent";
          }

          const nextPlayerHp = { ...prev.playerCardHp };
          const nextOppHp = { ...prev.opponentCardHp };
          if (winner === "player") {
            nextOppHp[oppCard.id] = Math.max(
              0,
              (nextOppHp[oppCard.id] ?? 6) - dmg
            );
          } else if (winner === "opponent") {
            nextPlayerHp[playerCard.id] = Math.max(
              0,
              (nextPlayerHp[playerCard.id] ?? 6) - dmg
            );
          }

          const nextPScore =
            prev.playerScore + (winner === "player" ? 1 : 0);
          const nextOScore =
            prev.opponentScore + (winner === "opponent" ? 1 : 0);
          const pAlive = prev.playerDeck.some(
            (c) => (nextPlayerHp[c.id] ?? 0) > 0
          );
          const oAlive = prev.opponentDeck.some(
            (c) => (nextOppHp[c.id] ?? 0) > 0
          );
          const nextRound = prev.currentRound + 1;
          const done =
            nextRound > prev.maxRounds || !pAlive || !oAlive;
          const nextBotLeads = !done && nextRound % 2 === 0;

          const roundSummary = `R${prev.currentRound} (${attr.toUpperCase()}): ${playerCard.name} (${pVal}) vs ${oppCard.name} (${oVal}) — ${
            winner === "player"
              ? "You win!"
              : winner === "opponent"
              ? `${prev.opponentName} wins!`
              : "Draw!"
          }`;

          const winCard = winner === "player" ? playerCard : winner === "opponent" ? oppCard : null;
          const loseCard = winner === "player" ? oppCard : winner === "opponent" ? playerCard : null;
          const winnerVideoUrl = winCard
            ? winCard.winVideoUrls?.[0] ||
              winCard.winVideoUrl ||
              loseCard?.loseVideoUrls?.[0] ||
              loseCard?.loseVideoUrl ||
              null
            : null;

          const roundRes: PvpRoundResult = {
            roundNumber: prev.currentRound,
            attribute: attr,
            playerCard,
            playerValue: pVal,
            opponentCard: oppCard,
            opponentValue: oVal,
            winner,
            damage: winner === "draw" ? 0 : dmg,
            narrative: roundSummary,
            modifier: prev.currentRoundModifier,
            winnerVideoUrl,
            playerHpAfter: nextPlayerHp[playerCard.id] ?? 0,
            opponentHpAfter: nextOppHp[oppCard.id] ?? 0,
          };

          return {
            ...prev,
            status: done ? "completed" : "active",
            version: prev.version + 1,
            winner: done
              ? nextPScore > nextOScore
                ? "player"
                : nextOScore > nextPScore
                ? "opponent"
                : "draw"
              : undefined,
            currentRound: done ? prev.currentRound : nextRound,
            turnPhase: "pick_lead",
            isMyTurn: !done && !nextBotLeads,
            pendingAttribute: null,
            playerScore: nextPScore,
            opponentScore: nextOScore,
            playerCardHp: nextPlayerHp,
            opponentCardHp: nextOppHp,
            playerCooldowns: {
              ...prev.playerCooldowns,
              [playerCard.id]: prev.currentRound + 1,
            },
            usedAttributes: [...prev.usedAttributes, attr],
            latestRoundResult: roundRes,
            turnDeadline: done
              ? null
              : new Date(Date.now() + 45_000).toISOString(),
            narrativeLog: nextBotLeads
              ? [
                  ...prev.narrativeLog,
                  roundSummary,
                  `${prev.opponentName} is leading Round ${nextRound}…`,
                ]
              : [...prev.narrativeLog, roundSummary],
          };
        };

        // Player is countering bot's lead -> resolves immediately
        if (match.turnPhase === "pick_counter" && match.pendingAttribute) {
          const leadCard =
            simOppLeadCardRef.current &&
            (match.opponentCardHp[simOppLeadCardRef.current.id] ?? 0) > 0
              ? simOppLeadCardRef.current
              : aliveOpp[0];
          simOppLeadCardRef.current = null;
          setMatch((prev) =>
            prev ? resolveRound(prev, leadCard, match.pendingAttribute!) : prev
          );
          return;
        }

        // Player led -> bot thinks and counters after 1.1-1.9s
        const attr: keyof PerformerAttributes = selectedAttr;
        const oppCard = [...aliveOpp].sort(
          (a, b) => (b.attributes[attr] ?? 0) - (a.attributes[attr] ?? 0)
        )[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * aliveOpp.length)];

        setLoading(true);
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                isMyTurn: false,
                narrativeLog: [
                  ...prev.narrativeLog,
                  `You led with ${playerCard.name} (${attr.toUpperCase()}). ${prev.opponentName} is choosing a counter…`,
                ],
              }
            : prev
        );

        const delayMs = 1100 + Math.floor(Math.random() * 800);
        botMatchTimerRef.current = window.setTimeout(() => {
          setMatch((prev) =>
            prev && prev.id.startsWith("bot-pvp-")
              ? resolveRound(prev, oppCard, attr)
              : prev
          );
          setLoading(false);
        }, delayMs);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const attrToSend =
          match.turnPhase === "pick_lead" ? selectedAttr : undefined;
        const res = await api.pvp.play(match.id, {
          cardId,
          attribute: attrToSend,
          useAbility,
          activateSpecial,
          doubleDown: doubleDown && !match.playerDoubleDownUsed,
          idempotencyKey: `pvp-${match.id}-r${match.currentRound}-${match.turnPhase}-${cardId}`,
        });
        if (stakeCoins > 0) {
        setStakeAnimatingAmt(stakeCoins);
        window.setTimeout(() => setStakeAnimatingAmt(null), 1100);
      }
      setMatch(res.match);
        setUseAbility(false);
        setActivateSpecial(false);
        setDoubleDown(false);
        if (res.user && !rewardedAppliedRef.current) {
          rewardedAppliedRef.current = true;
          onUserUpdated(res.user);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to play card");
      } finally {
        setLoading(false);
      }
    },
    [match, loading, selectedAttr, useAbility, activateSpecial, doubleDown, stakeCoins, onUserUpdated]
  );

  const copyRoomCode = async () => {
    if (!match?.roomCode) return;
    try {
      await navigator.clipboard.writeText(match.roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  };

  /* ────────────────── WAITING LOBBY (QUEUE / ROOM) ────────────────── */
  if (match && match.status === "waiting") {
    return (
      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center bg-[var(--bg-app)] px-4 pb-24 text-[var(--text-primary)]">
        <div className={`w-full max-w-md p-6 text-center ${PANEL} ${CUT}`}>
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[var(--accent)]" />
          <h2 className="mt-4 font-display text-2xl font-black uppercase italic">
            {match.isPrivate ? "Waiting for Friend" : "Searching for Opponent"}
          </h2>
          <p className={`mt-1 text-xs ${SUB}`}>
            Mode:{" "}
            <strong className="text-[var(--text-primary)]">
              {PVP_MODES.find((m) => m.id === match.mode)?.title ?? match.mode}
            </strong>
          </p>

          {!match.isPrivate && (
            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={SUB}>Matchmaking Timer</span>
                <span className="tabular-nums text-[var(--accent)]">
                  {Math.floor(queueSecondsLeft / 60)}:
                  {String(queueSecondsLeft % 60).padStart(2, "0")} / 2:00
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-1000"
                  style={{ width: `${((120 - queueSecondsLeft) / 120) * 100}%` }}
                />
              </div>
            </div>
          )}

          {match.isPrivate && match.roomCode && (
            <div className="mt-5 border border-[var(--border-subtle)] bg-[var(--bg-app)] p-4">
              <div className={LABEL}>Share Room Code</div>
              <div className="mt-1 flex items-center justify-center gap-3">
                <span className="font-display text-3xl font-black tracking-[0.25em] text-[var(--accent)]">
                  {match.roomCode}
                </span>
                <button
                  type="button"
                  onClick={copyRoomCode}
                  className={SECONDARY}
                  title="Copy room code"
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleCancelOrForfeit}
            className={`${SECONDARY} mt-6 w-full`}
          >
            Cancel
          </button>
        </div>
      </main>
    );
  }

  /* ────────────────── ACTIVE / COMPLETED PVP ARENA ────────────────── */
  if (match) {
    const finished = match.status === "completed";
    const alivePlayer = match.playerDeck.filter(
      (c) => (match.playerCardHp[c.id] ?? 0) > 0
    );
    const anyReady = alivePlayer.some(
      (c) => (match.playerCooldowns[c.id] ?? 0) < match.currentRound
    );
    const won = match.winner === "player";
    const draw = match.winner === "draw";

    return (
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-app)] pb-24 text-[var(--text-primary)]">
        {/* Top Scoreboard HUD */}
        <header className="relative z-30 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 sm:px-5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="font-display text-3xl font-black italic leading-none tabular-nums text-[var(--accent)]">
                {match.playerScore}
              </span>
              <div className="min-w-0">
                <div className="truncate text-[10px] font-black uppercase tracking-wider">
                  {match.playerName} (You)
                </div>
                <div className={`text-[10px] ${SUB}`}>
                  {alivePlayer.length}/{match.playerDeck.length} alive
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center border-x border-[var(--border-subtle)] px-3 text-center sm:px-5">
              <span className={`text-[9px] ${LABEL}`}>Online PvP</span>
              <div className="flex items-center gap-2 font-display text-sm font-black uppercase italic tabular-nums">
                <span>
                  RD {Math.min(match.currentRound, match.maxRounds)}/{match.maxRounds}
                </span>
                {!finished && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs ${
                      secondsLeft <= 12 ? "text-rose-500" : SUB
                    }`}
                  >
                    <Clock size={12} />
                    {secondsLeft}s
                  </span>
                )}
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-2.5">
              <div className="hidden min-w-0 text-right sm:block">
                <div className="flex items-center justify-end gap-1.5 truncate text-[10px] font-black uppercase tracking-wider">
                  {match.id.startsWith("bot-pvp-") && (
                    <span className="border border-amber-500/40 bg-amber-500/15 px-1 py-0.5 text-[8px] font-black text-amber-300">
                      AI
                    </span>
                  )}
                  <span className="truncate">{match.opponentName}</span>
                </div>
                <div className={`text-[10px] ${SUB}`}>
                  {
                    match.opponentDeck.filter(
                      (c) => (match.opponentCardHp[c.id] ?? 0) > 0
                    ).length
                  }
                  /{match.opponentDeck.length} alive
                </div>
              </div>
              <span className="font-display text-3xl font-black italic leading-none tabular-nums text-rose-500">
                {match.opponentScore}
              </span>

              <div className="relative flex items-center gap-1 pl-1">
                <button
                  type="button"
                  onClick={() => setShowLog((v) => !v)}
                  title="Battle log"
                  className={`${SECONDARY} h-8 w-8 !px-0`}
                >
                  <ScrollText size={14} />
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    finished
                      ? void handleCancelOrForfeit()
                      : setConfirmForfeit(true)
                  }
                  className={`h-8 border px-2.5 text-[10px] font-black uppercase tracking-wider transition border-[var(--border-subtle)] bg-[var(--bg-app)] ${SUB} hover:border-rose-500 hover:text-rose-500`}
                >
                  {finished ? "Exit" : "Leave"}
                </button>

                {showLog && (
                  <div className={`absolute right-0 top-10 z-40 w-80 shadow-xl ${PANEL}`}>
                    <div
                      className={`border-b border-[var(--border-subtle)] px-3 py-2 ${LABEL}`}
                    >
                      Match Log ({match.narrativeLog.length})
                    </div>
                    <ol className="max-h-64 divide-y divide-[var(--border-subtle)] overflow-y-auto">
                      {[...match.narrativeLog].reverse().map((line, idx) => (
                        <li key={idx} className={`px-3 py-2 text-xs leading-relaxed ${SUB}`}>
                          {line}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {error && (
          <div className="flex items-center justify-between border-b border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-400">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* Arena Body */}
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto px-4 py-3 sm:px-6">
          {!finished && match.currentRoundModifier && match.currentRoundModifier !== "normal" && (
            <div
              className={`flex items-center justify-center gap-2 border px-3 py-1.5 text-xs font-black uppercase tracking-wider ${
                match.currentRoundModifier === "reverse"
                  ? "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-300"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-300"
              }`}
            >
              {match.currentRoundModifier === "reverse"
                ? "Reverse Round — Lowest Stat Wins!"
                : "Overcharge Round — 2× Strike Damage!"}
            </div>
          )}
          {/* Opponent Squad Row */}
          <div>
            <div className={`mb-1.5 ${LABEL}`}>
              {match.opponentName}'s Squad
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {match.opponentDeck.map((card) => {
                const hp = match.opponentCardHp[card.id] ?? 0;
                const dead = hp <= 0;
                return (
                  <div
                    key={card.id}
                    className={`relative border p-1.5 ${
                      dead
                        ? "border-rose-500/30 bg-[var(--bg-surface)] opacity-45"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                      <span className="truncate">{card.name}</span>
                      <span className={dead ? "text-rose-500" : "text-emerald-400"}>
                        {hp} HP
                      </span>
                    </div>
                    <div className={`mt-0.5 text-[9px] uppercase ${SUB}`}>
                      {card.cardType ?? "CARD"} · OVR {card.overall}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Turn Banner / Attribute Picker OR Match Result */}
          {finished ? (
            <div className={`mx-auto w-full max-w-lg p-6 text-center ${PANEL} ${CUT}`}>
              <img
                src="/assets/icons/battle-trophy.jpg"
                alt=""
                className={`mx-auto h-14 w-14 rounded-lg object-cover ${
                  won ? "" : draw ? "opacity-85" : "grayscale opacity-60"
                }`}
              />
              <h2 className="mt-2 font-display text-3xl font-black uppercase italic">
                {won ? "Victory!" : draw ? "Draw!" : "Defeat"}
              </h2>
              <p className={`mt-1 text-xs ${SUB}`}>
                Final Score: {match.playerScore} – {match.opponentScore}
                {match.forfeitedBy === "opponent"
                  ? ` · ${match.opponentName} forfeited`
                  : match.forfeitedBy === "player"
                  ? " · You forfeited"
                  : ""}
              </p>
              <div className="mt-4 flex justify-center gap-4 text-xs font-black uppercase">
                <span className="text-[var(--accent)]">+{match.rewardCoins} Coins</span>
                <span className="text-emerald-400">+{match.rewardExp} EXP</span>
              </div>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMatch(null);
                    resetMatchRefs();
                  }}
                  className={PRIMARY}
                >
                  Play Again
                </button>
                <button type="button" onClick={onExit} className={SECONDARY}>
                  Back to Arena
                </button>
              </div>
            </div>
          ) : (
            <div className={`p-3 ${PANEL}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className={LABEL}>
                    {match.isMyTurn ? "Your Turn" : `Waiting for ${match.opponentName}`}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold">
                    {match.isMyTurn && match.turnPhase === "pick_lead"
                      ? "Choose an attribute below, then click a card to lead the round."
                      : match.isMyTurn && match.turnPhase === "pick_counter"
                      ? `${match.opponentName} challenged ${match.pendingAttribute?.toUpperCase()}! Pick your counter card.`
                      : match.turnPhase === "pick_lead"
                      ? `${match.opponentName} is choosing a card and attribute…`
                      : `${match.opponentName} is choosing a counter card…`}
                  </p>
                </div>

                {match.isMyTurn && (
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-[11px] font-bold">
                      <input
                        type="checkbox"
                        checked={useAbility}
                        onChange={(e) => setUseAbility(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      <span>Use Type Ability (BRAT / SLUT)</span>
                    </label>
                    <button
                      type="button"
                      disabled={Boolean(match.playerDoubleDownUsed)}
                      onClick={() => setDoubleDown((v) => !v)}
                      className={`border px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        doubleDown && !match.playerDoubleDownUsed
                          ? "border-amber-400 bg-amber-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.45)]"
                          : "border-amber-500/40 bg-[var(--bg-app)] text-amber-300 hover:border-amber-400"
                      }`}
                    >
                      {match.playerDoubleDownUsed
                        ? "Double Down Used"
                        : doubleDown
                        ? "BLUFF ARMED · 2× DMG & +50%G"
                        : "Double Down Bluff (2× / +50%G)"}
                    </button>
                  </div>
                )}
              </div>

              {match.isMyTurn && doubleDown && !match.playerDoubleDownUsed && (
                <div className="mt-2 border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold text-amber-300">
                  High-Stakes Bluff Armed: Winning this round deals 2× heart damage &amp; boosts Gold reward by +50%. Pick your card to lock it in!
                </div>
              )}

              {match.isMyTurn && !finished && (() => {
                const readyCard =
                  alivePlayer.find((c) => (match.playerCooldowns[c.id] ?? 0) < match.currentRound && c.specialAbility?.enabled) ??
                  alivePlayer.find((c) => c.specialAbility?.enabled);
                if (!readyCard?.specialAbility?.enabled) return null;
                return (
                  <div className="mt-2">
                    <PowerMeter
                      power={match.playerPower ?? 0}
                      ability={readyCard.specialAbility}
                      currentRound={match.currentRound}
                      cooldownUntilRound={match.playerSpecialCooldowns?.[readyCard.id] ?? 0}
                      armed={activateSpecial}
                      disabled={loading}
                      onToggleArm={() => setActivateSpecial((v) => !v)}
                    />
                  </div>
                );
              })()}

              {match.isMyTurn && match.turnPhase === "pick_lead" && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ATTRS.map((attr) => {
                    const used = match.usedAttributes.includes(attr.key);
                    const active = selectedAttr === attr.key;
                    return (
                      <button
                        key={attr.key}
                        type="button"
                        disabled={used}
                        onClick={() => setSelectedAttr(attr.key)}
                        className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider border transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        {attr.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {match.isMyTurn && match.turnPhase === "pick_counter" && match.pendingAttribute && (
                <div className="mt-2 inline-flex items-center gap-2 border border-[var(--accent)] bg-[var(--accent)]/10 px-3 py-1 text-xs font-black uppercase text-[var(--accent)]">
                  <Swords size={13} />
                  <span>Active Stat: {match.pendingAttribute.toUpperCase()}</span>
                </div>
              )}
            </div>
          )}

          {/* Player Hand */}
          <div>
            <div className={`mb-1.5 ${LABEL}`}>Your Hand</div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
              {match.playerDeck.map((card) => {
                const hp = match.playerCardHp[card.id] ?? 0;
                const dead = hp <= 0;
                const cdUntil = match.playerCooldowns[card.id] ?? 0;
                const onCooldown = anyReady && cdUntil >= match.currentRound;
                const disabled =
                  finished || !match.isMyTurn || loading || dead || onCooldown;
                return (
                  <div key={card.id} className="relative flex flex-col gap-1">
                    <div className="relative">
                      <GameCard
                        card={card}
                        alwaysShowStats
                        cooldownTurns={
                          anyReady && onCooldown
                            ? cdUntil - match.currentRound + 1
                            : 0
                        }
                        disabled={disabled}
                        onClick={disabled ? undefined : () => handlePlayCard(card.id)}
                        className={`!w-full !min-w-0 !max-w-full !h-auto !min-h-[12rem] aspect-[8/11] ${
                          dead || onCooldown ? "opacity-40" : ""
                        }`}
                      />
                      {!dead && onCooldown && (
                        <div className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 z-20 border border-amber-400/60 bg-black/85 py-1 text-center text-[10px] font-black uppercase tracking-wider text-amber-300">
                          Recovering · {cdUntil - match.currentRound + 1} Rd
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between px-1 text-[10px] font-bold">
                      <span className={dead ? "text-rose-500" : "text-emerald-400"}>
                        {dead ? "KO" : `${hp} HP`}
                      </span>
                      {onCooldown ? (
                        <span className="text-amber-400 font-black">
                          CD {cdUntil - match.currentRound + 1} Rd
                        </span>
                      ) : (
                        !dead && <span className="text-[var(--text-muted)]">Ready</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* PvP Versus Splash Screen with Both Avatars */}
        {showVersus && (
          <div
            onClick={() => setShowVersus(false)}
            role="dialog"
            aria-modal="true"
            aria-label="PvP Matchup"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md cursor-pointer"
          >
            <div className="w-full max-w-2xl text-center">
              <div className="text-[11px] font-black uppercase tracking-[0.26em] text-[var(--accent)]">
                Online PvP · {PVP_MODES.find((m) => m.id === match.mode)?.title ?? match.mode}
              </div>

              <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
                {/* Player */}
                <div className="flex flex-col items-center gap-3">
                  <div className="h-28 w-28 overflow-hidden rounded-2xl border-2 border-[var(--accent)] bg-[#14161a] shadow-2xl sm:h-36 sm:w-36">
                    {match.playerAvatarUrl || playerAvatarUrl ? (
                      <img
                        src={match.playerAvatarUrl || playerAvatarUrl}
                        alt={match.playerName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center font-display text-4xl font-black text-[var(--accent)]">
                        {(match.playerName || playerName || "Y").slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="max-w-full truncate font-display text-lg font-black uppercase italic text-white sm:text-2xl">
                    {match.playerName || playerName || "You"}
                  </div>
                </div>

                {/* VS */}
                <div className="flex flex-col items-center">
                  <span className="font-display text-4xl font-black italic tracking-tighter text-[var(--accent)] sm:text-5xl">
                    VS
                  </span>
                </div>

                {/* Opponent */}
                <div className="flex flex-col items-center gap-3">
                  <div className="h-28 w-28 overflow-hidden rounded-2xl border-2 border-rose-500 bg-[#14161a] shadow-2xl sm:h-36 sm:w-36">
                    {match.opponentAvatarUrl || match.opponentDeck[0]?.portraitUrl ? (
                      <img
                        src={match.opponentAvatarUrl || match.opponentDeck[0]?.portraitUrl}
                        alt={match.opponentName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center font-display text-4xl font-black text-rose-400">
                        {match.opponentName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="max-w-full truncate font-display text-lg font-black uppercase italic text-white sm:text-2xl">
                    {match.opponentName}
                  </div>
                </div>
              </div>

              <div className="mt-7 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">
                Tap anywhere to enter arena
              </div>
            </div>
          </div>
        )}

        {/* Round Clash Result Modal (with HP drop + winning/losing card video) */}
        {clashModal && (() => {
          const pMaxHp = clashModal.playerCard.hp ?? 6;
          const oMaxHp = clashModal.opponentCard.hp ?? 6;
          const pHpNow =
            clashModal.playerHpAfter ??
            match.playerCardHp[clashModal.playerCard.id] ??
            0;
          const oHpNow =
            clashModal.opponentHpAfter ??
            match.opponentCardHp[clashModal.opponentCard.id] ??
            0;
          const pHpPct = Math.max(0, Math.min(100, Math.round((pHpNow / Math.max(1, pMaxHp)) * 100)));
          const oHpPct = Math.max(0, Math.min(100, Math.round((oHpNow / Math.max(1, oMaxHp)) * 100)));

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-5 backdrop-blur-md">
              {clashModal.winnerVideoUrl && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-55">
                  <MediaPlayer
                    url={clashModal.winnerVideoUrl}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/75" />
                </div>
              )}

              <div className="relative z-10 flex w-full max-w-2xl flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  {clashModal.winnerVideoUrl ? (
                    <button
                      type="button"
                      onClick={() => setClashVideoFull((v) => !v)}
                      className={SECONDARY}
                    >
                      {clashVideoFull ? "Show Details" : "Watch Video"}
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => setClashModal(null)}
                    className={PRIMARY}
                  >
                    Continue
                  </button>
                </div>

                {!clashVideoFull && (
                  <div className={`w-full p-4 sm:p-6 ${PANEL} ${CUT}`}>
                    <div className="text-center">
                      <div className={LABEL}>
                        Round {clashModal.roundNumber} · {clashModal.attribute.toUpperCase()}
                      </div>
                      <h3
                        className={`mt-1 font-display text-2xl sm:text-3xl font-black uppercase italic ${
                          clashModal.winner === "player"
                            ? "text-emerald-400"
                            : clashModal.winner === "opponent"
                            ? "text-rose-400"
                            : ""
                        }`}
                      >
                        {clashModal.winner === "player"
                          ? "You Won the Round!"
                          : clashModal.winner === "opponent"
                          ? `${match.opponentName} Won the Round`
                          : "Round Draw"}
                      </h3>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {/* Player Side */}
                      <div className="border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={clashModal.playerCard.portraitUrl}
                            alt={clashModal.playerCard.name}
                            referrerPolicy="no-referrer"
                            className="h-16 w-12 shrink-0 object-cover object-top"
                          />
                          <div className="min-w-0 flex-1">
                            <div className={LABEL}>You</div>
                            <div className="truncate text-xs font-bold">
                              {clashModal.playerCard.name}
                            </div>
                            <div className="text-xl font-black tabular-nums text-[var(--accent)]">
                              {clashModal.playerValue}
                            </div>
                          </div>
                        </div>
                        <div className="mt-2">
                          <div className="mb-1 flex items-center justify-between text-[10px] font-bold tabular-nums">
                            <span className={pHpNow <= 0 ? "text-rose-400" : "text-emerald-400"}>
                              {pHpNow <= 0 ? "KO" : `${pHpNow}/${pMaxHp} HP`}
                            </span>
                            {clashModal.winner === "opponent" && clashModal.damage > 0 && (
                              <span className="text-rose-400">-{clashModal.damage} HP</span>
                            )}
                          </div>
                          <div className="h-2 w-full overflow-hidden bg-white/10">
                            <div
                              className="h-full bg-emerald-400 transition-all duration-500"
                              style={{ width: `${pHpPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Opponent Side */}
                      <div className="border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={clashModal.opponentCard.portraitUrl}
                            alt={clashModal.opponentCard.name}
                            referrerPolicy="no-referrer"
                            className="h-16 w-12 shrink-0 object-cover object-top"
                          />
                          <div className="min-w-0 flex-1">
                            <div className={LABEL}>{match.opponentName}</div>
                            <div className="truncate text-xs font-bold">
                              {clashModal.opponentCard.name}
                            </div>
                            <div className="text-xl font-black tabular-nums text-rose-400">
                              {clashModal.opponentValue}
                            </div>
                          </div>
                        </div>
                        <div className="mt-2">
                          <div className="mb-1 flex items-center justify-between text-[10px] font-bold tabular-nums">
                            <span className={oHpNow <= 0 ? "text-rose-400" : "text-emerald-400"}>
                              {oHpNow <= 0 ? "KO" : `${oHpNow}/${oMaxHp} HP`}
                            </span>
                            {clashModal.winner === "player" && clashModal.damage > 0 && (
                              <span className="text-rose-400">-{clashModal.damage} HP</span>
                            )}
                          </div>
                          <div className="h-2 w-full overflow-hidden bg-white/10">
                            <div
                              className="h-full bg-rose-400 transition-all duration-500"
                              style={{ width: `${oHpPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className={`mt-3 text-center text-xs leading-relaxed ${SUB}`}>
                      {clashModal.narrative}
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
        {modifierFlash && (
          <div
            aria-live="assertive"
            className={`pointer-events-none fixed inset-0 z-50 grid place-items-center animate-pulse ${
              modifierFlash === "reverse" ? "bg-cyan-500/20" : "bg-amber-500/20"
            }`}
          >
            <div
              className={`border-2 px-6 py-4 text-center shadow-2xl backdrop-blur-md ${
                modifierFlash === "reverse"
                  ? "border-cyan-400 bg-slate-950/90 text-cyan-200"
                  : "border-amber-400 bg-slate-950/90 text-amber-200"
              } ${CUT}`}
            >
              <div className="text-[10px] font-black uppercase tracking-[0.28em]">
                Special Round Modifier
              </div>
              <div className="mt-1 font-display text-2xl sm:text-3xl font-black italic uppercase">
                {modifierFlash === "reverse"
                  ? "Reverse Round — Lowest Stat Wins!"
                  : "2× Damage Round!"}
              </div>
            </div>
          </div>
        )}
        {stakeAnimatingAmt !== null && (
          <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-black/55 backdrop-blur-[2px]">
            <div className={`flex flex-col items-center gap-2 border border-amber-400/60 bg-slate-950/95 px-6 py-4 text-amber-300 shadow-2xl animate-bounce ${CUT}`}>
              <div className="flex items-center gap-2">
                <img src="/assets/icons/gold.png" alt="" className="h-8 w-8 object-contain" />
                <img src="/assets/icons/gold.png" alt="" className="h-9 w-9 object-contain" />
                <img src="/assets/icons/gold.png" alt="" className="h-8 w-8 object-contain" />
              </div>
              <div className="font-display text-xl font-black italic uppercase">
                {stakeAnimatingAmt.toLocaleString()}G Staked!
              </div>
            </div>
          </div>
        )}
        {confirmForfeit && !finished && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm">
            <div className={`w-full max-w-sm border border-rose-500/40 bg-[var(--bg-surface)] p-5 space-y-3 ${CUT}`}>
              <h3 className="font-display text-lg font-black italic uppercase text-rose-400">
                Forfeit Ranked Match?
              </h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Leaving an active Online PvP match counts as a <strong>Forfeit Loss</strong>, reduces your account{" "}
                <strong className="text-rose-400">-25 EXP</strong>, lowers your Ranked Rating, and forfeits any Gold stake.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmForfeit(false)}
                  className={`${SECONDARY} flex-1 h-10`}
                >
                  Stay in Match
                </button>
                <button
                  type="button"
                  onClick={() => void handleCancelOrForfeit()}
                  className={`flex-1 h-10 bg-rose-600 text-xs font-black uppercase text-white hover:bg-rose-500 cursor-pointer ${CTA_CUT}`}
                >
                  Forfeit (-25 EXP)
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  /* ────────────────── PVP SETUP LOBBY ────────────────── */
  const deckReady =
    modeCfg.deckSize === 0
      ? ownedCards.length >= 1
      : selectedIds.length === modeCfg.deckSize;

  return (
    <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-app)] pb-24 text-[var(--text-primary)]">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onExit} className={SECONDARY} aria-label="Back">
            <ChevronLeft size={16} />
            <span>Bots</span>
          </button>
          <div>
            <h1 className="font-display text-lg font-black uppercase italic leading-none">
              Online PvP Arena
            </h1>
            <p className={`mt-0.5 text-[11px] ${SUB}`}>
              Play live against real players via Quick Match or Private Room Code
            </p>
          </div>
        </div>
      </header>

      {error && (
        <div className="flex items-center justify-between border-b border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-400">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        {/* Mode Picker */}
        <div className={LABEL}>1. Select Battle Mode</div>
        <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {PVP_MODES.map((m) => {
            const active = m.id === mode;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`border p-3 text-left transition cursor-pointer ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="font-display text-sm font-black uppercase italic">
                  {m.title}
                </div>
                <p className={`mt-1 text-[11px] ${SUB}`}>{m.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Stake / Wager Picker right above Matchmaking Actions */}
        <div className={`mt-5 border border-amber-500/30 bg-[var(--bg-surface)] p-3.5 ${CUT}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img src="/assets/icons/gold.png" alt="" className="h-5 w-5 object-contain" />
              <span className="font-display text-xs font-black uppercase italic tracking-wider text-amber-300">
                2. Select Gold Stake (Win More or Lose Bet)
              </span>
            </div>
            <span className="text-xs font-black tabular-nums text-[var(--text-secondary)]">
              Balance: {playerCoins.toLocaleString()}G
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {STAKE_TIERS.map((t) => {
              const lvlLocked = playerLevel < t.minLevel;
              const poor = playerCoins < t.amount;
              const disabled = lvlLocked || poor;
              const selected = stakeCoins === t.amount;
              return (
                <button
                  key={t.amount}
                  type="button"
                  disabled={disabled}
                  onClick={() => setStakeCoins(t.amount)}
                  className={`flex flex-col items-start border p-2.5 text-left transition cursor-pointer ${
                    selected
                      ? "border-amber-400 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:border-amber-400/50"
                  } disabled:opacity-40 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-center gap-1 text-xs font-black uppercase tabular-nums">
                    {lvlLocked ? (
                      <Lock size={12} className="text-rose-400" />
                    ) : t.amount > 0 ? (
                      <img src="/assets/icons/gold.png" alt="" className="h-4 w-4 object-contain" />
                    ) : null}
                    <span>{t.amount === 0 ? "Free" : t.amount}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-bold text-emerald-400">
                    {lvlLocked ? `Unlocks Lv.${t.minLevel}` : t.amount === 0 ? "No Risk" : `Win ${t.payout}G`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Matchmaking Actions */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`p-4 ${PANEL} ${CUT}`}>
            <div className={LABEL}>2A. Quick Match</div>
            <p className={`mt-1 text-xs ${SUB}`}>
              Automatically pair with the next player queued in{" "}
              <strong className="text-[var(--text-primary)]">{modeCfg.title}</strong>.
            </p>
            <button
              type="button"
              disabled={loading || !deckReady}
              onClick={handleQuickMatch}
              className={`${PRIMARY} mt-4 w-full`}
            >
              <img src="/assets/icons/battle-opponent.jpg" alt="" className="h-5 w-5 rounded-sm object-cover" />
              <span>Find Opponent</span>
            </button>
          </div>

          <div className={`p-4 ${PANEL} ${CUT}`}>
            <div className={LABEL}>2B. Play With a Friend</div>
            <p className={`mt-1 text-xs ${SUB}`}>
              Create a private room code or enter a friend's code to join.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading || !deckReady}
                onClick={handleCreateRoom}
                className={SECONDARY}
              >
                Create Room
              </button>
              <input
                type="text"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="ROOM CODE"
                maxLength={12}
                className="h-9 w-32 border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs font-bold uppercase tracking-widest text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                disabled={loading || !roomCodeInput.trim()}
                onClick={handleJoinRoom}
                className={PRIMARY}
              >
                Join Room
              </button>
            </div>
          </div>
        </div>

        {/* Deck Selector (when mode requires picking cards) */}
        {ownedCards.length === 0 && mode !== "draft" && (
          <div className={`mt-5 flex items-center justify-between p-4 ${PANEL}`}>
            <span className={`text-xs ${SUB}`}>
              You need at least 1 owned card for this mode (or switch to Draft Battle).
            </span>
            <button type="button" onClick={onGoToShop} className={SECONDARY}>
              Visit Shop →
            </button>
          </div>
        )}

        {modeCfg.deckSize > 0 && (
          <div className="mt-5">
            <div className="flex items-center justify-between">
              <div className={LABEL}>
                3. Select Squad ({selectedIds.length}/{modeCfg.deckSize})
              </div>
              {cardPool.length < modeCfg.deckSize && (
                <span className="text-xs text-rose-400">
                  Need {modeCfg.deckSize} cards ({cardPool.length} available)
                </span>
              )}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {cardPool.map((card) => {
                const picked = selectedIds.includes(card.id);
                const full = selectedIds.length >= modeCfg.deckSize;
                const disabled = !picked && full;
                return (
                  <GameCard
                    key={card.id}
                    card={card}
                    alwaysShowStats
                    selected={picked}
                    disabled={disabled}
                    onClick={disabled ? undefined : () => toggleCard(card.id)}
                    className={`!w-full !min-w-0 !max-w-full !h-auto !min-h-[13rem] aspect-[8/11] ${
                      disabled ? "opacity-45" : ""
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
