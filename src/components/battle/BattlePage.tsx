import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft, ChevronRight, Clock, FastForward, Lock,
  ScrollText, Search, Sparkles, Swords, X,
} from "lucide-react";
import { api, API_BASE } from "../../api/client";
import type { BackendBattleMode, BackendBattleState, SavedDeckItem } from "../../api/client";
import { evaluateDeckSynergies } from "../../utils/synergyEngine";
import type { BotOpponent, Performer, PerformerAttributes, UserProfile } from "../../types/game";
import { GameCard } from "../GameCard";
import { PowerMeter } from "./PowerMeter";
import { MediaPlayer } from "../MediaPlayer";
import { PvpBattleView } from "./PvpBattleView";
import { CompetitiveHubModal } from "../CompetitiveHubModal";
import { getBotMaxStakeCoins, STAKE_TIERS } from "../../utils/battleStakes";
import { playRoundWinChime } from "../../utils/feedback";

/* ═══════════════════════════════════════════════════════════════
   TYPES & PROPS
   ═══════════════════════════════════════════════════════════════ */

interface BattlePageProps {
  ownedCards: Performer[];
  fullCatalog: Performer[];
  bots: BotOpponent[];
  playerName?: string;
  playerAvatarUrl?: string;
  playerCoins?: number;
  playerLevel?: number;
  playerXpPct?: number;
  playerShards?: number;
  winStreak?: number;
  packPityCounter?: number;
  preselectedCardId?: string | null;
  onClearPreselectedCard?: () => void;
  initialBotId?: string | null;
  initialStoryId?: string | null;
  initialSeasonId?: string | null;
  initialSeasonEncounterId?: string | null;
  initialPvpOpen?: boolean;
  onPvpOpened?: () => void;
  onSeasonBattleStarted?: () => void;
  onUserUpdated: (user: UserProfile, toastMsg?: string) => void;
  onStoryCleared?: (storyId: string) => void;
  onGoToShop: () => void;
}

interface ModeConfig {
  id: BackendBattleMode;
  title: string;
  shortDesc: string;
  deckLabel: string;
  roundsLabel: string;
  deckSize: number;
}

type RoundClashData = NonNullable<Awaited<ReturnType<typeof api.battles.play>>["roundResult"]>;
type DifficultyFilter = "all" | "rookie" | "pro" | "boss";

const BOTTOM_GAP = 104;

/* ═══════════════════════════════════════════════════════════════
   THEME TOKENS
   ═══════════════════════════════════════════════════════════════ */

const CUT = "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM = "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CTA_CUT = "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg-app)]";
const PANEL = "border border-[var(--border-subtle)] bg-[var(--bg-surface)]";
const INSET = "border border-[var(--border-subtle)] bg-[var(--bg-app)]";
const MUTED = "text-[var(--text-muted)]";
const SUB = "text-[var(--text-secondary)]";
const LABEL = "text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]";
const PAGE = "relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]";
const PRIMARY = `inline-flex h-11 items-center justify-center gap-2 bg-[var(--accent)] px-5 text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] transition enabled:hover:bg-[var(--accent-hover)] enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${CTA_CUT} ${FOCUS}`;
const SECONDARY = `inline-flex h-9 items-center justify-center gap-2 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] transition enabled:hover:border-[var(--border-strong)] enabled:hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${FOCUS}`;
const ICON_BTN = `grid h-9 w-9 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer ${FOCUS}`;
const FIELD = `h-9 w-full border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)] ${FOCUS}`;
const POOL_GRID = "grid grid-cols-2 items-start gap-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4";
const CARD_FIT = "!w-full !min-w-0 !max-w-full !h-auto !max-h-none !min-h-[14rem] aspect-[8/11] md:aspect-[3/4]";
const HAND_CARD = "!w-full !h-full !min-w-0 !max-w-full !min-h-0 !max-h-none";

/* ═══════════════════════════════════════════════════════════════
   MODE DATA
   ═══════════════════════════════════════════════════════════════ */

const MODES: ModeConfig[] = [
  { id: "quick_duel",  title: "Quick Duel",  shortDesc: "Instant auto-dealt hand. Pick stats and clear the opposing squad.", deckLabel: "Auto Deck", roundsLabel: "12 Rounds", deckSize: 0 },
  { id: "best_of_five", title: "Best of Five", shortDesc: "Bring 5 owned cards. Played cards rest for two turns.",          deckLabel: "5 Owned",  roundsLabel: "12 Rounds", deckSize: 5 },
  { id: "draft",       title: "Draft Battle", shortDesc: "Draft any 5 cards from the full catalog — even unowned.",       deckLabel: "5 Catalog", roundsLabel: "12 Rounds", deckSize: 5 },
  { id: "team",        title: "Team Battle",  shortDesc: "Tight 3-card squad clash. Outlast the opposing trio.",          deckLabel: "3 Owned",   roundsLabel: "10 Rounds", deckSize: 3 },
  { id: "survival",    title: "Survival",     shortDesc: "Endurance gauntlet. Keep your hand alive up to 15 rounds.",      deckLabel: "Auto Deck", roundsLabel: "15 Rounds", deckSize: 0 },
];

const AUTO_ATTRIBUTES: (keyof PerformerAttributes)[] = ["face", "ass", "kink", "breasts", "nasty"];
const ATTR_PILLS: { key: keyof PerformerAttributes; label: string }[] = [
  { key: "face", label: "Face" }, { key: "ass", label: "Ass" }, { key: "kink", label: "Kink" },
  { key: "breasts", label: "Bust" }, { key: "nasty", label: "Nasty" }, { key: "pop", label: "Pop" },
];

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */

function useFitHeight(bottomGap: number, viewKey: string) {
  const ref = useRef<HTMLElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    const calc = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(480, window.innerHeight - top - bottomGap));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [bottomGap, viewKey]);
  return { ref, height };
}

const Coin: React.FC = () => (
  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[9px] font-extrabold text-[var(--accent-fg)]">G</span>
);

function botPortraitSrc(bot: BotOpponent) {
  const raw = (bot.avatarUrl || bot.bannerUrl || "").trim();
  if (!raw) return "";
  return raw.replace(/^https?:\/\/(127\.0\.0\.1|localhost):4000\/api\//, `${API_BASE}/`);
}

function BotPortrait({ bot, className }: { bot: BotOpponent; className: string }) {
  const src = botPortraitSrc(bot);
  const [failedSrc, setFailedSrc] = useState("");
  if (!src || failedSrc === src)
    return <span aria-hidden="true" className={`${className} grid select-none place-items-center font-display font-black italic text-[var(--text-muted)]`}>{bot.name.charAt(0).toUpperCase()}</span>;
  return <img src={src} alt="" draggable={false} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} className={className} />;
}

function ErrorStrip({ message, action }: { message: string | null; action?: React.ReactNode }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex shrink-0 flex-wrap items-center gap-3 border-b border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
      <span className="min-w-0 flex-1">{message}</span>{action}
    </div>
  );
}

function AlivePips({ deck, hpMap, tone }: { deck: Performer[]; hpMap: Record<string, number>; tone: "player" | "ai" }) {
  if (!deck.length) return null;
  return (
    <div className="flex items-center gap-1" aria-label="Surviving cards">
      {deck.map((card) => {
        const hp = hpMap[card.id] ?? card.hp ?? 6;
        return <span key={card.id} title={`${card.name}: ${hp} HP`} className={`h-1.5 w-3.5 transition-colors ${hp > 0 ? (tone === "player" ? "bg-[var(--accent)]" : "bg-rose-500") : "bg-[var(--bg-hover)]"}`} />;
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MODE SELECT MODAL
   ═══════════════════════════════════════════════════════════════ */

function ModeSelectModal({
  modes, ownedCardCount, effectivePractice, activeBot,
  onSelectMode, onClose, onGoToShop,
}: {
  modes: ModeConfig[];
  ownedCardCount: number;
  effectivePractice: boolean;
  activeBot: BotOpponent | null;
  onSelectMode: (mode: ModeConfig) => void;
  onClose: () => void;
  onGoToShop: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = modes.find((m) => m.id === selectedId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const needsCards = (mode: ModeConfig) =>
    mode.deckSize > 0 && mode.id !== "draft" && ownedCardCount < mode.deckSize;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select Battle Mode"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden shadow-2xl ${PANEL} ${CUT} mx-0 sm:mx-4`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-black uppercase italic tracking-tight">Choose Mode</h2>
            <p className={`mt-0.5 text-xs ${SUB}`}>{activeBot ? `vs ${activeBot.name}` : "Select your battle type"}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={ICON_BTN}><X size={16} /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="flex flex-col gap-2.5">
            {modes.map((mode) => {
              const isChosen = mode.id === selectedId;
              const locked = needsCards(mode);
              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={locked}
                  onClick={() => setSelectedId(mode.id)}
                  className={`group flex w-full items-start gap-3 border p-3.5 text-left transition ${CUT_SM} ${FOCUS} ${
                    isChosen
                      ? "border-[var(--accent)] bg-[var(--bg-elevated)]"
                      : locked
                      ? "border-[var(--border-subtle)] bg-[var(--bg-app)] opacity-50"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition ${
                    isChosen ? "border-[var(--accent)] bg-[var(--accent)]" : "border-[var(--border-strong)]"
                  }`}>
                    {isChosen && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-fg)]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-black uppercase italic tracking-tight">{mode.title}</span>
                      {locked && <Lock size={12} className="text-rose-500 shrink-0" />}
                    </div>
                    <p className={`mt-0.5 text-[11px] leading-relaxed ${SUB}`}>{mode.shortDesc}</p>
                    <div className={`mt-1.5 flex gap-3 text-[10px] font-bold uppercase tracking-wider ${MUTED}`}>
                      <span>{mode.deckLabel}</span>
                      <span>·</span>
                      <span>{mode.roundsLabel}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--border-subtle)] px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-5">
          {selected && needsCards(selected) ? (
            <button type="button" onClick={onGoToShop} className={`${PRIMARY} w-full`}>
              Get Cards in Market <ChevronRight size={15} className="stroke-[3]" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!selected}
              onClick={() => selected && onSelectMode(selected)}
              className={`${PRIMARY} w-full`}
            >
              {selected
                ? selected.deckSize > 0
                  ? `Pick ${selected.deckSize} Cards`
                  : effectivePractice
                  ? `Practice ${selected.title}`
                  : `Play ${selected.title}`
                : "Select a mode"}
              {selected && <ChevronRight size={15} className="stroke-[3]" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   STAKE CONFIRM MODAL
   ═══════════════════════════════════════════════════════════════ */

function StakeConfirmModal({
  activeBot, playerLevel, playerCoins, currentStake,
  onConfirm, onSkip, onClose,
}: {
  activeBot: BotOpponent | null;
  playerLevel: number;
  playerCoins: number;
  currentStake: number;
  onConfirm: (amount: number) => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(currentStake);
  const botMax = activeBot ? getBotMaxStakeCoins(activeBot) : 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full max-w-sm flex-col shadow-2xl ${PANEL} ${CUT} mx-0 sm:mx-4`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h2 className="font-display text-lg font-black uppercase italic tracking-tight">Set Your Stake</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={ICON_BTN}><X size={16} /></button>
        </div>

        <div className="p-4 space-y-2">
          {STAKE_TIERS.map((t) => {
            const lvlLocked = playerLevel < t.minLevel;
            const botLocked = t.amount > botMax;
            const poor = playerCoins < t.amount;
            const disabled = lvlLocked || botLocked || poor;
            const selected = amount === t.amount;
            return (
              <button
                key={t.amount}
                type="button"
                disabled={disabled}
                onClick={() => setAmount(t.amount)}
                className={`flex w-full items-center gap-3 border p-3 text-left transition ${CUT_SM} ${FOCUS} ${
                  selected ? "border-amber-400 bg-amber-500/15" : "border-[var(--border-subtle)] hover:border-amber-400/50"
                } disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                <div className={`h-4 w-4 shrink-0 rounded-full border-2 ${selected ? "border-amber-400 bg-amber-400" : "border-[var(--border-strong)]"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black tabular-nums">{t.amount === 0 ? "Free (No Stake)" : `${t.amount}G`}</span>
                    {t.amount > 0 && <img src="/assets/icons/gold.png" alt="" className="h-3.5 w-3.5 object-contain" />}
                  </div>
                  <div className="text-[11px] font-semibold tabular-nums">
                    {lvlLocked ? <span className="text-rose-500">Unlocks at Lv.{t.minLevel}</span>
                    : botLocked ? <span className="text-rose-500">Bot max is {botMax}G</span>
                    : poor ? <span className="text-rose-500">Need {t.amount - playerCoins} more G</span>
                    : <span className="text-emerald-500">Win {t.payout}G</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 gap-2 border-t border-[var(--border-subtle)] px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={onSkip} className={`${SECONDARY} flex-1 h-11`}>Skip Stake</button>
          <button type="button" onClick={() => onConfirm(amount)} className={`${PRIMARY} flex-1`}>
            {amount === 0 ? "No Stake" : `Stake ${amount}G`}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   OPPONENT ROSTER MODAL
   ═══════════════════════════════════════════════════════════════ */

function OpponentRosterModal({ bots, selectedBotId, onSelect, onClose }: {
  bots: BotOpponent[]; selectedBotId: string; onSelect: (id: string) => void; onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("all");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const counts = useMemo(() => {
    const c = { all: bots.length, rookie: 0, pro: 0, boss: 0 };
    for (const b of bots) { if (b.difficulty === "rookie") c.rookie += 1; else if (b.difficulty === "pro") c.pro += 1; else if (b.difficulty === "boss") c.boss += 1; }
    return c;
  }, [bots]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bots.filter((b) => {
      if (difficulty !== "all" && b.difficulty !== difficulty) return false;
      if (!q) return true;
      return `${b.name} ${b.title} ${b.personality} ${b.preferredAttribute}`.toLowerCase().includes(q);
    });
  }, [bots, search, difficulty]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className={`flex max-h-[85dvh] w-full max-w-4xl flex-col overflow-hidden text-[var(--text-primary)] shadow-2xl ${PANEL} ${CUT}`}>
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-black uppercase italic tracking-tight sm:text-xl">Select Opponent</h2>
            <p className={`mt-0.5 text-xs ${SUB}`}>{filtered.length} of {bots.length} challengers</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={ICON_BTN}><X size={16} /></button>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${MUTED}`} />
            <input type="text" autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search opponents…" className={`${FIELD} pl-9`} />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(["all", "rookie", "pro", "boss"] as const).map((tier) => (
              <button key={tier} type="button" onClick={() => setDifficulty(tier)} className={`h-9 shrink-0 border px-3 text-[10px] font-black uppercase tabular-nums tracking-[0.14em] transition ${FOCUS} ${difficulty === tier ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]" : `border-[var(--border-subtle)] bg-[var(--bg-surface)] ${SUB}`}`}>
                {tier} ({counts[tier]})
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {filtered.length === 0 ? (
            <div className={`border border-dashed border-[var(--border-subtle)] py-16 text-center text-xs ${SUB}`}>No opponents match.</div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((bot) => {
                const isSelected = bot.id === selectedBotId;
                return (
                  <button key={bot.id} type="button" onClick={() => { onSelect(bot.id); onClose(); }} className={`group flex overflow-hidden border text-left transition ${CUT_SM} ${FOCUS} ${isSelected ? "border-[var(--accent)] bg-[var(--bg-elevated)]" : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"}`}>
                    <div className="relative min-h-[96px] w-20 shrink-0 overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                      <BotPortrait bot={bot} className="absolute inset-0 h-full w-full object-cover object-top" />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className={LABEL}>{bot.difficulty} · {bot.personality}</span>
                          {isSelected && <span className="bg-[var(--accent)] px-1.5 py-0.5 text-[8px] font-black uppercase text-[var(--accent-fg)]">Active</span>}
                        </div>
                        <div className="mt-1 truncate font-display text-base font-black uppercase italic leading-tight">{bot.name}</div>
                        <div className={`mt-0.5 truncate text-[11px] ${SUB}`}>{bot.title}</div>
                      </div>
                      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[10px] font-bold tabular-nums">
                        <span className={MUTED}>Fav: <strong className="text-[var(--text-primary)]">{bot.preferredAttribute}</strong></span>
                        <span className="text-[var(--accent)]">+{bot.rewardCoins}G · +{bot.rewardExp} EXP</span>
                      </div>
                    </div>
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

/* ═══════════════════════════════════════════════════════════════
   VERSUS SPLASH
   ═══════════════════════════════════════════════════════════════ */

function VersusSplash({ battle, bot, modeTitle, story, onClose }: {
  battle: BackendBattleState; bot: BotOpponent; modeTitle: string; story?: string | null; onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [entered, setEntered] = useState(false);
  const [badgeIn, setBadgeIn] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  useEffect(() => {
    const enter = window.setTimeout(() => setEntered(true), 40);
    const badge = window.setTimeout(() => setBadgeIn(true), 650);
    const auto = window.setTimeout(() => onCloseRef.current(), 3000);
    return () => { window.clearTimeout(enter); window.clearTimeout(badge); window.clearTimeout(auto); };
  }, []);
  const deckSize = battle.playerDeck?.length ?? 0;
  return (
    <dialog ref={dialogRef} aria-label={`Versus: You against ${bot.name}`} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={onClose}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none cursor-pointer overflow-hidden border-0 bg-[var(--bg-app)] p-0 text-[var(--text-primary)] backdrop:bg-black/70">
      <div className={`absolute inset-0 bg-[var(--bg-surface)] [clip-path:polygon(0_0,57%_0,43%_100%,0_100%)] transition-transform duration-500 ease-out ${entered ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="absolute inset-y-0 left-0 flex w-[50%] items-center">
          <div className="min-w-0 px-6 sm:pl-12 lg:pl-20">
            <p className={`flex items-center gap-2 ${LABEL}`}><span className="h-2 w-2 rounded-full bg-[var(--accent)]" />Player</p>
            <h2 className="mt-2 font-display text-4xl font-black uppercase italic leading-none sm:text-6xl lg:text-7xl">You</h2>
            <p className={`mt-3 text-xs font-bold uppercase tracking-wider ${SUB}`}>{deckSize > 0 ? `${deckSize}-card hand ready` : "Auto deck ready"}</p>
          </div>
        </div>
      </div>
      <div className={`absolute inset-0 bg-[var(--bg-elevated)] [clip-path:polygon(57%_0,100%_0,100%_100%,43%_100%)] transition-transform duration-500 ease-out ${entered ? "translate-x-0" : "translate-x-full"}`}>
        <div className="absolute inset-0 bg-rose-500/[0.06]" />
        <BotPortrait bot={bot} className="pointer-events-none absolute bottom-0 right-[2%] h-[78%] w-auto max-w-[55%] select-none object-contain object-bottom opacity-60" />
        <div className="absolute inset-y-0 right-0 flex w-[50%] items-center justify-end">
          <div className="min-w-0 px-6 text-right sm:pr-12 lg:pr-20">
            <p className={LABEL}>Opponent · {bot.difficulty}</p>
            <h2 className="mt-2 font-display text-4xl font-black uppercase italic leading-none sm:text-6xl lg:text-7xl">{bot.name}</h2>
            <p className={`mt-3 text-xs font-bold uppercase tracking-wider ${SUB}`}>{bot.personality} AI</p>
            <p className="mt-1.5 text-xs font-bold tabular-nums text-[var(--accent)]">+{bot.rewardCoins}G · +{bot.rewardExp} EXP</p>
          </div>
        </div>
      </div>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
        <line x1="57" y1="0" x2="43" y2="100" pathLength={1} stroke="var(--accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray={1} className="transition-[stroke-dashoffset] duration-700 ease-out" style={{ strokeDashoffset: entered ? 0 : 1 }} />
      </svg>
      <div className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[transform,opacity] duration-300 ${badgeIn ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}>
        <span className={`inline-flex h-16 w-16 items-center justify-center bg-[var(--accent)] text-[var(--accent-fg)] sm:h-20 sm:w-20 ${CUT}`}>
          <span className="font-display text-2xl font-black italic sm:text-3xl">VS</span>
        </span>
      </div>
      <div className={`absolute bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 flex-col items-center gap-3 transition-opacity duration-500 ${badgeIn ? "opacity-100" : "opacity-0"}`}>
        <span className={`inline-flex items-center gap-2 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] ${PANEL}`}>
          {story && <span className="text-[var(--accent)]">Story · </span>}{modeTitle}
        </span>
        <button type="button" autoFocus onClick={(e) => { e.stopPropagation(); onClose(); }} className={`${PRIMARY} h-11 px-6 text-sm`}>
          Fight <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
        <p className={`text-[10px] uppercase tracking-[0.2em] ${MUTED}`}>Tap anywhere to skip</p>
      </div>
    </dialog>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CLASH OVERLAY
   ═══════════════════════════════════════════════════════════════ */

function ClashOverlay({ round, battle, onClose }: { round: RoundClashData; battle: BackendBattleState; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [settled, setSettled] = useState(false);
  const [videoFull, setVideoFull] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  useEffect(() => {
    setSettled(false);
    setVideoFull(false);
    const reveal = window.setTimeout(() => setSettled(true), 450);
    const expand = round.winnerVideoUrl ? window.setTimeout(() => setVideoFull(true), 2400) : undefined;
    return () => { window.clearTimeout(reveal); if (expand !== undefined) window.clearTimeout(expand); };
  }, [round]);
  const renderSide = (side: "player" | "ai") => {
    const player = side === "player";
    const card = player ? round.playerCard : round.aiCard;
    const hpMap = player ? battle.playerCardHp : battle.aiCardHp;
    const value = player ? round.playerValue : round.aiValue;
    const isWinner = round.winner === side;
    const lost = round.winner !== "draw" && !isWinner;
    return (
      <div className="mx-auto w-full min-w-0 max-w-[230px]">
        <p className={`mb-2 truncate text-center ${LABEL}`}>{player ? "You" : battle.bot?.name ?? "Opponent"}</p>
        <div className={`transition-[transform,filter,opacity] duration-700 ${!settled ? "" : lost ? "scale-95 opacity-50 grayscale" : isWinner ? "scale-[1.03]" : ""}`}>
          <GameCard card={card} selected={isWinner} hp={hpMap[card.id] ?? card.hp ?? 6} maxHp={card.hp ?? 6} className={CARD_FIT} />
        </div>
        <p className="mt-3 text-center font-display text-3xl font-black italic tabular-nums">
          <span className={isWinner ? "text-[var(--accent)]" : ""}>{value}</span>
          {lost && <span className="ml-2 font-sans text-xs font-bold not-italic text-rose-500">−{round.damage} HP</span>}
          {!player && (round.specialDamage ?? 0) > 0 && (
            <span className="ml-2 font-sans text-xs font-black not-italic text-amber-400">
              +{round.specialDamage} Special{round.playerSpecialCrit ? " CRIT!" : ""}
            </span>
          )}
        </p>
        {player && round.playerSpecialUsed && (
          <p className="mt-1 text-center text-[10px] font-black uppercase tracking-wider text-amber-400">
            {round.playerSpecialUsed} Activated
          </p>
        )}
        {!player && round.aiSpecialUsed && (
          <p className="mt-1 text-center text-[10px] font-black uppercase tracking-wider text-rose-400">
            {round.aiSpecialUsed} Activated
          </p>
        )}
      </div>
    );
  };
  return (
    <dialog ref={dialogRef} aria-label={`Round result: ${round.attribute}`} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none overflow-hidden border-0 bg-[var(--bg-app)] p-0 text-[var(--text-primary)] backdrop:bg-black/70">
      {round.winnerVideoUrl && (
        <div className={`absolute left-1/2 z-10 -translate-x-1/2 overflow-hidden bg-black transition-all duration-700 ${videoFull ? "bottom-0 h-full w-full" : "bottom-4 h-20 w-36 border border-[var(--border-strong)] sm:h-28 sm:w-52"}`}>
          <MediaPlayer url={round.winnerVideoUrl} className="h-full w-full object-cover" />
        </div>
      )}
      <button type="button" autoFocus onClick={onClose} className={`${PRIMARY} absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-30`}>
        <FastForward className="h-4 w-4" />{round.winnerVideoUrl ? "Skip" : "Continue"}
      </button>
      <div aria-hidden={videoFull} className={`absolute inset-0 z-20 overflow-y-auto transition-opacity duration-700 ${videoFull ? "pointer-events-none opacity-0" : "opacity-100"}`}>
        <div className={`mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-6 px-4 pt-20 ${round.winnerVideoUrl ? "pb-28 sm:pb-36" : "pb-8"}`}>
          <div className="text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--accent)]">Round Clash · {round.attribute}</p>
            <h2 className={`mt-1 font-display text-3xl font-black uppercase italic tracking-tight sm:text-4xl ${round.winner === "player" ? "text-emerald-500" : round.winner === "ai" ? "text-rose-500" : ""}`}>
              {round.winner === "player" ? "Round Won" : round.winner === "ai" ? "Opponent Wins" : "Round Drawn"}
            </h2>
          </div>
          <div className="grid w-full grid-cols-2 items-center gap-4 sm:grid-cols-[1fr_auto_1fr] sm:gap-8">
            {renderSide("player")}<span className={`hidden font-display text-2xl font-black italic sm:block ${MUTED}`}>VS</span>{renderSide("ai")}
          </div>
          {round.narrative && <p className={`max-w-xl text-center text-sm leading-relaxed ${SUB}`}>{round.narrative}</p>}
        </div>
      </div>
    </dialog>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SEASON VICTORY SCENE
   ═══════════════════════════════════════════════════════════════ */

const SeasonVictorySceneModal: React.FC<{ scene: NonNullable<BackendBattleState["seasonVictoryScene"]>; onClose: () => void; }> = ({ scene, onClose }) => {
  const [index, setIndex] = useState(0);
  const [nodeId, setNodeId] = useState(scene.nodes?.[0]?.id ?? "");
  const activeNode = scene.nodes?.find((n) => n.id === nodeId);
  const activeChoices = activeNode?.choices ?? [];
  const musicRef = useRef<HTMLAudioElement>(null);
  const soundRef = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<number | null>(null);
  const closeFadeRef = useRef<number | null>(null);
  const lines = scene.lines.length ? scene.lines : ["The encounter has been cleared."];
  const eventLabel = scene.event === "firstEncounter" ? "First Encounter" : scene.event === "firstLoss" ? "First Defeat" : "First Victory";
  useEffect(() => {
    if (scene.musicUrl) window.dispatchEvent(new CustomEvent("acc_story_scene_audio", { detail: true }));
    const music = musicRef.current;
    const sound = soundRef.current;
    const mv = Number(localStorage.getItem("acc_game_music_volume") ?? "0.25");
    const ev = Number(localStorage.getItem("acc_game_effects_volume") ?? "0.65");
    if (music && scene.musicUrl) {
      const target = Math.max(0, Math.min(1, mv));
      music.volume = 0; void music.play().catch(() => undefined);
      fadeRef.current = window.setInterval(() => {
        if (!music) return;
        if (music.volume >= target - 0.05) { music.volume = target; if (fadeRef.current !== null) window.clearInterval(fadeRef.current); fadeRef.current = null; }
        else music.volume = Math.min(target, music.volume + 0.05);
      }, 40);
    }
    if (sound && scene.soundUrl) { sound.volume = Math.max(0, Math.min(1, ev)); void sound.play().catch(() => undefined); }
    return () => {
      if (fadeRef.current !== null) window.clearInterval(fadeRef.current);
      if (closeFadeRef.current !== null) window.clearInterval(closeFadeRef.current);
      if (music) { music.pause(); music.currentTime = 0; }
      if (sound) { sound.pause(); sound.currentTime = 0; }
      if (scene.musicUrl) window.dispatchEvent(new CustomEvent("acc_story_scene_audio", { detail: false }));
    };
  }, [scene.musicUrl, scene.soundUrl]);
  const finishScene = () => {
    const music = musicRef.current;
    if (!music || music.paused || !scene.musicUrl) { onClose(); return; }
    if (fadeRef.current !== null) window.clearInterval(fadeRef.current);
    closeFadeRef.current = window.setInterval(() => {
      music.volume = Math.max(0, music.volume - 0.08);
      if (music.volume <= 0.01) { if (closeFadeRef.current !== null) window.clearInterval(closeFadeRef.current); closeFadeRef.current = null; onClose(); }
    }, 40);
  };
  const advance = () => {
    if (scene.nodes?.length) { if (activeChoices.length) return; finishScene(); return; }
    index >= lines.length - 1 ? finishScene() : setIndex((v) => v + 1);
  };
  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-6">
      <audio ref={musicRef} src={scene.musicUrl || undefined} loop preload="auto" />
      <audio ref={soundRef} src={scene.soundUrl || undefined} preload="auto" />
      <section className={`relative flex min-h-[min(78vh,620px)] w-full max-w-5xl flex-col justify-end overflow-hidden shadow-2xl ${PANEL} ${CUT}`}>
        {scene.backgroundUrl && <img src={scene.backgroundUrl} alt="" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
        {(activeNode?.portraitUrl || scene.portraitUrl) && (
          <img src={activeNode?.portraitUrl || scene.portraitUrl} alt={scene.speaker} referrerPolicy="no-referrer" className="pointer-events-none absolute bottom-0 right-0 max-h-[82%] max-w-[58%] select-none object-contain object-bottom drop-shadow-2xl" />
        )}
        <div className="relative z-10 p-5 sm:p-8">
          <div className="mb-3 inline-flex items-center gap-2 bg-[var(--accent)] px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-[var(--accent-fg)]">
            Campaign Story · {eventLabel}
          </div>
          <div className={`max-w-2xl p-5 shadow-xl sm:p-6 ${PANEL} ${CUT_SM}`}>
            <p className="font-display text-xs font-black uppercase italic tracking-[0.18em] text-[var(--accent)]">{activeNode?.speaker || scene.speaker}</p>
            <p className="mt-2.5 min-h-20 whitespace-pre-wrap text-base font-medium leading-relaxed sm:text-lg">{activeNode?.text ?? lines[index]}</p>
            {scene.nodes?.length && activeChoices.length ? (
              <div className="mt-5 flex flex-col gap-2">
                {activeChoices.map((choice, ci) => (
                  <button key={`${activeNode?.id}-${ci}`} type="button" onClick={() => setNodeId(choice.nextNodeId)} className={`flex min-h-11 items-center gap-3 px-4 py-3 text-left text-sm transition hover:border-[var(--accent)] ${INSET} ${FOCUS}`}>
                    <span className="font-display text-xs font-black italic tabular-nums text-[var(--accent)]">{String(ci + 1).padStart(2, "0")}</span>
                    <span className="flex-1 font-medium">{choice.label}</span>
                    <ChevronRight size={14} className={MUTED} />
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-5 flex items-center justify-between gap-3">
                <span className={`text-[10px] font-bold uppercase tabular-nums tracking-wider ${MUTED}`}>{scene.nodes?.length ? "Story Branch" : `${index + 1} / ${lines.length}`}</span>
                <button type="button" onClick={advance} className={PRIMARY}>Continue Campaign <ChevronRight size={14} className="stroke-[3]" /></button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════
   MAIN BATTLE PAGE COMPONENT
   ═══════════════════════════════════════════════════════════════ */

export const BattlePage: React.FC<BattlePageProps> = ({
  ownedCards, fullCatalog, bots, playerName, playerAvatarUrl,
  playerCoins = 0, playerLevel = 1, playerXpPct = 0, playerShards = 0,
  winStreak = 0, packPityCounter = 0, preselectedCardId = null, onClearPreselectedCard,
  initialBotId, initialStoryId, initialSeasonId, initialSeasonEncounterId,
  initialPvpOpen = false, onPvpOpened, onSeasonBattleStarted,
  onUserUpdated, onStoryCleared, onGoToShop,
}) => {
  const hasSeasonEncounterContext = Boolean(initialSeasonId && initialSeasonEncounterId);
  const availableBots = useMemo(() => {
    const requested = initialBotId ? bots.find((b) => b.id === initialBotId) : undefined;
    const canUse = Boolean(requested && (requested.kind !== "villain" || hasSeasonEncounterContext));
    return canUse && requested ? [requested] : bots.filter((b) => b.kind !== "villain");
  }, [bots, initialBotId, hasSeasonEncounterContext]);

  /* ── Core State ── */
  const [selectedBotId, setSelectedBotId] = useState(availableBots[0]?.id ?? "");
  const [selectedModeId, setSelectedModeId] = useState<BackendBattleMode>("quick_duel");
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [pvpOpen, setPvpOpen] = useState(Boolean(initialPvpOpen));
  const [competitiveOpen, setCompetitiveOpen] = useState(false);
  const [stakeCoins, setStakeCoins] = useState(0);
  const [stakeAnimatingAmt, setStakeAnimatingAmt] = useState<number | null>(null);
  const [modifierFlash, setModifierFlash] = useState<"reverse" | "double_damage" | null>(null);

  /* Flow modals */
  const [showModeSelect, setShowModeSelect] = useState(false);
  const [showStakeConfirm, setShowStakeConfirm] = useState(false);
  const [pendingMode, setPendingMode] = useState<ModeConfig | null>(null);

  const [practiceToggle, setPracticeToggle] = useState(false);
  const [setupMode, setSetupMode] = useState<ModeConfig | null>(null);
  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>([]);
  const [savedDecks, setSavedDecks] = useState<SavedDeckItem[]>([]);
  const [deckSearch, setDeckSearch] = useState("");
  const [battle, setBattle] = useState<BackendBattleState | null>(null);
  const [offlineMode, setOfflineMode] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [clashModal, setClashModal] = useState<RoundClashData | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [doubleDown, setDoubleDown] = useState(false);
  const [activateSpecial, setActivateSpecial] = useState(false);
  const [handWrap, setHandWrap] = useState(true);
  const [showEndVideo, setShowEndVideo] = useState(false);
  const [showVersus, setShowVersus] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [loading, setLoading] = useState(false);
  const [botRankLevels, setBotRankLevels] = useState<Record<string, number>>({});
  const [postMatchContracts, setPostMatchContracts] = useState<{ done: number; total: number; nextTask: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const requestInFlight = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);

  const viewKey = battle ? "battle" : setupMode ? "setup" : "lobby";
  const { ref: pageRef, height: pageHeight } = useFitHeight(BOTTOM_GAP, viewKey);
  const pageStyle = { height: pageHeight };

  /* ── Derived Variables (Scoped for whole component) ── */
  const activeBotIndex = Math.max(0, availableBots.findIndex((b) => b.id === selectedBotId));
  const activeBot = availableBots[activeBotIndex] ?? availableBots[0];
  const canSwitchBots = availableBots.length > 1;
  const isVillainMatch = activeBot?.kind === "villain";
  const canPracticeOffline = !hasSeasonEncounterContext && !isVillainMatch && Boolean(ownedCards.length && fullCatalog.length && activeBot);
  const effectivePractice = canPracticeOffline && practiceToggle;

  const activeMode = MODES.find((m) => m.id === selectedModeId) ?? MODES[0];
  const needsCards = activeMode.deckSize > 0 && activeMode.id !== "draft" && ownedCards.length < activeMode.deckSize;

  const getBotLock = useCallback((bot?: BotOpponent | null) => {
    if (!bot || bot.kind === "villain") return { locked: false, requiredLevel: 1 };
    const req = botRankLevels[(bot.difficulty || "").toLowerCase()] ?? 1;
    return { locked: playerLevel < req, requiredLevel: req };
  }, [botRankLevels, playerLevel]);

  const activeBotLock = getBotLock(activeBot);
  const locked = loading || !activeBot || activeBotLock.locked;

  /* ── Effects ── */
  useEffect(() => { if (initialPvpOpen) { setPvpOpen(true); onPvpOpened?.(); } }, [initialPvpOpen, onPvpOpened]);

  useEffect(() => {
    if (!setupMode) return;
    api.decks.list().then((r) => setSavedDecks(r.decks)).catch(() => {});
  }, [setupMode]);

  useEffect(() => {
    if (!battle || battle.status !== "active") { setModifierFlash(null); return; }
    const mod = battle.currentRoundModifier;
    if (mod === "reverse" || mod === "double_damage") {
      setModifierFlash(mod);
      const t = window.setTimeout(() => setModifierFlash(null), 1800);
      return () => window.clearTimeout(t);
    }
    setModifierFlash(null);
  }, [battle?.id, battle?.currentRound, battle?.currentRoundModifier, battle?.status]);

  useEffect(() => { if (clashModal?.winner === "player") playRoundWinChime(); }, [clashModal]);

  useEffect(() => {
    if (!preselectedCardId || !ownedCards.some((c) => c.id === preselectedCardId)) return;
    const others = [...ownedCards].filter((c) => c.id !== preselectedCardId).sort((a, b) => b.overall - a.overall).slice(0, 4).map((c) => c.id);
    setSelectedDeckIds([preselectedCardId, ...others]);
    const bo5 = MODES.find((m) => m.id === "best_of_five");
    if (bo5) { setSelectedModeId(bo5.id); setSetupMode(bo5); }
    onClearPreselectedCard?.();
  }, [preselectedCardId, ownedCards, onClearPreselectedCard]);

  useEffect(() => {
    if (!battle || battle.status === "active") return;
    let active = true;
    api.dailyContracts.getToday().then((res) => {
      if (!active) return;
      const list = res.assignment.contracts ?? [];
      const done = list.filter((c) => c.completed).length;
      const next = list.find((c) => !c.completed) ?? list[0] ?? null;
      setPostMatchContracts({ done, total: list.length, nextTask: next ? `${next.description || next.title} (${next.progress}/${next.target})` : "All daily contracts complete" });
    }).catch(() => {});
    return () => { active = false; };
  }, [battle]);

  useEffect(() => {
    let active = true;
    api.progression.getSummary().then((res) => {
      if (!active) return;
      const map: Record<string, number> = {};
      for (const r of res.botRanks ?? []) {
        if (r.name) map[r.name.toLowerCase()] = r.requiredLevel ?? 1;
        if (r.rankId) map[r.rankId.toLowerCase()] = r.requiredLevel ?? 1;
      }
      setBotRankLevels(map);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!availableBots.length) return;
    if (!availableBots.some((b) => b.id === selectedBotId)) setSelectedBotId(availableBots[0].id);
  }, [availableBots, selectedBotId]);

  useEffect(() => {
    if (!showLog) return;
    const onDown = (e: MouseEvent) => { if (!logRef.current?.contains(e.target as Node)) setShowLog(false); };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowLog(false);
    window.addEventListener("mousedown", onDown); window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); };
  }, [showLog]);

  useEffect(() => {
    if (!confirmExit) return;
    const t = window.setTimeout(() => setConfirmExit(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmExit]);

  useEffect(() => {
    if (!canPracticeOffline && practiceToggle) setPracticeToggle(false);
  }, [canPracticeOffline, practiceToggle]);

  const stepBot = useCallback((delta: -1 | 1) => {
    if (availableBots.length < 2) return;
    const nextIdx = (activeBotIndex + delta + availableBots.length) % availableBots.length;
    setSelectedBotId(availableBots[nextIdx].id);
  }, [activeBotIndex, availableBots]);

  /* Keyboard nav in lobby */
  useEffect(() => {
    if (battle || setupMode || showRosterModal || showModeSelect || availableBots.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") { e.preventDefault(); stepBot(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepBot(1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [battle, setupMode, showRosterModal, showModeSelect, availableBots.length, stepBot]);

  /* ── Battle Start Helpers ── */
  const startOfflineBattle = (mode: BackendBattleMode, playerCardIds?: string[]) => {
    const playerPool = mode === "draft" ? fullCatalog : ownedCards;
    if (!playerPool.length || !fullCatalog.length) { setError("Offline battle needs cached cards. Reconnect once to download your collection."); return; }
    const requested = playerCardIds?.length ? playerCardIds : [];
    const chosen = requested.length
      ? playerPool.filter((c) => requested.includes(c.id))
      : [...playerPool].sort(() => Math.random() - 0.5).slice(0, mode === "team" ? 3 : mode === "best_of_five" || mode === "draft" ? 5 : Math.min(5, playerPool.length));
    const playerDeck = chosen.length ? chosen : playerPool.slice(0, 1);
    const aiDeck = [...fullCatalog].sort(() => Math.random() - 0.5).slice(0, Math.max(3, Math.min(5, playerDeck.length)));
    const local: BackendBattleState = {
      id: `offline-${Date.now()}`, mode, status: "active", currentRound: 1,
      maxRounds: mode === "survival" ? 15 : mode === "team" ? 10 : 12,
      playerScore: 0, aiScore: 0, playerDeck, aiDeck,
      playerCardHp: Object.fromEntries(playerDeck.map((c) => [c.id, 10])),
      aiCardHp: Object.fromEntries(aiDeck.map((c) => [c.id, 10])),
      playerCooldowns: {}, usedAttributes: [], turnOwner: "player", usedPlayerCardIds: [],
      narrativeLog: ["Offline practice battle started. No rewards will be saved."],
      bot: activeBot, botDialogue: "Let's see what your deck can do.",
    };
    setOfflineMode(true); setBattle(local); setShowLog(false); setClashModal(null);
    setSelectedCardId(null); setShowEndVideo(false); setShowVersus(true); setTimeLeft(60);
    setSetupMode(null); setError(null);
  };

  const startServerBattle = async (mode: BackendBattleMode, playerCardIds?: string[], overrideBotId?: string) => {
    if (requestInFlight.current) return;
    const targetBotId = overrideBotId ?? activeBot?.id;
    if (!targetBotId) { setError("No AI opponents available."); return; }
    if (overrideBotId) setSelectedBotId(overrideBotId);
    requestInFlight.current = true; setLoading(true); setError(null);
    try {
      const res = await api.battles.start({
        mode, botId: targetBotId, playerCardIds,
        storyId: initialStoryId ?? undefined,
        seasonId: initialSeasonId ?? undefined,
        seasonEncounterId: initialSeasonEncounterId ?? undefined,
        stakeCoins: effectivePractice ? 0 : stakeCoins,
      });
      if (!effectivePractice && stakeCoins > 0) { setStakeAnimatingAmt(stakeCoins); window.setTimeout(() => setStakeAnimatingAmt(null), 1100); }
      setBattle(res.battle); setOfflineMode(false); setShowLog(false);
      if (initialSeasonId && initialSeasonEncounterId) onSeasonBattleStarted?.();
      setClashModal(null); setSelectedCardId(null); setShowEndVideo(false);
      setShowVersus(!res.battle.seasonVictoryScene); setTimeLeft(60); setSetupMode(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start battle.");
    } finally {
      requestInFlight.current = false; setLoading(false);
    }
  };

  /* Progressive disclosure triggers */
  const handleModeSelect = (mode: ModeConfig) => {
    setShowModeSelect(false);
    setSelectedModeId(mode.id);
    setPendingMode(mode);
    if (mode.deckSize > 0) {
      setSelectedDeckIds([]); setDeckSearch(""); setSetupMode(mode);
    } else if (!effectivePractice && !hasSeasonEncounterContext && !initialStoryId) {
      setShowStakeConfirm(true);
    } else {
      if (effectivePractice) startOfflineBattle(mode.id);
      else void startServerBattle(mode.id);
    }
  };

  const handleStakeConfirm = (amount: number) => {
    setStakeCoins(amount);
    setShowStakeConfirm(false);
    if (pendingMode) {
      if (effectivePractice) startOfflineBattle(pendingMode.id);
      else void startServerBattle(pendingMode.id);
    }
  };

  const handleStakeSkip = () => {
    setStakeCoins(0);
    setShowStakeConfirm(false);
    if (pendingMode) {
      if (effectivePractice) startOfflineBattle(pendingMode.id);
      else void startServerBattle(pendingMode.id);
    }
  };

  const toggleDeckCard = (id: string, maxSize: number) => {
    setSelectedDeckIds((prev) => {
      if (prev.includes(id)) return prev.filter((i) => i !== id);
      if (prev.length >= maxSize) return prev;
      return [...prev, id];
    });
  };

  const leaveBattle = async () => {
    if (requestInFlight.current) return;
    if (battle && battle.status === "active" && !offlineMode) {
      try {
        const res = await api.battles.forfeit(battle.id);
        if (res.user) onUserUpdated(res.user);
      } catch {}
    }
    setBattle(null); setOfflineMode(false); setShowLog(false); setSetupMode(null);
    setClashModal(null); setSelectedCardId(null); setShowEndVideo(false);
    setShowVersus(false); setConfirmExit(false); setError(null); setPendingMode(null);
  };

  const handlePlayMove = useCallback(async (cardId: string, attribute: keyof PerformerAttributes) => {
    if (!battle || battle.status !== "active" || clashModal || requestInFlight.current) return;
    requestInFlight.current = true; setSelectedCardId(cardId); setError(null); setLoading(true);
    try {
      if (offlineMode) {
        const player = battle.playerDeck?.find((c) => c.id === cardId);
        const aliveAi = (battle.aiDeck ?? []).filter((c) => (battle.aiCardHp[c.id] ?? 0) > 0);
        const aiPool = aliveAi.length ? aliveAi : battle.aiDeck ?? [];
        const rankedAi = [...aiPool].sort((a, b) => b.attributes[attribute] - a.attributes[attribute]);
        const ai = battle.bot?.personality === "aggressive" ? rankedAi[0]
          : battle.bot?.personality === "tactical"
          ? (() => { const w = rankedAi.filter((c) => c.attributes[attribute] > (player?.attributes[attribute] ?? 0)); return w[w.length - 1] ?? rankedAi[rankedAi.length - 1]; })()
          : battle.bot?.difficulty === "rookie"
          ? rankedAi[Math.floor(Math.random() * rankedAi.length)]
          : rankedAi[Math.floor(rankedAi.length / 2)];
        if (!player || !ai) throw new Error("Offline battle data is incomplete.");
        const pValue = player.attributes[attribute], aValue = ai.attributes[attribute];
        const winner = pValue > aValue ? "player" : aValue > pValue ? "ai" : "draw";
        const damage = winner === "draw" ? 0 : Math.max(1, Math.min(4, Math.ceil(Math.abs(pValue - aValue) / 5)));
        const np = { ...battle.playerCardHp }, na = { ...battle.aiCardHp };
        if (winner === "player") na[ai.id] = Math.max(0, (na[ai.id] ?? 10) - damage);
        if (winner === "ai") np[player.id] = Math.max(0, (np[player.id] ?? 10) - damage);
        const round = battle.currentRound + 1;
        const pRem = Object.values(np).reduce((a, b) => a + b, 0);
        const aRem = Object.values(na).reduce((a, b) => a + b, 0);
        const completed = round > battle.maxRounds || pRem <= 0 || aRem <= 0;
        const finalWinner = pRem === aRem ? "draw" : pRem > aRem ? "player" : "ai";
        setBattle({ ...battle, currentRound: round, playerCardHp: np, aiCardHp: na,
          playerScore: battle.playerScore + (winner === "player" ? 1 : 0),
          aiScore: battle.aiScore + (winner === "ai" ? 1 : 0),
          status: completed ? "completed" : "active", winner: completed ? finalWinner : undefined,
          narrativeLog: [...battle.narrativeLog, `Round ${battle.currentRound}: ${player.name} (${pValue}) vs ${ai.name} (${aValue}) — ${winner}.`],
          rewardCoins: 0, rewardExp: 0,
        });
        setClashModal({ roundNumber: battle.currentRound, attribute, playerValue: pValue, aiValue: aValue,
          damage, winner, narrative: `Offline practice: ${player.name} versus ${ai.name}.`,
          botDialogue: winner === "ai" ? "A good counter." : "Interesting move.",
          playerCard: player, aiCard: ai,
        });
        setTimeLeft(60);
        if (completed) setShowEndVideo(false);
      } else {
        const res = await api.battles.play(battle.id, {
          playerCardId: cardId,
          attribute,
          activateSpecial,
          doubleDown: doubleDown && !battle.playerDoubleDownUsed,
        });
        setDoubleDown(false);
        setActivateSpecial(false);
        setClashModal(res.battle.seasonVictoryScene ? null : res.roundResult ?? null);
        setTimeLeft(60);
        setBattle((prev) => prev ? { ...prev, ...res.battle, playerDeck: prev.playerDeck ?? res.battle.playerDeck, aiDeck: prev.aiDeck ?? res.battle.aiDeck, bot: prev.bot ?? res.battle.bot } : res.battle);
        if (res.battle.status === "completed") {
          const won = res.battle.winner === "player";
          setShowEndVideo(Boolean(res.battle.endVideoUrl));
          onUserUpdated(res.user, `Battle ${won ? "Won" : "Finished"}: +${res.battle.rewardCoins ?? 0}G, +${res.battle.rewardExp ?? 0} EXP`);
          if (won && initialStoryId) onStoryCleared?.(initialStoryId);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to play round.");
    } finally {
      requestInFlight.current = false; setSelectedCardId(null); setLoading(false);
    }
  }, [activateSpecial, battle, clashModal, doubleDown, initialStoryId, offlineMode, onStoryCleared, onUserUpdated]);

  const timerRunning = battle?.status === "active" && !clashModal && !showVersus && !battle.seasonVictoryScene && !loading;
  useEffect(() => {
    if (!timerRunning) return;
    const timer = window.setInterval(() => setTimeLeft((p) => Math.max(0, p - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning, battle?.id, battle?.currentRound]);

  useEffect(() => {
    if (!battle || !timerRunning || timeLeft !== 0) return;
    const alive = (battle.playerDeck ?? []).filter((c) => (battle.playerCardHp[c.id] ?? c.hp ?? 6) > 0);
    const pick = alive.find((c) => (battle.playerCooldowns[c.id] ?? 0) < battle.currentRound) ?? alive[0];
    const attribute = battle.turnOwner === "ai" && battle.pendingAiMove ? battle.pendingAiMove.attribute
      : AUTO_ATTRIBUTES.find((k) => !battle.usedAttributes.includes(k)) ?? "face";
    setTimeLeft(60);
    if (pick) void handlePlayMove(pick.id, attribute);
  }, [battle, timeLeft, timerRunning, handlePlayMove]);

  useEffect(() => {
    if (!battle || battle.status !== "active") return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [battle]);

  /* ══════════════════ VIEW 0: ONLINE PVP ══════════════════ */
  if (pvpOpen && !battle) {
    return (
      <PvpBattleView
        ownedCards={ownedCards} fullCatalog={fullCatalog} playerName={playerName} playerAvatarUrl={playerAvatarUrl}
        playerLevel={playerLevel} playerCoins={playerCoins} onUserUpdated={onUserUpdated}
        onExit={() => setPvpOpen(false)} onGoToShop={() => { setPvpOpen(false); onGoToShop(); }}
      />
    );
  }

  /* ══════════════════ VIEW 1: BATTLE TABLETOP ══════════════════ */
  if (battle) {
    const deck = battle.playerDeck ?? [];
    const aiDeck = battle.aiDeck ?? [];
    const config = MODES.find((m) => m.id === battle.mode);
    const alive = deck.filter((c) => (battle.playerCardHp[c.id] ?? c.hp ?? 6) > 0);
    const anyReady = alive.some((c) => (battle.playerCooldowns[c.id] ?? 0) < battle.currentRound);
    const pendingMove = battle.turnOwner === "ai" ? battle.pendingAiMove : null;
    const finished = battle.status === "completed";
    const latestLog = battle.narrativeLog[battle.narrativeLog.length - 1] ?? "";
    const timerPct = Math.max(0, Math.min(100, (timeLeft / 60) * 100));
    const splashBot = battle.bot ?? activeBot;
    const won = battle.winner === "player";

    return (
      <main ref={pageRef} style={pageStyle} className={PAGE}>
        <header className="relative z-30 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="font-display text-3xl font-black italic leading-none tabular-nums text-[var(--accent)]">{battle.playerScore}</span>
              <div className="min-w-0">
                <div className={LABEL}>You</div>
                <div className="mt-0.5"><AlivePips deck={deck} hpMap={battle.playerCardHp} tone="player" /></div>
              </div>
            </div>
            <div className="flex flex-col items-center border-x border-[var(--border-subtle)] px-3 text-center sm:px-5">
              <span className={`text-[9px] ${LABEL}`}>{config?.title ?? battle.mode}{offlineMode ? " · Practice" : ""}</span>
              <div className="flex items-center gap-2 font-display text-sm font-black uppercase italic tabular-nums">
                <span>RD {Math.min(battle.currentRound, battle.maxRounds)}/{battle.maxRounds}</span>
                {!finished && (
                  <span className={`inline-flex items-center gap-1 text-xs ${timeLeft <= 15 ? "text-rose-500" : SUB}`}>
                    <Clock size={12} />{timeLeft}s
                  </span>
                )}
              </div>
            </div>
            <div className="flex min-w-0 items-center justify-end gap-2.5">
              <div className="hidden min-w-0 text-right sm:block">
                <div className="truncate text-[10px] font-black uppercase tracking-wider">{battle.bot?.name ?? "AI"}</div>
                <div className="mt-0.5 flex justify-end"><AlivePips deck={aiDeck} hpMap={battle.aiCardHp} tone="ai" /></div>
              </div>
              <span className="font-display text-3xl font-black italic leading-none tabular-nums text-rose-500">{battle.aiScore}</span>
              <div ref={logRef} className="relative flex items-center gap-1 pl-1">
                <button type="button" onClick={() => setShowLog((v) => !v)} aria-expanded={showLog} title="Battle log" className={`${ICON_BTN} h-8 w-8 ${showLog ? "!border-[var(--accent)] !text-[var(--accent)]" : ""}`}>
                  <ScrollText size={14} />
                </button>
                <button type="button" disabled={loading} onClick={() => (finished ? void leaveBattle() : setConfirmExit(true))} className={`h-8 border px-2.5 text-[10px] font-black uppercase tracking-wider transition disabled:opacity-40 ${FOCUS} border-[var(--border-subtle)] bg-[var(--bg-app)] ${SUB} hover:border-rose-500 hover:text-rose-500`}>
                  {finished ? "Exit" : "Leave"}
                </button>
                {showLog && (
                  <div className={`absolute right-0 top-10 z-40 w-80 shadow-xl ${PANEL}`}>
                    <div className={`border-b border-[var(--border-subtle)] px-3 py-2 ${LABEL}`}>Match history ({battle.narrativeLog.length})</div>
                    <ol className="max-h-64 divide-y divide-[var(--border-subtle)] overflow-y-auto">
                      {[...battle.narrativeLog].reverse().map((line, i) => <li key={i} className={`px-3 py-2 text-xs leading-relaxed ${SUB}`}>{line}</li>)}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </div>
          {!finished && (
            <div className="h-[2px] w-full bg-[var(--bg-hover)]">
              <div className={`h-full transition-[width] duration-1000 ease-linear ${timeLeft <= 15 ? "bg-rose-500" : "bg-[var(--accent)]"}`} style={{ width: `${timerPct}%` }} />
            </div>
          )}
        </header>

        {!finished && battle.currentRoundModifier && battle.currentRoundModifier !== "normal" && (
          <div className={`shrink-0 border-b px-4 py-1.5 text-center text-xs font-black uppercase tracking-wider ${
            battle.currentRoundModifier === "reverse" ? "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-300" : "border-amber-500/40 bg-amber-500/15 text-amber-300"
          }`}>
            {battle.currentRoundModifier === "reverse" ? "Reverse Round — Lowest Stat Wins!" : "Overcharge Round — 2× Strike Damage!"}
          </div>
        )}

        <ErrorStrip message={error} action={
          error && !offlineMode ? (
            <button type="button" onClick={() => startOfflineBattle(battle.mode, battle.playerDeck?.map((c) => c.id))} className="shrink-0 font-black uppercase tracking-wider underline-offset-2 hover:underline">
              Play offline instead
            </button>
          ) : undefined
        } />

        {finished && !clashModal ? (
          <section className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-4">
            <div className={`grid w-full max-w-3xl gap-6 p-6 sm:grid-cols-2 sm:p-8 ${PANEL} ${CUT}`}>
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                {showEndVideo && battle.endVideoUrl && (
                  <div className="relative aspect-video w-full overflow-hidden border border-[var(--border-subtle)] bg-black">
                    <MediaPlayer url={battle.endVideoUrl} className="h-full w-full object-cover" />
                    <button type="button" onClick={() => setShowEndVideo(false)} className={`${SECONDARY} absolute right-2 top-2 !h-8 !px-3`}>
                      <FastForward className="h-3.5 w-3.5" /> Skip
                    </button>
                  </div>
                )}
                <img
                  src="/assets/icons/battle-trophy.jpg"
                  alt=""
                  className={`h-14 w-14 rounded-lg object-cover ${won ? "" : "grayscale opacity-60"}`}
                />
                <div>
                  <p className={`tabular-nums ${LABEL}`}>Final · {battle.playerScore} – {battle.aiScore}</p>
                  <h1 className={`mt-1 font-display text-5xl font-black uppercase italic leading-none tracking-tight sm:text-6xl ${won ? "text-emerald-500" : battle.winner === "draw" ? "" : "text-rose-500"}`}>
                    {won ? "Victory" : battle.winner === "draw" ? "Draw" : "Defeat"}
                  </h1>
                </div>
                {battle.endStoryDialogue && (
                  <blockquote className={`border-l-2 border-[var(--accent)] pl-3 text-left text-xs italic leading-relaxed ${SUB}`}>“{battle.endStoryDialogue}”</blockquote>
                )}
                {!offlineMode ? (
                  <div className={`flex w-full flex-wrap items-center justify-center gap-4 px-4 py-2.5 text-sm font-black tabular-nums ${INSET}`}>
                    {!won && battle.winner !== "draw" && (battle.stakeCoins ?? 0) > 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-rose-400"><img src="/assets/icons/gold.png" alt="" className="h-4 w-4" />-{battle.stakeCoins} Lost</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5"><Coin />+{battle.rewardCoins ?? 0}</span>
                    )}
                    <span className="h-3.5 w-px bg-[var(--border-subtle)]" />
                    <span className="text-[var(--accent)]">+{battle.rewardExp ?? 0} EXP</span>
                    <span className="h-3.5 w-px bg-[var(--border-subtle)]" />
                    <span className="text-violet-500">+{battle.rewardShards ?? 0} Shards</span>
                  </div>
                ) : (
                  <p className="w-full border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-600 dark:text-violet-300">
                    Practice match · No rewards awarded
                  </p>
                )}
              </div>
              <div className="flex flex-col justify-between gap-3">
                {!offlineMode && (
                  <div className="flex flex-col gap-2.5">
                    <div className={`px-3.5 py-2.5 ${INSET}`}>
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                        <span>Level {playerLevel}</span>
                        <span className="tabular-nums text-[var(--accent)]">{playerXpPct}% to Lv.{playerLevel + 1}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden bg-[var(--bg-hover)]">
                        <div className="h-full bg-[var(--accent)]" style={{ width: `${Math.min(100, Math.max(4, playerXpPct))}%` }} />
                      </div>
                    </div>
                    {typeof battle.deckPower === "number" && typeof battle.recommendedPower === "number" && (
                      <div className={`px-3.5 py-2.5 text-xs ${INSET}`}>
                        <div className="flex items-center justify-between font-bold">
                          <span className={SUB}>Deck Power</span>
                          <span className="tabular-nums">
                            <span className={battle.deckPower >= battle.recommendedPower ? "text-emerald-500" : "text-rose-500"}>{battle.deckPower} OVR</span>{" "}
                            <span className={MUTED}>/ {battle.recommendedPower} rec.</span>
                          </span>
                        </div>
                        {!won && battle.deckPower < battle.recommendedPower && (
                          <p className={`mt-1 text-[11px] ${SUB}`}>{battle.recommendedPower - battle.deckPower} OVR below recommended. Upgrade with {playerShards} shards.</p>
                        )}
                      </div>
                    )}
                    <div className={`px-3.5 py-2.5 text-xs ${INSET}`}>
                      <div className="mb-1.5 flex items-center justify-between font-bold">
                        <span className={SUB}>Next Pack</span>
                        <span className="tabular-nums">
                          {playerCoins >= 250 ? "Rare ready (250G)" : playerCoins >= 100 ? `Common ready · ${250 - playerCoins}G to Rare` : `${100 - playerCoins}G to Common`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden bg-[var(--bg-hover)]">
                        <div className="h-full bg-sky-500" style={{ width: `${Math.min(100, Math.round((playerCoins / (playerCoins >= 100 ? 250 : 100)) * 100))}%` }} />
                      </div>
                    </div>
                    <div className={`px-3.5 py-2.5 text-xs space-y-2 ${INSET}`}>
                      <div>
                        <div className="mb-1 flex items-center justify-between font-bold">
                          <span className={SUB}>Win Streak Ladder</span>
                          <span className="tabular-nums text-amber-400">{winStreak}/7 Wins{winStreak >= 3 ? ` (${winStreak >= 7 ? "2.0×" : winStreak >= 5 ? "1.5×" : "1.25×"})` : ""}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden bg-[var(--bg-hover)]">
                          <div className="h-full bg-amber-400 transition-all" style={{ width: `${Math.min(100, Math.round((winStreak / 7) * 100))}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between font-bold">
                          <span className={SUB}>Epic Pity</span>
                          <span className="tabular-nums text-fuchsia-400">{packPityCounter}/10</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden bg-[var(--bg-hover)]">
                          <div className="h-full bg-fuchsia-500 transition-all" style={{ width: `${Math.min(100, Math.round((packPityCounter / 10) * 100))}%` }} />
                        </div>
                      </div>
                      {postMatchContracts && (
                        <div>
                          <div className="mb-1 flex items-center justify-between font-bold">
                            <span className={SUB}>Daily Contracts</span>
                            <span className="tabular-nums text-emerald-400">{postMatchContracts.done}/{postMatchContracts.total}</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden bg-[var(--bg-hover)]">
                            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${postMatchContracts.total > 0 ? Math.round((postMatchContracts.done / postMatchContracts.total) * 100) : 0}%` }} />
                          </div>
                          <p className={`mt-1 truncate text-[10px] ${MUTED}`}>{postMatchContracts.nextTask}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button type="button" disabled={loading} onClick={() => offlineMode ? startOfflineBattle(battle.mode, battle.playerDeck?.map((c) => c.id)) : void startServerBattle(battle.mode, config?.deckSize ? selectedDeckIds : undefined)} className={`${PRIMARY} col-span-2`}>
                    {loading ? "Starting…" : "Play Next (Rematch)"}
                  </button>
                  {!offlineMode && availableBots.length > 1 && (
                    <button type="button" disabled={loading} onClick={() => {
                      const idx = availableBots.findIndex((b) => b.id === (battle.bot?.id ?? activeBot?.id));
                      const nextBot = availableBots[(idx + 1) % availableBots.length];
                      if (nextBot) void startServerBattle(battle.mode, config?.deckSize ? selectedDeckIds : undefined, nextBot.id);
                    }} className={SECONDARY}>Next Opponent</button>
                  )}
                  <button type="button" disabled={loading} onClick={leaveBattle} className={`${SECONDARY} ${!offlineMode && availableBots.length > 1 ? "" : "col-span-2"}`}>Arena Lobby</button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <section className="flex shrink-0 flex-col gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 sm:px-6 sm:py-2.5">
              <div className="flex items-center justify-between gap-2.5 min-w-0">
                <div className="flex items-center gap-2 shrink-0">
                  {splashBot && <BotPortrait bot={splashBot} className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 border border-rose-500/40 bg-[var(--bg-surface)] object-cover object-top" />}
                  <div className="flex items-center gap-1" aria-label="Opponent hand">
                    {aiDeck.map((card, i) => {
                      const hp = battle.aiCardHp[card.id] ?? card.hp ?? 6;
                      const maxHp = card.hp ?? 6;
                      const ko = hp <= 0;
                      const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
                      return (
                        <div key={card.id} title={ko ? "Knocked out" : `Enemy card ${i + 1}: ${hp}/${maxHp} HP`}
                          className={`relative flex h-10 w-7 sm:h-12 sm:w-9 flex-col justify-between overflow-hidden border p-0.5 sm:p-1 transition ${ko ? "border-[var(--border-subtle)] bg-[var(--bg-app)] opacity-35" : "border-rose-500/40 bg-[var(--bg-surface)]"}`}>
                          <span className="text-center font-display text-[8px] sm:text-[9px] font-black italic text-[var(--text-muted)]">{ko ? "KO" : `0${i + 1}`}</span>
                          <div className="h-1 w-full bg-[var(--bg-hover)]"><div className="h-full bg-rose-500" style={{ width: `${hpPct}%` }} /></div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="min-w-0 flex-1 text-right">
                  {pendingMove ? (
                    <div className="flex items-baseline justify-end gap-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-rose-500">Counter {pendingMove.attribute}</span>
                      <span className="font-display text-xl sm:text-2xl font-black italic leading-none tabular-nums text-rose-500">{pendingMove.aiValue}</span>
                    </div>
                  ) : (
                    <div className="font-display text-xs sm:text-base font-black uppercase italic leading-tight tracking-tight truncate">Your Turn — Tap a Stat</div>
                  )}
                  {latestLog && <p className={`truncate text-[10px] sm:text-[11px] ${MUTED}`}>{latestLog}</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  {!offlineMode && !finished && (
                    <button type="button" disabled={Boolean(battle.playerDoubleDownUsed)} onClick={() => setDoubleDown((v) => !v)}
                      className={`border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        doubleDown && !battle.playerDoubleDownUsed ? "border-amber-400 bg-amber-400 text-slate-950" : "border-amber-500/40 bg-amber-500/10 text-amber-400"
                      }`}>
                      {battle.playerDoubleDownUsed ? "DD Used" : doubleDown ? "Double Down Armed!" : "Double Down (2×)"}
                    </button>
                  )}
                  <button type="button" onClick={() => setHandWrap((v) => !v)} className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${SUB} hover:text-[var(--text-primary)] cursor-pointer`}>
                    {handWrap ? "1-Row" : "Grid"}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {ATTR_PILLS.map(({ key, label }) => {
                    const isForced = pendingMove?.attribute === key;
                    const isUsed = !pendingMove && battle.usedAttributes.includes(key);
                    return (
                      <span key={key} className={`border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-[0.1em] ${
                        isForced ? "border-rose-500 bg-rose-500 text-white" : isUsed ? `border-transparent ${MUTED} line-through` : `border-[var(--border-subtle)] bg-[var(--bg-surface)] ${SUB}`
                      }`}>{label}</span>
                    );
                  })}
                </div>
              </div>
              {!offlineMode && !finished && battle.specialAbilitiesEnabled !== false && (() => {
                const activeCard =
                  alive.find((c) => c.id === selectedCardId) ??
                  alive.find((c) => (battle.playerCooldowns[c.id] ?? 0) < battle.currentRound && c.specialAbility?.enabled) ??
                  alive.find((c) => c.specialAbility?.enabled);
                if (!activeCard?.specialAbility?.enabled) return null;
                return (
                  <PowerMeter
                    power={battle.playerPower ?? 0}
                    ability={activeCard.specialAbility}
                    currentRound={battle.currentRound}
                    cooldownUntilRound={battle.playerSpecialCooldowns?.[activeCard.id] ?? 0}
                    armed={activateSpecial}
                    disabled={loading}
                    onToggleArm={() => setActivateSpecial((v) => !v)}
                  />
                );
              })()}
            </section>
            {!anyReady && alive.length > 0 && (
              <div className={`shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-1.5 text-center text-[11px] font-semibold ${SUB}`}>
                All surviving cards are on cooldown — you can play any surviving card this round.
              </div>
            )}
            <section className={`min-h-0 flex-1 px-3 py-2.5 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-4 ${handWrap ? "overflow-y-auto" : "flex items-center overflow-x-auto"}`}>
              <div className={handWrap ? "mx-auto grid max-w-6xl grid-cols-2 justify-items-center gap-2.5 sm:flex sm:flex-wrap sm:items-start sm:justify-center sm:gap-4" : "mx-auto flex h-full w-max items-center gap-2.5 sm:gap-4"}>
                {deck.map((card) => {
                  const hp = battle.playerCardHp[card.id] ?? card.hp ?? 6;
                  const until = battle.playerCooldowns[card.id] ?? 0;
                  const cooldownTurns = anyReady && until >= battle.currentRound ? until - battle.currentRound + 1 : 0;
                  return (
                    <div key={card.id} className={handWrap ? "aspect-[8/11] w-full max-w-[175px] h-[235px] sm:w-auto sm:max-w-none sm:h-[310px] lg:h-[345px] shrink-0" : "aspect-[8/11] h-[238px] sm:h-[310px] lg:h-[345px] shrink-0"}>
                      <GameCard
                        card={card} selected={selectedCardId === card.id} hp={hp} maxHp={card.hp ?? 6}
                        destroyed={hp <= 0} cooldownTurns={cooldownTurns}
                        usedAttributes={battle.turnOwner === "player" ? battle.usedAttributes : []}
                        allowedAttribute={pendingMove?.attribute ?? null}
                        interactiveStats disabled={loading || finished || Boolean(clashModal)}
                        onSelectStat={(attr) => void handlePlayMove(card.id, attr)}
                        className={HAND_CARD}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {clashModal && <ClashOverlay round={clashModal} battle={battle} onClose={() => setClashModal(null)} />}
        {showVersus && splashBot && <VersusSplash battle={battle} bot={splashBot} modeTitle={config?.title ?? battle.mode} story={initialStoryId} onClose={() => setShowVersus(false)} />}
        {battle.seasonVictoryScene && (
          <SeasonVictorySceneModal scene={battle.seasonVictoryScene} onClose={() => {
            const isIntro = battle.seasonVictoryScene?.event === "firstEncounter";
            setBattle((c) => (c ? { ...c, seasonVictoryScene: undefined } : c));
            if (isIntro) setShowVersus(true);
          }} />
        )}
        {modifierFlash && (
          <div aria-live="assertive" className={`pointer-events-none fixed inset-0 z-50 grid place-items-center animate-pulse ${modifierFlash === "reverse" ? "bg-cyan-500/20" : "bg-amber-500/20"}`}>
            <div className={`border-2 px-6 py-4 text-center shadow-2xl backdrop-blur-md ${modifierFlash === "reverse" ? "border-cyan-400 bg-slate-950/90 text-cyan-200" : "border-amber-400 bg-slate-950/90 text-amber-200"} ${CUT}`}>
              <div className="text-[10px] font-black uppercase tracking-[0.28em]">Special Round Modifier</div>
              <div className="mt-1 font-display text-2xl sm:text-3xl font-black italic uppercase">{modifierFlash === "reverse" ? "Reverse Round — Lowest Stat Wins!" : "2× Damage Round!"}</div>
            </div>
          </div>
        )}
        {stakeAnimatingAmt !== null && (
          <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-black/55 backdrop-blur-[2px]">
            <div className={`flex flex-col items-center gap-2 border border-amber-400/60 bg-slate-950/95 px-6 py-4 text-amber-300 shadow-2xl animate-bounce ${CUT}`}>
              <div className="flex items-center gap-2">
                <img src="/assets/icons/gold.png" alt="" className="h-8 w-8" /><img src="/assets/icons/gold.png" alt="" className="h-9 w-9" /><img src="/assets/icons/gold.png" alt="" className="h-8 w-8" />
              </div>
              <div className="font-display text-xl font-black italic uppercase">{stakeAnimatingAmt.toLocaleString()}G Staked!</div>
            </div>
          </div>
        )}
        {confirmExit && !finished && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm">
            <div className={`w-full max-w-sm border border-rose-500/40 bg-[var(--bg-surface)] p-5 space-y-3 ${CUT}`}>
              <h3 className="font-display text-lg font-black italic uppercase text-rose-400">Leave Active Battle?</h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Forfeiting counts as a <strong>Loss</strong> and resets your win streak.
                {(battle.stakeCoins ?? 0) > 0 && <> Your <strong>{battle.stakeCoins}G stake</strong> will be forfeited.</>}
              </p>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setConfirmExit(false)} className={`${SECONDARY} flex-1 h-10`}>Stay in Match</button>
                <button type="button" onClick={() => void leaveBattle()} className="flex-1 h-10 bg-rose-600 text-xs font-black uppercase text-white hover:bg-rose-500 cursor-pointer">Forfeit &amp; Leave</button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  /* ══════════════════ VIEW 2: DECK BUILDER ══════════════════ */
  if (setupMode) {
    const rawPool = setupMode.id === "draft" ? fullCatalog : ownedCards;
    const q = deckSearch.trim().toLowerCase();
    const pool = q ? rawPool.filter((c) => c.name.toLowerCase().includes(q) || c.rarity.toLowerCase().includes(q) || c.series.toLowerCase().includes(q)) : rawPool;
    const full = selectedDeckIds.length === setupMode.deckSize;
    const pickedCards = selectedDeckIds.map((id) => rawPool.find((c) => c.id === id)).filter((c): c is Performer => Boolean(c));
    const pickedAvgOvr = pickedCards.length ? Math.round(pickedCards.reduce((s, c) => s + c.overall, 0) / pickedCards.length) : 0;
    const pickedSynergy = evaluateDeckSynergies(pickedCards.map((c) => ({ id: c.id, name: c.name, series: c.series, rarity: c.rarity, cardType: c.cardType, overall: c.overall, attributes: c.attributes })));
    const autoFill = () => {
      const top = [...rawPool].sort((a, b) => b.overall - a.overall).filter((c) => !selectedDeckIds.includes(c.id)).slice(0, Math.max(0, setupMode.deckSize - selectedDeckIds.length)).map((c) => c.id);
      setSelectedDeckIds((p) => [...p, ...top].slice(0, setupMode.deckSize));
    };
    return (
      <main ref={pageRef} style={pageStyle} className={PAGE}>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" disabled={loading} onClick={() => { setSetupMode(null); setError(null); }} className={ICON_BTN} aria-label="Back to lobby"><ChevronLeft size={16} /></button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-lg font-black uppercase italic leading-none tracking-tight">{setupMode.title}</h1>
                {effectivePractice && <span className="border border-violet-500/40 bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-violet-600 dark:text-violet-300">Practice</span>}
              </div>
              {activeBot && <p className={`mt-0.5 truncate text-[11px] ${SUB}`}>Pick {setupMode.deckSize} cards vs <strong className="text-[var(--text-primary)]">{activeBot.name}</strong></p>}
            </div>
          </div>
          {rawPool.length > 8 && (
            <div className="relative w-full sm:w-64">
              <Search className={`pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${MUTED}`} />
              <input type="text" value={deckSearch} onChange={(e) => setDeckSearch(e.target.value)} placeholder="Filter cards…" className={`${FIELD} pl-8 pr-7`} />
              {deckSearch && <button type="button" onClick={() => setDeckSearch("")} aria-label="Clear" className={`absolute right-2 top-1/2 -translate-y-1/2 ${MUTED} hover:text-[var(--text-primary)]`}><X size={13} /></button>}
            </div>
          )}
        </header>
        <ErrorStrip message={error} />
        {rawPool.length < setupMode.deckSize && (
          <div className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs ${SUB}`}>
            <span>Needs {setupMode.deckSize} cards ({rawPool.length} available).</span>
            {setupMode.id !== "draft" && <button type="button" onClick={onGoToShop} className={`font-black uppercase tracking-wider text-[var(--accent)] hover:underline ${FOCUS}`}>Browse Market →</button>}
          </div>
        )}
        {(savedDecks.length > 0 || pickedSynergy.activeSynergies.length > 0) && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-4 py-2 sm:px-6">
            {savedDecks.length > 0 && setupMode.id !== "draft" && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--text-muted)]">Saved:</span>
                {savedDecks.map((d) => {
                  const usable = d.cardIds.filter((id) => rawPool.some((c) => c.id === id));
                  if (!usable.length) return null;
                  return <button key={d.id} type="button" onClick={() => setSelectedDeckIds(usable.slice(0, setupMode.deckSize))} className="shrink-0 border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 text-[10px] font-bold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]">{d.isDefault ? "★ " : ""}{d.name} ({Math.min(usable.length, setupMode.deckSize)})</button>;
                })}
              </div>
            )}
            {pickedSynergy.activeSynergies.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {pickedSynergy.activeSynergies.map((s) => <span key={s.id} title={s.description} className="border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-black text-emerald-300">{s.label}</span>)}
              </div>
            )}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6">
          <div className={POOL_GRID}>
            {pool.map((card) => {
              const picked = selectedDeckIds.includes(card.id);
              const unavailable = loading || (full && !picked);
              return <GameCard key={card.id} card={card} selected={picked} disabled={unavailable} onClick={unavailable ? undefined : () => toggleDeckCard(card.id, setupMode.deckSize)} className={`${CARD_FIT} ${full && !picked ? "opacity-45" : ""}`} />;
            })}
          </div>
        </div>
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-2.5 pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-2.5">
          <div className="flex items-center gap-2">
            {Array.from({ length: setupMode.deckSize }, (_, idx) => {
              const card = pickedCards[idx];
              if (!card) return <div key={`empty-${idx}`} className={`grid h-12 w-9 place-items-center border border-dashed border-[var(--border-strong)] bg-[var(--bg-app)] font-display text-[10px] font-black italic ${MUTED}`}>{String(idx + 1).padStart(2, "0")}</div>;
              return <button key={card.id} type="button" onClick={() => toggleDeckCard(card.id, setupMode.deckSize)} title={`Remove ${card.name}`} className="group relative h-12 w-9 overflow-hidden border border-[var(--accent)] bg-[var(--bg-elevated)] cursor-pointer"><img src={card.portraitUrl} alt={card.name} referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" /><span className="absolute inset-0 grid place-items-center bg-black/65 opacity-0 transition-opacity group-hover:opacity-100"><X size={12} className="text-white" /></span></button>;
            })}
            <div className="ml-1 hidden sm:block">
              <div className={`tabular-nums ${LABEL}`}>{selectedDeckIds.length}/{setupMode.deckSize} Selected</div>
              <div className="text-xs font-black tabular-nums">{pickedAvgOvr > 0 ? `${pickedAvgOvr} Avg OVR` : "Pick your squad"}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!full && rawPool.length >= setupMode.deckSize && <button type="button" disabled={loading} onClick={autoFill} className={`${SECONDARY} h-11`}><Sparkles size={13} className="text-[var(--accent)]" />Auto-Pick</button>}
            <button type="button" disabled={!full || loading || !activeBot} onClick={() => {
              if (!effectivePractice && !hasSeasonEncounterContext && !initialStoryId && pendingMode) {
                setShowStakeConfirm(true);
              } else {
                effectivePractice ? startOfflineBattle(setupMode.id, selectedDeckIds) : void startServerBattle(setupMode.id, selectedDeckIds);
              }
            }} className={`${PRIMARY} min-w-[170px]`}>
              {loading ? "Starting…" : "Start Battle"}<ChevronRight size={15} className="stroke-[3]" />
            </button>
          </div>
        </footer>
      </main>
    );
  }

  /* ══════════════════ VIEW 3: CLEAN LOBBY ══════════════════ */
  return (
    <main ref={pageRef} style={pageStyle} className={PAGE}>
      <ErrorStrip message={error} />

      <header className="relative z-20 flex shrink-0 items-center justify-between px-3 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:px-6 lg:pt-2.5">


        <div className="flex items-center gap-1.5">
          {canPracticeOffline && (
            <div role="group" aria-label="Match type" className={`inline-flex shrink-0 p-0.5 ${INSET}`}>
              <button type="button" onClick={() => setPracticeToggle(false)} className={`h-8 px-2.5 text-[10px] font-black uppercase tracking-[0.12em] transition cursor-pointer ${FOCUS} ${!effectivePractice ? "bg-[var(--accent)] text-[var(--accent-fg)]" : `${SUB}`}`}>Ranked</button>
              <button type="button" onClick={() => setPracticeToggle(true)} className={`h-8 px-2.5 text-[10px] font-black uppercase tracking-[0.12em] transition cursor-pointer ${FOCUS} ${effectivePractice ? "bg-violet-500 text-white" : `${SUB}`}`}>Practice</button>
            </div>
          )}
          {canSwitchBots && (
            <button type="button" disabled={loading} onClick={() => setShowRosterModal(true)} className={`${ICON_BTN} h-8 w-8 overflow-hidden p-0.5`} title="Change opponent" aria-label="Change opponent">
              <img src="/assets/icons/battle-opponent.jpg" alt="Change opponent" className="h-full w-full rounded-[2px] object-cover" />
            </button>
          )}
          {!hasSeasonEncounterContext && !initialStoryId && (
            <button type="button" onClick={() => setCompetitiveOpen(true)} className={`${ICON_BTN} h-8 w-8 overflow-hidden p-0.5`} title="Ranked & Tournaments" aria-label="Ranked & Tournaments">
              <img src="/assets/icons/battle-trophy.jpg" alt="Ranked & Tournaments" className="h-full w-full rounded-[2px] object-cover" />
            </button>
          )}
          {!hasSeasonEncounterContext && !initialStoryId && (
            <button type="button" disabled={loading} onClick={() => setPvpOpen(true)} className={`${ICON_BTN} h-8 w-8`} title="Online PvP" aria-label="Online PvP">
              <Swords size={14} className="text-[var(--accent)]" />
            </button>
          )}
          {ownedCards.length === 0 && (
            <button type="button" onClick={onGoToShop} className={`${SECONDARY} h-8 px-2 text-[10px] !text-[var(--accent)]`}>Shop →</button>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-2">
          {/*<h1 className="whitespace-nowrap font-display text-lg font-black uppercase italic tracking-tight sm:text-xl">Battle Arena</h1>*/}
          {hasSeasonEncounterContext && <span className="bg-rose-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-white">Season</span>}
          {initialStoryId && !hasSeasonEncounterContext && <span className="bg-[var(--accent)] px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-[var(--accent-fg)]">Story</span>}
          {winStreak > 0 && (
            <span className="inline-flex h-6 items-center gap-1 px-1.5 text-[10px] font-black uppercase text-amber-400">
              <img src="/assets/icons/win-streak.jpg" alt="" className="h-4 w-4 rounded-[2px] object-cover" />
              <span>{winStreak}W</span>
            </span>
          )}
        </div>
      </header>

      <section className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 sm:px-8">
        {activeBot ? (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none overflow-hidden text-center">
              <span className="block truncate font-display font-black uppercase italic leading-none tracking-tighter text-[var(--text-primary)] opacity-[0.045]"
                style={{ fontSize: "clamp(4.5rem,14vw,11rem)" }}>{activeBot.name}</span>
            </div>

            <div aria-hidden="true" className="pointer-events-none absolute inset-x-12 bottom-6 h-px bg-gradient-to-r from-transparent via-[var(--border-strong)] to-transparent" />

            {canSwitchBots && (
              <>
                <button type="button" disabled={loading} onClick={() => stepBot(-1)} aria-label="Previous opponent" className={`absolute left-3 top-1/2 z-20 grid h-12 w-10 -translate-y-1/2 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] sm:left-6 cursor-pointer ${FOCUS}`}><ChevronLeft size={20} /></button>
                <button type="button" disabled={loading} onClick={() => stepBot(1)} aria-label="Next opponent" className={`absolute right-3 top-1/2 z-20 grid h-12 w-10 -translate-y-1/2 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)] sm:right-6 cursor-pointer ${FOCUS}`}><ChevronRight size={20} /></button>
              </>
            )}

            <div className="relative z-10 flex h-full w-full max-w-5xl items-end justify-center">
              <BotPortrait bot={activeBot} className={`pointer-events-none h-[94%] max-h-[520px] w-auto max-w-[75%] select-none object-contain object-bottom text-8xl transition ${activeBotLock.locked ? "grayscale opacity-45" : ""}`} />
              {activeBotLock.locked && (
                <div className="absolute inset-0 z-30 flex items-center justify-center">
                  <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-[#101216]/90 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-200 shadow-xl">
                    <Lock size={15} className="text-amber-400" /><span>Locked · Req Lv.{activeBotLock.requiredLevel}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="pointer-events-none absolute bottom-5 left-14 z-20 hidden max-w-xs md:block lg:left-20">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${isVillainMatch ? "bg-rose-500 text-white" : "bg-[var(--accent)] text-[var(--accent-fg)]"}`}>
                  {isVillainMatch ? "Season Villain" : activeBot.difficulty}
                </span>
                <span className={LABEL}>{activeBot.personality} AI</span>
              </div>
              <h2 className="mt-1.5 font-display text-3xl font-black uppercase italic leading-none tracking-tight lg:text-4xl">{activeBot.name}</h2>
              <p className={`mt-1 text-xs font-semibold ${SUB}`}>{activeBot.title}</p>
            </div>
            <div className="pointer-events-none absolute bottom-5 right-14 z-20 hidden text-right md:block lg:right-20">
              <div className={LABEL}>Favorite Stat</div>
              <div className="font-display text-xl font-black uppercase italic">{activeBot.preferredAttribute}</div>
              <div className={`mt-3 ${LABEL}`}>{effectivePractice ? "Practice Mode" : "Win Bounty"}</div>
              <div className="mt-0.5 flex items-center justify-end gap-2.5 text-sm font-black tabular-nums">
                {effectivePractice ? <span className="text-violet-600 dark:text-violet-300">No Rewards</span> : (<><span className="inline-flex items-center gap-1"><Coin />+{activeBot.rewardCoins}</span><span className="text-[var(--accent)]">+{activeBot.rewardExp} EXP</span></>)}
              </div>
            </div>

            <div className="pointer-events-none absolute inset-x-4 bottom-2 z-20 flex items-end justify-between md:hidden">
              <div className={`px-3 py-1.5 ${PANEL}`}>
                <div className="font-display text-base font-black uppercase italic leading-none">{activeBot.name}</div>
                <div className={`mt-0.5 text-[10px] font-bold uppercase ${SUB}`}>{activeBot.difficulty} · Fav {activeBot.preferredAttribute}</div>
              </div>
              <div className={`px-3 py-1.5 text-xs font-black tabular-nums ${PANEL}`}>
                {effectivePractice ? <span className="text-violet-500">Practice</span> : <span className="text-[var(--accent)]">+{activeBot.rewardCoins}G</span>}
              </div>
            </div>
          </>
        ) : (
          <div className={`text-center text-xs ${SUB}`}>No AI opponents available.</div>
        )}
      </section>

      <footer className="relative z-20 shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:py-4">
        <div className="mx-auto flex w-full max-w-[1380px] flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className={`flex items-center gap-2 border px-3.5 py-2 ${INSET}`}>
              <span className={`text-[10px] font-black uppercase tracking-wider ${MUTED}`}>Mode</span>
              <span className="font-display text-sm font-black uppercase italic tracking-tight">{activeMode.title}</span>
            </div>
            {stakeCoins > 0 && !effectivePractice && (
              <div className="flex items-center gap-1.5 border border-amber-500/40 bg-amber-500/10 px-3 py-2">
                <img src="/assets/icons/gold.png" alt="" className="h-4 w-4" />
                <span className="text-xs font-black tabular-nums text-amber-300">{stakeCoins}G Staked</span>
              </div>
            )}
          </div>

          <div className="flex w-full items-center gap-2 lg:w-auto">
            {needsCards ? (
              <button type="button" onClick={onGoToShop} className={`${PRIMARY} h-12 w-full whitespace-nowrap px-6 text-xs sm:text-sm lg:w-auto`}>
                Get Cards in Market <ChevronRight size={16} className="stroke-[3]" />
              </button>
            ) : (
              <button
                type="button"
                disabled={locked}
                onClick={() => setShowModeSelect(true)}
                className={`${PRIMARY} h-12 w-full whitespace-nowrap px-6 text-xs sm:text-sm lg:w-auto lg:min-w-[220px] ${activeBotLock.locked ? "!bg-zinc-600 !text-zinc-300 grayscale opacity-55" : ""}`}
              >
                {activeBotLock.locked ? (<><Lock size={14} /><span>Locked · Lv.{activeBotLock.requiredLevel}</span></>) : loading ? "Starting…" : <>Play <ChevronRight size={16} className="stroke-[3]" /></>}
              </button>
            )}
          </div>
        </div>
      </footer>

      {showModeSelect && (
        <ModeSelectModal
          modes={MODES} ownedCardCount={ownedCards.length} effectivePractice={effectivePractice}
          activeBot={activeBot}
          onSelectMode={handleModeSelect} onClose={() => setShowModeSelect(false)} onGoToShop={onGoToShop}
        />
      )}
      {showStakeConfirm && (
        <StakeConfirmModal
          activeBot={activeBot} playerLevel={playerLevel} playerCoins={playerCoins} currentStake={stakeCoins}
          onConfirm={handleStakeConfirm} onSkip={handleStakeSkip} onClose={() => { setShowStakeConfirm(false); setStakeCoins(0); }}
        />
      )}
      {showRosterModal && canSwitchBots && activeBot && (
        <OpponentRosterModal bots={availableBots} selectedBotId={activeBot.id} onSelect={setSelectedBotId} onClose={() => setShowRosterModal(false)} />
      )}
      {competitiveOpen && (
        <CompetitiveHubModal
          onClose={() => setCompetitiveOpen(false)}
          onUserUpdated={(u) => onUserUpdated(u)}
          onLaunchTournamentMatch={() => { setCompetitiveOpen(false); setPvpOpen(true); }}
        />
      )}
    </main>
  );
};
