import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FastForward,
  ScrollText,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { api, API_BASE } from "../../api/client";
import type {
  BackendBattleMode,
  BackendBattleState,
} from "../../api/client";
import type {
  BotOpponent,
  Performer,
  PerformerAttributes,
  UserProfile,
} from "../../types/game";
import { GameCard } from "../GameCard";
import { MediaPlayer } from "../MediaPlayer";

interface BattlePageProps {
  ownedCards: Performer[];
  fullCatalog: Performer[];
  bots: BotOpponent[];
  initialBotId?: string | null;
  initialStoryId?: string | null;
  initialSeasonId?: string | null;
  initialSeasonEncounterId?: string | null;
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

type RoundClashData = NonNullable<
  Awaited<ReturnType<typeof api.battles.play>>["roundResult"]
>;

type DifficultyFilter = "all" | "rookie" | "pro" | "boss";

/* ───────────── Shared style tokens ───────────── */

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";

const PAGE = "min-h-0 flex-1 overflow-y-auto bg-transparent text-white";
const WRAP =
  "mx-auto w-full max-w-[1380px] px-4 pt-4 sm:px-6 sm:pt-5 " +
  "pb-[calc(6.5rem+env(safe-area-inset-bottom))]";

const PRIMARY =
  `inline-flex h-10 items-center justify-center gap-2 bg-[var(--accent)] px-4 ` +
  `text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] ` +
  `transition enabled:hover:brightness-110 enabled:active:scale-[0.98] ` +
  `disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${CTA_CUT} ${FOCUS}`;

const SECONDARY =
  `inline-flex h-10 items-center justify-center gap-2 border border-[#252830] ` +
  `bg-[#15171c] px-4 text-xs font-bold uppercase tracking-wider text-zinc-200 ` +
  `transition enabled:hover:border-white/30 enabled:hover:text-white ` +
  `disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${FOCUS}`;

const HAND_GRID =
  "grid grid-cols-2 items-start gap-3 sm:grid-cols-3 md:grid-cols-4 " +
  "lg:grid-cols-5 xl:grid-cols-6";

const CARD_FIT =
  "!w-full !min-w-0 !max-w-full !h-auto !max-h-none " +
  "!min-h-[14rem] aspect-[8/11]";

const QUICK_DUEL: ModeConfig = {
  id: "quick_duel",
  title: "Quick Duel",
  shortDesc: "Instant auto-dealt hand. Pick stats and clear the opposing squad.",
  deckLabel: "Auto Deck",
  roundsLabel: "12 Rounds",
  deckSize: 0,
};

const OTHER_MODES: ModeConfig[] = [
  {
    id: "best_of_five",
    title: "Best of Five",
    shortDesc: "Bring 5 owned cards. Played cards rest for two turns.",
    deckLabel: "5 Owned",
    roundsLabel: "12 Rounds",
    deckSize: 5,
  },
  {
    id: "draft",
    title: "Draft Battle",
    shortDesc: "Draft any 5 cards from the full catalog — even unowned.",
    deckLabel: "5 Catalog",
    roundsLabel: "12 Rounds",
    deckSize: 5,
  },
  {
    id: "team",
    title: "Team Battle",
    shortDesc: "Tight 3-card squad clash. Outlast the opposing trio.",
    deckLabel: "3 Owned",
    roundsLabel: "10 Rounds",
    deckSize: 3,
  },
  {
    id: "survival",
    title: "Survival",
    shortDesc: "Endurance gauntlet. Keep your hand alive up to 15 rounds.",
    deckLabel: "Auto Deck",
    roundsLabel: "15 Rounds",
    deckSize: 0,
  },
];

const MODES: ModeConfig[] = [QUICK_DUEL, ...OTHER_MODES];

const AUTO_ATTRIBUTES: (keyof PerformerAttributes)[] = [
  "face",
  "ass",
  "kink",
  "breasts",
  "nasty",
];

const ATTR_PILLS: { key: keyof PerformerAttributes; label: string }[] = [
  { key: "face", label: "Face" },
  { key: "ass", label: "Ass" },
  { key: "kink", label: "Kink" },
  { key: "breasts", label: "Bust" },
  { key: "nasty", label: "Nasty" },
  { key: "pop", label: "Pop" },
];

/* ───────────── Small Helpers ───────────── */

const Coin: React.FC = () => (
  <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[9px] font-extrabold flex items-center justify-center ring-1 ring-black/30 shrink-0">
    G
  </span>
);

function botPortraitSrc(bot: BotOpponent) {
  const raw = (bot.avatarUrl || bot.bannerUrl || "").trim();
  if (!raw) return "";
  return raw.replace(
    /^https?:\/\/(127\.0\.0\.1|localhost):4000\/api\//,
    `${API_BASE}/`
  );
}

function BotPortrait({
  bot,
  className,
}: {
  bot: BotOpponent;
  className: string;
}) {
  const src = botPortraitSrc(bot);
  const [failedSrc, setFailedSrc] = useState("");
  if (!src || failedSrc === src) {
    return (
      <span
        aria-hidden="true"
        className={`${className} grid place-items-center font-display font-black italic text-zinc-600 select-none`}
      >
        {bot.name.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}

function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-200"
    >
      {message}
    </p>
  );
}

function AlivePips({
  deck,
  hpMap,
  tone,
}: {
  deck: Performer[];
  hpMap: Record<string, number>;
  tone: "player" | "ai";
}) {
  if (!deck.length) return null;
  return (
    <div className="flex items-center gap-1" aria-label="Surviving cards">
      {deck.map((card) => {
        const alive = (hpMap[card.id] ?? card.hp ?? 6) > 0;
        return (
          <span
            key={card.id}
            title={`${card.name}: ${hpMap[card.id] ?? card.hp ?? 6} HP`}
            className={`h-2 w-4 transition-colors ${
              alive
                ? tone === "player"
                  ? "bg-[var(--accent)]"
                  : "bg-rose-500"
                : "bg-white/[0.08]"
            }`}
          />
        );
      })}
    </div>
  );
}

/* ───────────── Scalable Opponent Roster Modal ───────────── */

function OpponentRosterModal({
  bots,
  selectedBotId,
  onSelect,
  onClose,
}: {
  bots: BotOpponent[];
  selectedBotId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("all");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const counts = useMemo(() => {
    const c = { all: bots.length, rookie: 0, pro: 0, boss: 0 };
    for (const b of bots) {
      if (b.difficulty === "rookie") c.rookie += 1;
      else if (b.difficulty === "pro") c.pro += 1;
      else if (b.difficulty === "boss") c.boss += 1;
    }
    return c;
  }, [bots]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bots.filter((b) => {
      if (difficulty !== "all" && b.difficulty !== difficulty) return false;
      if (!q) return true;
      return `${b.name} ${b.title} ${b.personality} ${b.preferredAttribute}`
        .toLowerCase()
        .includes(q);
    });
  }, [bots, search, difficulty]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select Opponent"
        onClick={(e) => e.stopPropagation()}
        className={`anim-enter-bottom w-full max-w-4xl max-h-[85dvh] border border-[#252830] bg-[#14161b] flex flex-col overflow-hidden shadow-2xl ${CUT}`}
      >
        {/* Modal Header */}
        <div className="shrink-0 border-b border-[#252830] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-black italic uppercase tracking-tight">
              Select Opponent
            </h2>
            <p className="mt-0.5 text-xs text-[#8e95a2]">
              Showing {filtered.length} of {bots.length} challengers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close opponent roster"
            className={`h-9 w-9 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-zinc-400 hover:text-[var(--accent)] grid place-items-center transition-colors cursor-pointer ${FOCUS}`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Search & Difficulty Filters */}
        <div className="shrink-0 border-b border-[#252830] bg-[#101216] px-5 py-3 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#8e95a2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, title, AI style, stat..."
              className={`h-9 w-full border border-[#252830] bg-[#15171c] pl-9 pr-8 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(["all", "rookie", "pro", "boss"] as const).map((tier) => {
              const active = difficulty === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setDifficulty(tier)}
                  className={`h-9 px-3 border text-[10px] font-black uppercase tracking-[0.14em] transition cursor-pointer shrink-0 tabular-nums ${FOCUS} ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:text-white"
                  }`}
                >
                  {tier} ({counts[tier]})
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Bot Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#8e95a2] border border-dashed border-[#252830]">
              No opponents match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map((bot) => {
                const selected = bot.id === selectedBotId;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    onClick={() => {
                      onSelect(bot.id);
                      onClose();
                    }}
                    className={`group flex overflow-hidden border text-left transition-colors cursor-pointer ${CUT_SM} ${FOCUS} ${
                      selected
                        ? "border-[var(--accent)] bg-[#141912]"
                        : "border-[#252830] bg-[#101216] hover:border-white/30"
                    }`}
                  >
                    <div className="relative w-20 shrink-0 border-r border-[#252830] bg-[#0c0e12] overflow-hidden min-h-[96px]">
                      <BotPortrait
                        bot={bot}
                        className="absolute inset-0 h-full w-full object-cover object-top text-2xl"
                      />
                    </div>

                    <div className="min-w-0 flex-1 p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[9px] font-black uppercase tracking-[0.16em] text-[#8e95a2]">
                            {bot.difficulty} · {bot.personality}
                          </span>
                          {selected && (
                            <span className="bg-[var(--accent)] text-[var(--accent-fg)] px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="mt-1 font-display text-base font-black italic uppercase tracking-tight leading-tight text-white truncate">
                          {bot.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#9ca3af] truncate">
                          {bot.title}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#252830] pt-2 text-[10px] font-bold tabular-nums">
                        <span className="text-[#8e95a2] uppercase">
                          Fav: <strong className="text-zinc-200">{bot.preferredAttribute}</strong>
                        </span>
                        <span className="text-[var(--accent)]">
                          +{bot.rewardCoins}G · +{bot.rewardExp} EXP
                        </span>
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

/* ───────────── Season Story Scene Modal ───────────── */

const SeasonVictorySceneModal: React.FC<{
  scene: NonNullable<BackendBattleState["seasonVictoryScene"]>;
  onClose: () => void;
}> = ({ scene, onClose }) => {
  const [index, setIndex] = useState(0);
  const [nodeId, setNodeId] = useState(scene.nodes?.[0]?.id ?? "");
  const activeNode = scene.nodes?.find((node) => node.id === nodeId);
  const activeChoices = activeNode?.choices ?? [];
  const musicRef = useRef<HTMLAudioElement>(null);
  const soundRef = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<number | null>(null);
  const closeFadeRef = useRef<number | null>(null);
  const lines = scene.lines.length
    ? scene.lines
    : ["The encounter has been cleared."];
  const eventLabel =
    scene.event === "firstEncounter"
      ? "First Encounter"
      : scene.event === "firstLoss"
      ? "First Defeat"
      : "First Victory";

  useEffect(() => {
    if (scene.musicUrl) {
      window.dispatchEvent(
        new CustomEvent("acc_story_scene_audio", { detail: true })
      );
    }
    const music = musicRef.current;
    const sound = soundRef.current;
    const musicVolume = Number(
      localStorage.getItem("acc_game_music_volume") ?? "0.25"
    );
    const effectsVolume = Number(
      localStorage.getItem("acc_game_effects_volume") ?? "0.65"
    );
    if (music && scene.musicUrl) {
      const target = Math.max(0, Math.min(1, musicVolume));
      music.volume = 0;
      void music.play().catch(() => undefined);
      fadeRef.current = window.setInterval(() => {
        if (!music) return;
        if (music.volume >= target - 0.05) {
          music.volume = target;
          if (fadeRef.current !== null) window.clearInterval(fadeRef.current);
          fadeRef.current = null;
        } else {
          music.volume = Math.min(target, music.volume + 0.05);
        }
      }, 40);
    }
    if (sound && scene.soundUrl) {
      sound.volume = Math.max(0, Math.min(1, effectsVolume));
      void sound.play().catch(() => undefined);
    }
    return () => {
      if (fadeRef.current !== null) window.clearInterval(fadeRef.current);
      if (closeFadeRef.current !== null)
        window.clearInterval(closeFadeRef.current);
      if (music) {
        music.pause();
        music.currentTime = 0;
      }
      if (sound) {
        sound.pause();
        sound.currentTime = 0;
      }
      if (scene.musicUrl) {
        window.dispatchEvent(
          new CustomEvent("acc_story_scene_audio", { detail: false })
        );
      }
    };
  }, [scene.musicUrl, scene.soundUrl]);

  const finishScene = () => {
    const music = musicRef.current;
    if (!music || music.paused || !scene.musicUrl) {
      onClose();
      return;
    }
    if (fadeRef.current !== null) window.clearInterval(fadeRef.current);
    closeFadeRef.current = window.setInterval(() => {
      music.volume = Math.max(0, music.volume - 0.08);
      if (music.volume <= 0.01) {
        if (closeFadeRef.current !== null)
          window.clearInterval(closeFadeRef.current);
        closeFadeRef.current = null;
        onClose();
      }
    }, 40);
  };

  const advance = () => {
    if (scene.nodes?.length) {
      if (activeChoices.length) return;
      finishScene();
      return;
    }
    index >= lines.length - 1 ? finishScene() : setIndex((value) => value + 1);
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/85 p-3 backdrop-blur-sm sm:items-center sm:p-6">
      <audio
        ref={musicRef}
        src={scene.musicUrl || undefined}
        loop
        preload="auto"
      />
      <audio ref={soundRef} src={scene.soundUrl || undefined} preload="auto" />
      <section
        className={`relative flex min-h-[min(78vh,620px)] w-full max-w-5xl flex-col justify-end overflow-hidden border border-[#252830] bg-[#101216] shadow-2xl ${CUT}`}
      >
        {scene.backgroundUrl && (
          <img
            src={scene.backgroundUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#080a0d] via-[#080a0d]/65 to-black/10" />
        {(activeNode?.portraitUrl || scene.portraitUrl) && (
          <img
            src={activeNode?.portraitUrl || scene.portraitUrl}
            alt={scene.speaker}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute bottom-0 right-0 max-h-[82%] max-w-[58%] object-contain object-bottom drop-shadow-2xl select-none"
          />
        )}
        <div className="relative z-10 p-5 sm:p-8">
          <div className="mb-3 inline-flex items-center gap-2 border border-[var(--accent)]/40 bg-black/70 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-[var(--accent)]">
            Campaign Story · {eventLabel}
          </div>
          <div
            className={`max-w-2xl border border-[#252830] bg-[#0d1015]/92 p-5 shadow-xl backdrop-blur-md sm:p-6 ${CUT_SM}`}
          >
            <p className="font-display text-xs font-black italic uppercase tracking-[0.18em] text-[var(--accent)]">
              {activeNode?.speaker || scene.speaker}
            </p>
            <p className="mt-2.5 min-h-20 whitespace-pre-wrap text-base font-medium leading-relaxed text-white sm:text-lg">
              {activeNode?.text ?? lines[index]}
            </p>
            {scene.nodes?.length && activeChoices.length ? (
              <div className="mt-5 flex flex-col gap-2">
                {activeChoices.map((choice, choiceIndex) => (
                  <button
                    key={`${activeNode?.id}-${choiceIndex}`}
                    type="button"
                    onClick={() => setNodeId(choice.nextNodeId)}
                    className={`flex min-h-11 items-center gap-3 border border-[#252830] bg-[#15171c] px-4 py-3 text-left text-sm text-white transition hover:border-[var(--accent)] cursor-pointer ${FOCUS}`}
                  >
                    <span className="font-display text-xs font-black italic tabular-nums text-[var(--accent)]">
                      {String(choiceIndex + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1 font-medium">{choice.label}</span>
                    <ChevronRight size={14} className="text-zinc-400" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#8e95a2]">
                  {scene.nodes?.length
                    ? "Story Branch"
                    : `${index + 1} / ${lines.length}`}
                </span>
                <button type="button" onClick={advance} className={PRIMARY}>
                  Continue Campaign
                  <ChevronRight size={14} className="stroke-[3]" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

/* ───────────── VS Splash ───────────── */

function VersusSplash({
  battle,
  bot,
  modeTitle,
  story,
  onClose,
}: {
  battle: BackendBattleState;
  bot: BotOpponent;
  modeTitle: string;
  story?: string | null;
  onClose: () => void;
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
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    const enter = window.setTimeout(() => setEntered(true), 40);
    const badge = window.setTimeout(() => setBadgeIn(true), 650);
    const auto = window.setTimeout(() => onCloseRef.current(), 3000);
    return () => {
      window.clearTimeout(enter);
      window.clearTimeout(badge);
      window.clearTimeout(auto);
    };
  }, []);

  const deckSize = battle.playerDeck?.length ?? 0;

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Versus: You against ${bot.name}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={onClose}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none overflow-hidden border-0 bg-[#0b0c0e] p-0 text-white backdrop:bg-black/80 cursor-pointer"
    >
      <div
        className={`absolute inset-0 bg-[#15171c] [clip-path:polygon(0_0,57%_0,43%_100%,0_100%)] transition-transform duration-500 ease-out motion-reduce:transition-none ${
          entered
            ? "translate-x-0"
            : "-translate-x-full motion-reduce:translate-x-0"
        }`}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--accent)]/[0.08] via-transparent to-transparent" />
        <div className="absolute inset-y-0 left-0 flex w-[50%] items-center">
          <div className="min-w-0 pl-6 pr-6 sm:pl-12 lg:pl-20">
            <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.24em] text-[#8e95a2]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-70 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" />
              </span>
              Player
            </p>
            <h2 className="mt-2 font-display text-4xl font-black italic uppercase leading-none tracking-tight drop-shadow sm:text-6xl lg:text-7xl">
              You
            </h2>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#9ca3af]">
              {deckSize > 0 ? `${deckSize}-card hand ready` : "Auto deck ready"}
            </p>
          </div>
        </div>
      </div>

      <div
        className={`absolute inset-0 bg-[#191014] [clip-path:polygon(57%_0,100%_0,100%_100%,43%_100%)] transition-transform duration-500 ease-out motion-reduce:transition-none ${
          entered
            ? "translate-x-0"
            : "translate-x-full motion-reduce:translate-x-0"
        }`}
      >
        <div className="absolute inset-0 bg-gradient-to-bl from-rose-500/[0.07] via-transparent to-transparent" />
        <BotPortrait
          bot={bot}
          className="pointer-events-none absolute bottom-0 right-[2%] h-[78%] w-auto max-w-[55%] select-none object-contain object-bottom opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-[#0b0c0e]/60" />
        <div className="absolute inset-y-0 right-0 flex w-[50%] items-center justify-end">
          <div className="min-w-0 pl-6 pr-6 text-right sm:pr-12 lg:pr-20">
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#8e95a2]">
              Opponent · {bot.difficulty}
            </p>
            <h2 className="mt-2 font-display text-4xl font-black italic uppercase leading-none tracking-tight drop-shadow sm:text-6xl lg:text-7xl">
              {bot.name}
            </h2>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#9ca3af]">
              {bot.personality} AI
            </p>
            <p className="mt-1.5 text-xs font-bold tabular-nums text-[var(--accent)]">
              +{bot.rewardCoins}G · +{bot.rewardExp} EXP on win
            </p>
          </div>
        </div>
      </div>

      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <line
          x1="57"
          y1="0"
          x2="43"
          y2="100"
          pathLength={1}
          stroke="var(--accent)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeDasharray={1}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
          style={{ strokeDashoffset: entered ? 0 : 1 }}
        />
      </svg>

      <div
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none ${
          badgeIn
            ? "scale-100 opacity-100"
            : "scale-50 opacity-0 motion-reduce:scale-100 motion-reduce:opacity-100"
        }`}
      >
        <span className="inline-flex h-16 w-16 items-center justify-center bg-[var(--accent)] text-[var(--accent-fg)] sm:h-20 sm:w-20 [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_14px),calc(100%_-_14px)_100%,0_100%)]">
          <span className="font-display text-2xl font-black italic tracking-tight sm:text-3xl">
            VS
          </span>
        </span>
      </div>

      <div
        className={`absolute bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 transition-opacity duration-500 ${
          badgeIn ? "opacity-100" : "opacity-0"
        }`}
      >
        <span className="inline-flex items-center gap-2 border border-white/15 bg-black/60 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-white/90 backdrop-blur-sm">
          {story && (
            <span className="text-[var(--accent)]">Story Battle ·</span>
          )}
          {modeTitle}
        </span>
        <button
          type="button"
          autoFocus
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          className={`${FOCUS} inline-flex items-center gap-2.5 bg-[var(--accent)] pl-4 pr-5 py-2.5 font-display text-sm font-black italic uppercase tracking-wider text-[var(--accent-fg)] [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]`}
        >
          Fight
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
        <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">
          Tap anywhere to skip
        </p>
      </div>
    </dialog>
  );
}

/* ───────────── Clash Overlay ───────────── */

function ClashOverlay({
  round,
  battle,
  onClose,
}: {
  round: RoundClashData;
  battle: BackendBattleState;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [settled, setSettled] = useState(false);
  const [videoFull, setVideoFull] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    setSettled(false);
    setVideoFull(false);
    const reveal = window.setTimeout(() => setSettled(true), 450);
    const expand = round.winnerVideoUrl
      ? window.setTimeout(() => setVideoFull(true), 2400)
      : undefined;
    return () => {
      window.clearTimeout(reveal);
      if (expand !== undefined) {
        window.clearTimeout(expand);
      }
    };
  }, [round]);

  const renderSide = (side: "player" | "ai") => {
    const player = side === "player";
    const card = player ? round.playerCard : round.aiCard;
    const hpMap = player ? battle.playerCardHp : battle.aiCardHp;
    const value = player ? round.playerValue : round.aiValue;
    const won = round.winner === side;
    const lost = round.winner !== "draw" && !won;

    return (
      <div className="mx-auto w-full min-w-0 max-w-[230px]">
        <p className="mb-2 truncate text-center text-[10px] font-black uppercase tracking-[0.2em] text-[#9ca3af]">
          {player ? "You" : battle.bot?.name ?? "Opponent"}
        </p>
        <div
          className={`transition-[transform,filter,opacity] duration-700 motion-reduce:transition-none ${
            !settled
              ? ""
              : lost
              ? "scale-95 opacity-50 grayscale"
              : won
              ? "motion-safe:scale-[1.03]"
              : ""
          }`}
        >
          <GameCard
            card={card}
            selected={won}
            hp={hpMap[card.id] ?? card.hp ?? 6}
            maxHp={card.hp ?? 6}
            className={CARD_FIT}
          />
        </div>
        <p className="mt-3 text-center font-display text-3xl font-black italic tabular-nums">
          <span className={won ? "text-[var(--accent)]" : "text-white"}>
            {value}
          </span>
          {lost && (
            <span className="ml-2 font-sans text-xs font-bold not-italic text-rose-400">
              −{round.damage} HP
            </span>
          )}
        </p>
      </div>
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Round result: ${round.attribute}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none overflow-hidden border-0 bg-[#0d0f13] p-0 text-white backdrop:bg-black/85"
    >
      {round.winnerVideoUrl && (
        <div
          className={`absolute left-1/2 z-10 -translate-x-1/2 overflow-hidden bg-black transition-all duration-700 ease-out motion-reduce:transition-none ${
            videoFull
              ? "bottom-0 h-full w-full"
              : "bottom-4 h-20 w-36 border border-white/15 sm:h-28 sm:w-52"
          }`}
        >
          <MediaPlayer
            url={round.winnerVideoUrl}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <button
        type="button"
        autoFocus
        onClick={onClose}
        className={`${PRIMARY} absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-30`}
      >
        <FastForward aria-hidden="true" className="h-4 w-4" />
        {round.winnerVideoUrl ? "Skip" : "Continue"}
      </button>

      <div
        aria-hidden={videoFull}
        className={`absolute inset-0 z-20 overflow-y-auto transition-opacity duration-700 motion-reduce:transition-none ${
          videoFull ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div
          className={`mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-6 px-4 pt-20 ${
            round.winnerVideoUrl ? "pb-28 sm:pb-36" : "pb-8"
          }`}
        >
          <div className="text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--accent)]">
              Round Clash · {round.attribute}
            </p>
            <h2 className="mt-1 font-display text-3xl font-black italic uppercase tracking-tight sm:text-4xl">
              {round.winner === "player"
                ? "Round Won"
                : round.winner === "ai"
                ? "Opponent Wins"
                : "Round Drawn"}
            </h2>
          </div>

          <div className="grid w-full grid-cols-2 items-center gap-4 sm:grid-cols-[1fr_auto_1fr] sm:gap-8">
            {renderSide("player")}
            <span className="hidden font-display text-2xl font-black italic text-[#6b7280] sm:block">
              VS
            </span>
            {renderSide("ai")}
          </div>

          {round.narrative && (
            <p className="max-w-xl text-center text-sm leading-relaxed text-zinc-300">
              {round.narrative}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}

/* ───────────── Main BattlePage ───────────── */

export const BattlePage: React.FC<BattlePageProps> = ({
  ownedCards,
  fullCatalog,
  bots,
  initialBotId,
  initialStoryId,
  initialSeasonId,
  initialSeasonEncounterId,
  onSeasonBattleStarted,
  onUserUpdated,
  onStoryCleared,
  onGoToShop,
}) => {
  const hasSeasonEncounterContext = Boolean(
    initialSeasonId && initialSeasonEncounterId
  );

  const availableBots = useMemo(() => {
    const requestedInitialBot = initialBotId
      ? bots.find((bot) => bot.id === initialBotId)
      : undefined;
    const canUseInitialBot = Boolean(
      requestedInitialBot &&
        (requestedInitialBot.kind !== "villain" || hasSeasonEncounterContext)
    );
    return canUseInitialBot && requestedInitialBot
      ? [requestedInitialBot]
      : bots.filter((bot) => bot.kind !== "villain");
  }, [bots, initialBotId, hasSeasonEncounterContext]);

  const [selectedBotId, setSelectedBotId] = useState(
    availableBots[0]?.id ?? ""
  );
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [practiceToggle, setPracticeToggle] = useState(false);
  const [setupMode, setSetupMode] = useState<ModeConfig | null>(null);
  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>([]);
  const [deckSearch, setDeckSearch] = useState("");
  const [battle, setBattle] = useState<BackendBattleState | null>(null);
  const [offlineMode, setOfflineMode] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [clashModal, setClashModal] = useState<RoundClashData | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showEndVideo, setShowEndVideo] = useState(false);
  const [showVersus, setShowVersus] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestInFlight = useRef(false);

  useEffect(() => {
    if (!availableBots.length) return;
    if (!availableBots.some((b) => b.id === selectedBotId)) {
      setSelectedBotId(availableBots[0].id);
    }
  }, [availableBots, selectedBotId]);

  const activeBotIndex = Math.max(
    0,
    availableBots.findIndex((bot) => bot.id === selectedBotId)
  );
  const activeBot = availableBots[activeBotIndex] ?? availableBots[0];
  const isVillainMatch = activeBot?.kind === "villain";
  const canPracticeOffline =
    !hasSeasonEncounterContext &&
    !isVillainMatch &&
    Boolean(ownedCards.length && fullCatalog.length && activeBot);
  const effectivePractice = canPracticeOffline && practiceToggle;

  useEffect(() => {
    if (!canPracticeOffline && practiceToggle) {
      setPracticeToggle(false);
    }
  }, [canPracticeOffline, practiceToggle]);

  const stepBot = (delta: -1 | 1) => {
    if (availableBots.length < 2) return;
    const nextIdx =
      (activeBotIndex + delta + availableBots.length) % availableBots.length;
    setSelectedBotId(availableBots[nextIdx].id);
  };

  const startOfflineBattle = (
    mode: BackendBattleMode,
    playerCardIds?: string[]
  ) => {
    const playerPool = mode === "draft" ? fullCatalog : ownedCards;
    if (!playerPool.length || !fullCatalog.length) {
      setError(
        "Offline battle needs cached cards. Reconnect once to download your collection and card catalog."
      );
      return;
    }
    const requested = playerCardIds?.length ? playerCardIds : [];
    const chosen = requested.length
      ? playerPool.filter((card) => requested.includes(card.id))
      : [...playerPool]
          .sort(() => Math.random() - 0.5)
          .slice(
            0,
            mode === "team"
              ? 3
              : mode === "best_of_five" || mode === "draft"
              ? 5
              : Math.min(5, playerPool.length)
          );
    const playerDeck = chosen.length ? chosen : playerPool.slice(0, 1);
    const aiDeck = [...fullCatalog]
      .sort(() => Math.random() - 0.5)
      .slice(0, Math.max(3, Math.min(5, playerDeck.length)));
    const playerCardHp = Object.fromEntries(
      playerDeck.map((card) => [card.id, 10])
    );
    const aiCardHp = Object.fromEntries(aiDeck.map((card) => [card.id, 10]));
    const maxRounds =
      mode === "survival" ? 15 : mode === "team" ? 10 : 12;
    const localBattle: BackendBattleState = {
      id: `offline-${Date.now()}`,
      mode,
      status: "active",
      currentRound: 1,
      maxRounds,
      playerScore: 0,
      aiScore: 0,
      playerDeck,
      aiDeck,
      playerCardHp,
      aiCardHp,
      playerCooldowns: {},
      usedAttributes: [],
      turnOwner: "player",
      usedPlayerCardIds: [],
      narrativeLog: [
        "Offline practice battle started. No rewards or account progress will be saved.",
      ],
      bot: activeBot,
      botDialogue: "Let's see what your deck can do.",
    };
    setOfflineMode(true);
    setBattle(localBattle);
    setShowLog(false);
    setClashModal(null);
    setSelectedCardId(null);
    setShowEndVideo(false);
    setShowVersus(true);
    setTimeLeft(60);
    setSetupMode(null);
    setError(null);
  };

  const startServerBattle = async (
    mode: BackendBattleMode,
    playerCardIds?: string[]
  ) => {
    if (requestInFlight.current) return;
    if (!activeBot) {
      setError("No AI opponents available.");
      return;
    }
    requestInFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await api.battles.start({
        mode,
        botId: activeBot.id,
        playerCardIds,
        storyId: initialStoryId ?? undefined,
        seasonId: initialSeasonId ?? undefined,
        seasonEncounterId: initialSeasonEncounterId ?? undefined,
      });
      setBattle(res.battle);
      setOfflineMode(false);
      setShowLog(false);
      if (initialSeasonId && initialSeasonEncounterId) {
        onSeasonBattleStarted?.();
      }
      setClashModal(null);
      setSelectedCardId(null);
      setShowEndVideo(false);
      setShowVersus(!res.battle.seasonVictoryScene);
      setTimeLeft(60);
      setSetupMode(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start battle."
      );
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  };

  const launchMode = (mode: ModeConfig) => {
    if (requestInFlight.current || !activeBot) return;
    setError(null);
    if (mode.deckSize === 0) {
      if (effectivePractice) {
        startOfflineBattle(mode.id);
      } else {
        void startServerBattle(mode.id);
      }
    } else {
      setSelectedDeckIds([]);
      setDeckSearch("");
      setSetupMode(mode);
    }
  };

  const toggleDeckCard = (id: string, maxSize: number) => {
    setSelectedDeckIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((item) => item !== id);
      }
      if (previous.length >= maxSize) return previous;
      return [...previous, id];
    });
  };

  const leaveBattle = () => {
    if (requestInFlight.current) return;
    setBattle(null);
    setOfflineMode(false);
    setShowLog(false);
    setSetupMode(null);
    setClashModal(null);
    setSelectedCardId(null);
    setShowEndVideo(false);
    setShowVersus(false);
    setError(null);
  };

  const handlePlayMove = useCallback(
    async (cardId: string, attribute: keyof PerformerAttributes) => {
      if (
        !battle ||
        battle.status !== "active" ||
        clashModal ||
        requestInFlight.current
      ) {
        return;
      }
      requestInFlight.current = true;
      setSelectedCardId(cardId);
      setError(null);
      setLoading(true);
      try {
        if (offlineMode) {
          const player = battle.playerDeck?.find((card) => card.id === cardId);
          const aliveAi = (battle.aiDeck ?? []).filter(
            (card) => (battle.aiCardHp[card.id] ?? 0) > 0
          );
          const aiPool = aliveAi.length ? aliveAi : battle.aiDeck ?? [];
          const rankedAi = [...aiPool].sort(
            (a, b) => b.attributes[attribute] - a.attributes[attribute]
          );
          const ai =
            battle.bot?.personality === "aggressive"
              ? rankedAi[0]
              : battle.bot?.personality === "tactical"
              ? (() => {
                  const winners = rankedAi.filter(
                    (card) =>
                      card.attributes[attribute] >
                      (player?.attributes[attribute] ?? 0)
                  );
                  return winners[winners.length - 1] ?? rankedAi[rankedAi.length - 1];
                })()
              : battle.bot?.difficulty === "rookie"
              ? rankedAi[Math.floor(Math.random() * rankedAi.length)]
              : rankedAi[Math.floor(rankedAi.length / 2)];
          if (!player || !ai)
            throw new Error("Offline battle data is incomplete.");
          const pValue = player.attributes[attribute];
          const aValue = ai.attributes[attribute];
          const winner =
            pValue > aValue ? "player" : aValue > pValue ? "ai" : "draw";
          const damage =
            winner === "draw"
              ? 0
              : Math.max(
                  1,
                  Math.min(4, Math.ceil(Math.abs(pValue - aValue) / 5))
                );
          const nextPlayerHp = { ...battle.playerCardHp };
          const nextAiHp = { ...battle.aiCardHp };
          if (winner === "player") {
            nextAiHp[ai.id] = Math.max(0, (nextAiHp[ai.id] ?? 10) - damage);
          }
          if (winner === "ai") {
            nextPlayerHp[player.id] = Math.max(
              0,
              (nextPlayerHp[player.id] ?? 10) - damage
            );
          }
          const round = battle.currentRound + 1;
          const playerRemaining = Object.values(nextPlayerHp).reduce(
            (a, b) => a + b,
            0
          );
          const aiRemaining = Object.values(nextAiHp).reduce(
            (a, b) => a + b,
            0
          );
          const completed =
            round > battle.maxRounds ||
            playerRemaining <= 0 ||
            aiRemaining <= 0;
          const finalWinner =
            playerRemaining === aiRemaining
              ? "draw"
              : playerRemaining > aiRemaining
              ? "player"
              : "ai";
          const localNext: BackendBattleState = {
            ...battle,
            currentRound: round,
            playerCardHp: nextPlayerHp,
            aiCardHp: nextAiHp,
            playerScore: battle.playerScore + (winner === "player" ? 1 : 0),
            aiScore: battle.aiScore + (winner === "ai" ? 1 : 0),
            status: completed ? "completed" : "active",
            winner: completed ? finalWinner : undefined,
            narrativeLog: [
              ...battle.narrativeLog,
              `Round ${battle.currentRound}: ${player.name} (${pValue}) vs ${ai.name} (${aValue}) — ${winner}.`,
            ],
            rewardCoins: 0,
            rewardExp: 0,
          };
          setBattle(localNext);
          setClashModal({
            roundNumber: battle.currentRound,
            attribute,
            playerValue: pValue,
            aiValue: aValue,
            damage,
            winner,
            narrative: `Offline practice: ${player.name} versus ${ai.name}.`,
            botDialogue:
              winner === "ai"
                ? "A good counter. Try another approach."
                : "Interesting move. Let's continue.",
            playerCard: player,
            aiCard: ai,
          });
          setTimeLeft(60);
          if (completed) setShowEndVideo(false);
        } else {
          const res = await api.battles.play(battle.id, {
            playerCardId: cardId,
            attribute,
          });
          setClashModal(
            res.battle.seasonVictoryScene ? null : res.roundResult ?? null
          );
          setTimeLeft(60);
          setBattle((previous) =>
            previous
              ? {
                  ...previous,
                  ...res.battle,
                  playerDeck: previous.playerDeck ?? res.battle.playerDeck,
                  aiDeck: previous.aiDeck ?? res.battle.aiDeck,
                  bot: previous.bot ?? res.battle.bot,
                }
              : res.battle
          );
          if (res.battle.status === "completed") {
            const won = res.battle.winner === "player";
            setShowEndVideo(Boolean(res.battle.endVideoUrl));
            onUserUpdated(
              res.user,
              `Battle ${won ? "Won" : "Finished"}: +${
                res.battle.rewardCoins ?? 0
              }G, +${res.battle.rewardExp ?? 0} EXP`
            );
            if (won && initialStoryId) onStoryCleared?.(initialStoryId);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to play round.");
      } finally {
        requestInFlight.current = false;
        setSelectedCardId(null);
        setLoading(false);
      }
    },
    [
      battle,
      clashModal,
      initialStoryId,
      offlineMode,
      onStoryCleared,
      onUserUpdated,
    ]
  );

  const timerRunning =
    battle?.status === "active" &&
    !clashModal &&
    !showVersus &&
    !battle.seasonVictoryScene &&
    !loading;

  useEffect(() => {
    if (!timerRunning) return;
    const timer = window.setInterval(() => {
      setTimeLeft((previous) => Math.max(0, previous - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning, battle?.id, battle?.currentRound]);

  useEffect(() => {
    if (!battle || !timerRunning || timeLeft !== 0) return;
    const alive = (battle.playerDeck ?? []).filter(
      (card) => (battle.playerCardHp[card.id] ?? card.hp ?? 6) > 0
    );
    const pick =
      alive.find(
        (card) =>
          (battle.playerCooldowns[card.id] ?? 0) < battle.currentRound
      ) ?? alive[0];
    const attribute =
      battle.turnOwner === "ai" && battle.pendingAiMove
        ? battle.pendingAiMove.attribute
        : AUTO_ATTRIBUTES.find(
            (key) => !battle.usedAttributes.includes(key)
          ) ?? "face";
    setTimeLeft(60);
    if (pick) {
      void handlePlayMove(pick.id, attribute);
    }
  }, [battle, timeLeft, timerRunning, handlePlayMove]);

  /* ══════════════════ VIEW 1: BROADCAST BATTLE TABLETOP ══════════════════ */
  if (battle) {
    const deck = battle.playerDeck ?? [];
    const aiDeck = battle.aiDeck ?? [];
    const config = MODES.find((mode) => mode.id === battle.mode);
    const alive = deck.filter(
      (card) => (battle.playerCardHp[card.id] ?? card.hp ?? 6) > 0
    );
    const anyReady = alive.some(
      (card) => (battle.playerCooldowns[card.id] ?? 0) < battle.currentRound
    );
    const pendingMove =
      battle.turnOwner === "ai" ? battle.pendingAiMove : null;
    const finished = battle.status === "completed";
    const latestLog =
      battle.narrativeLog[battle.narrativeLog.length - 1] ?? "";
    const timerPct = Math.max(0, Math.min(100, (timeLeft / 60) * 100));

    return (
      <main className={PAGE}>
        <div className={`${WRAP} flex flex-col gap-4`}>
          <header
            className={`anim-enter-top relative overflow-hidden border border-[#252830] bg-[#14161b] ${CUT_SM}`}
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 sm:px-5">
              {/* Player Score + Alive Pips */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="font-display text-3xl sm:text-4xl font-black italic tabular-nums leading-none text-[var(--accent)]">
                  {battle.playerScore}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-black italic uppercase tracking-tight text-white">
                    You
                  </div>
                  <div className="mt-1">
                    <AlivePips
                      deck={deck}
                      hpMap={battle.playerCardHp}
                      tone="player"
                    />
                  </div>
                </div>
              </div>

              {/* Center: Mode + Round + Timer */}
              <div className="flex flex-col items-center text-center px-2 sm:px-5 border-x border-[#252830]">
                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                  {config?.title ?? battle.mode}
                  {offlineMode ? " · Practice" : ""}
                </span>
                <div className="mt-0.5 flex items-center gap-2 font-display text-sm sm:text-base font-black italic uppercase tabular-nums">
                  <span>
                    RD {Math.min(battle.currentRound, battle.maxRounds)}/
                    {battle.maxRounds}
                  </span>
                  {!finished && (
                    <span
                      role="timer"
                      aria-label={`${timeLeft} seconds remaining`}
                      className={`inline-flex items-center gap-1 text-xs ${
                        timeLeft <= 15 ? "text-rose-400" : "text-zinc-300"
                      }`}
                    >
                      <Clock size={12} />
                      {timeLeft}s
                    </span>
                  )}
                </div>
              </div>

              {/* Opponent Portrait + Score + Controls */}
              <div className="flex items-center justify-end gap-3 min-w-0">
                <div className="min-w-0 text-right hidden sm:block">
                  <div className="font-display text-sm font-black italic uppercase tracking-tight text-white truncate">
                    {battle.bot?.name ?? "AI"}
                  </div>
                  <div className="mt-1 flex justify-end">
                    <AlivePips
                      deck={aiDeck}
                      hpMap={battle.aiCardHp}
                      tone="ai"
                    />
                  </div>
                </div>

                {battle.bot && (
                  <BotPortrait
                    bot={battle.bot}
                    className="h-10 w-9 shrink-0 border border-rose-500/35 bg-[#0e1014] object-cover object-top hidden sm:block"
                  />
                )}

                <div className="font-display text-3xl sm:text-4xl font-black italic tabular-nums leading-none text-rose-400">
                  {battle.aiScore}
                </div>

                <div className="flex items-center gap-1.5 pl-1">
                  <button
                    type="button"
                    onClick={() => setShowLog((v) => !v)}
                    aria-expanded={showLog}
                    title="Toggle battle log"
                    className={`h-9 px-2.5 border text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 transition cursor-pointer ${FOCUS} ${
                      showLog
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                        : "border-[#252830] bg-[#101216] text-zinc-400 hover:text-white"
                    }`}
                  >
                    <ScrollText size={13} />
                    <span className="hidden md:inline">Log</span>
                  </button>
                  <button
                    type="button"
                    onClick={leaveBattle}
                    disabled={loading}
                    className="h-9 px-2.5 border border-[#252830] bg-[#101216] hover:border-rose-500/50 text-[10px] font-black uppercase tracking-wider text-zinc-300 hover:text-white transition cursor-pointer disabled:opacity-40"
                  >
                    Exit
                  </button>
                </div>
              </div>
            </div>

            {!finished && (
              <div className="h-[2px] w-full bg-white/[0.06]">
                <div
                  className={`h-full transition-[width] duration-1000 linear ${
                    timeLeft <= 15 ? "bg-rose-500" : "bg-[var(--accent)]"
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            )}
          </header>

          {showLog && (
            <section className="border border-[#252830] bg-[#101216] px-4 py-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                  Match History ({battle.narrativeLog.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowLog(false)}
                  className="text-zinc-500 hover:text-white cursor-pointer"
                  aria-label="Close battle log"
                >
                  <X size={14} />
                </button>
              </div>
              <ol className="max-h-36 space-y-1 overflow-y-auto pr-1">
                {battle.narrativeLog.map((line, index) => (
                  <li
                    key={index}
                    className="text-xs leading-relaxed text-zinc-300"
                  >
                    {line}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <ErrorMessage message={error} />
          {error && !offlineMode && (
            <div>
              <button
                type="button"
                onClick={() =>
                  startOfflineBattle(
                    battle.mode,
                    battle.playerDeck?.map((card) => card.id)
                  )
                }
                className={SECONDARY}
              >
                Switch to offline practice · abandon match
              </button>
            </div>
          )}

          {finished && !clashModal ? (
            <section
              className={`anim-enter-bottom mx-auto flex w-full max-w-lg flex-col items-center gap-4 border border-[#252830] bg-[#14161b] p-6 sm:p-8 text-center ${CUT}`}
            >
              {showEndVideo && battle.endVideoUrl && (
                <div className="relative aspect-video w-full overflow-hidden border border-[#252830] bg-black">
                  <MediaPlayer
                    url={battle.endVideoUrl}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEndVideo(false)}
                    className={`${SECONDARY} absolute right-2 top-2 !h-8 !bg-black/80 !px-3`}
                  >
                    <FastForward aria-hidden="true" className="h-3.5 w-3.5" />
                    Skip
                  </button>
                </div>
              )}

              <Trophy
                aria-hidden="true"
                className={`h-9 w-9 ${
                  battle.winner === "player"
                    ? "text-[var(--accent)]"
                    : "text-zinc-500"
                }`}
              />

              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8e95a2] tabular-nums">
                  Final Score · {battle.playerScore} – {battle.aiScore}
                </p>
                <h2 className="mt-1 font-display text-4xl font-black italic uppercase tracking-tight">
                  {battle.winner === "player"
                    ? "Victory"
                    : battle.winner === "draw"
                    ? "Draw"
                    : "Defeat"}
                </h2>
              </div>

              {battle.endStoryDialogue && (
                <blockquote className="border-l-2 border-[var(--accent)] pl-3 text-left text-sm italic leading-relaxed text-zinc-300">
                  “{battle.endStoryDialogue}”
                </blockquote>
              )}

              {offlineMode ? (
                <p className="w-full border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-200">
                  Practice match · No gold, EXP, or stats awarded
                </p>
              ) : (
                <div className="flex items-center justify-center gap-6 border border-[#252830] bg-[#101216] px-5 py-3 text-sm font-black tabular-nums w-full">
                  <span className="inline-flex items-center gap-1.5 text-white">
                    <Coin />+{battle.rewardCoins ?? 0}
                  </span>
                  <span className="h-4 w-px bg-[#252830]" />
                  <span className="text-[var(--accent)]">
                    +{battle.rewardExp ?? 0} EXP
                  </span>
                </div>
              )}

              <div className="mt-1 grid w-full grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    offlineMode
                      ? startOfflineBattle(
                          battle.mode,
                          battle.playerDeck?.map((card) => card.id)
                        )
                      : void startServerBattle(
                          battle.mode,
                          config?.deckSize ? selectedDeckIds : undefined
                        )
                  }
                  className={PRIMARY}
                >
                  {loading ? "Starting…" : "Rematch"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={leaveBattle}
                  className={SECONDARY}
                >
                  Arena Lobby
                </button>
              </div>
            </section>
          ) : (
            <section className="flex flex-col gap-3.5">
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border px-4 py-3 ${
                  pendingMove
                    ? "border-rose-500/50 bg-rose-500/[0.08]"
                    : "border-[#252830] bg-[#14161b]/80"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        pendingMove ? "bg-rose-500" : "bg-[var(--accent)]"
                      }`}
                    />
                    <h2 className="font-display text-sm sm:text-base font-black italic uppercase tracking-tight">
                      {pendingMove
                        ? `${battle.bot?.name ?? "Opponent"} played ${pendingMove.attribute.toUpperCase()} (${pendingMove.aiValue}) — Pick Counter`
                        : "Your Turn — Tap a Stat on Any Ready Card"}
                    </h2>
                  </div>
                  {latestLog && (
                    <p className="mt-1 text-[11px] text-zinc-400 truncate">
                      {latestLog}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {ATTR_PILLS.map(({ key, label }) => {
                    const isForced = pendingMove?.attribute === key;
                    const isUsed =
                      !pendingMove && battle.usedAttributes.includes(key);
                    return (
                      <span
                        key={key}
                        className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.14em] border ${
                          isForced
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                            : isUsed
                            ? "border-white/[0.05] bg-transparent text-zinc-600 line-through"
                            : "border-[#252830] bg-[#101216] text-zinc-300"
                        }`}
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>
              </div>

              {!anyReady && alive.length > 0 && (
                <p className="border border-amber-400/35 bg-amber-400/10 px-3.5 py-2 text-xs font-semibold text-amber-200">
                  All surviving cards are on cooldown — you can play any
                  surviving card this round.
                </p>
              )}

              <div className={HAND_GRID}>
                {deck.map((card) => {
                  const hp = battle.playerCardHp[card.id] ?? card.hp ?? 6;
                  const until = battle.playerCooldowns[card.id] ?? 0;
                  const cooldownTurns =
                    anyReady && until >= battle.currentRound
                      ? until - battle.currentRound + 1
                      : 0;
                  return (
                    <GameCard
                      key={card.id}
                      card={card}
                      selected={selectedCardId === card.id}
                      hp={hp}
                      maxHp={card.hp ?? 6}
                      destroyed={hp <= 0}
                      cooldownTurns={cooldownTurns}
                      usedAttributes={
                        battle.turnOwner === "player"
                          ? battle.usedAttributes
                          : []
                      }
                      allowedAttribute={pendingMove?.attribute ?? null}
                      interactiveStats
                      disabled={loading || finished || Boolean(clashModal)}
                      onSelectStat={(attr) =>
                        void handlePlayMove(card.id, attr)
                      }
                      className={CARD_FIT}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {clashModal && (
            <ClashOverlay
              round={clashModal}
              battle={battle}
              onClose={() => setClashModal(null)}
            />
          )}

          {showVersus && activeBot && (
            <VersusSplash
              battle={battle}
              bot={activeBot}
              modeTitle={config?.title ?? battle.mode}
              story={initialStoryId}
              onClose={() => setShowVersus(false)}
            />
          )}

          {battle.seasonVictoryScene && (
            <SeasonVictorySceneModal
              scene={battle.seasonVictoryScene}
              onClose={() => {
                const isIntro =
                  battle.seasonVictoryScene?.event === "firstEncounter";
                setBattle((current) =>
                  current
                    ? { ...current, seasonVictoryScene: undefined }
                    : current
                );
                if (isIntro) setShowVersus(true);
              }}
            />
          )}
        </div>
      </main>
    );
  }

  /* ══════════════════ VIEW 2: SQUAD DECK BUILDER ══════════════════ */
  if (setupMode) {
    const rawPool = setupMode.id === "draft" ? fullCatalog : ownedCards;
    const q = deckSearch.trim().toLowerCase();
    const pool = q
      ? rawPool.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.rarity.toLowerCase().includes(q) ||
            c.series.toLowerCase().includes(q)
        )
      : rawPool;
    const full = selectedDeckIds.length === setupMode.deckSize;
    const pickedCards = selectedDeckIds
      .map((id) => rawPool.find((c) => c.id === id))
      .filter((c): c is Performer => Boolean(c));

    const autoFillDeck = () => {
      const top = [...rawPool]
        .sort((a, b) => b.overall - a.overall)
        .filter((c) => !selectedDeckIds.includes(c.id))
        .slice(0, Math.max(0, setupMode.deckSize - selectedDeckIds.length))
        .map((c) => c.id);
      setSelectedDeckIds((prev) =>
        [...prev, ...top].slice(0, setupMode.deckSize)
      );
    };

    return (
      <main className={PAGE}>
        <div className={`${WRAP} flex flex-col gap-4`}>
          <header className="sticky top-0 z-20 -mx-4 border-b border-[#252830] bg-[#13151a]/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-black italic uppercase tracking-tight truncate">
                  {setupMode.title}
                </h1>
                {effectivePractice && (
                  <span className="border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-amber-300">
                    Offline Practice
                  </span>
                )}
                {activeBot && (
                  <span className="text-xs font-semibold text-[#9ca3af] truncate">
                    vs <strong className="text-white">{activeBot.name}</strong>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!full && rawPool.length >= setupMode.deckSize && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={autoFillDeck}
                    className={SECONDARY}
                  >
                    <Sparkles size={13} className="text-[var(--accent)]" />
                    Auto-Pick
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setSetupMode(null);
                    setError(null);
                  }}
                  className={SECONDARY}
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!full || loading || !activeBot}
                  onClick={() =>
                    effectivePractice
                      ? startOfflineBattle(setupMode.id, selectedDeckIds)
                      : void startServerBattle(setupMode.id, selectedDeckIds)
                  }
                  className={PRIMARY}
                >
                  {loading
                    ? "Starting…"
                    : effectivePractice
                    ? "Start Practice"
                    : "Start Battle"}
                  <ChevronRight size={14} className="stroke-[3]" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {Array.from({ length: setupMode.deckSize }, (_, idx) => {
                  const card = pickedCards[idx];
                  if (!card) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="h-12 w-9 border border-dashed border-[#343946] bg-[#101216] grid place-items-center font-display text-[10px] font-black italic text-[#6b7280]"
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </div>
                    );
                  }
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() =>
                        toggleDeckCard(card.id, setupMode.deckSize)
                      }
                      title={`Remove ${card.name}`}
                      className="group relative h-12 w-9 overflow-hidden border border-[var(--accent)] bg-[#0e1014] cursor-pointer"
                    >
                      <img
                        src={card.portraitUrl}
                        alt={card.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                      <span className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 grid place-items-center transition-opacity">
                        <X size={13} className="text-white" />
                      </span>
                    </button>
                  );
                })}
                <span className="ml-1 text-[11px] font-bold tabular-nums text-[#8e95a2]">
                  {selectedDeckIds.length}/{setupMode.deckSize}
                </span>
              </div>

              {rawPool.length > 8 && (
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={deckSearch}
                    onChange={(e) => setDeckSearch(e.target.value)}
                    placeholder="Filter cards..."
                    className={`h-9 w-full border border-[#252830] bg-[#101216] pl-8 pr-7 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
                  />
                  {deckSearch && (
                    <button
                      type="button"
                      onClick={() => setDeckSearch("")}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </header>

          <ErrorMessage message={error} />

          {rawPool.length < setupMode.deckSize && (
            <div className="flex flex-wrap items-center gap-x-3 border border-[#252830] bg-[#15171c] px-4 py-3 text-xs text-zinc-300">
              <p>
                This mode needs {setupMode.deckSize} cards; {rawPool.length}{" "}
                available.
              </p>
              {setupMode.id !== "draft" && (
                <button
                  type="button"
                  onClick={onGoToShop}
                  className={`font-black uppercase tracking-wider text-[var(--accent)] hover:underline cursor-pointer ${FOCUS}`}
                >
                  Browse Market →
                </button>
              )}
            </div>
          )}

          <div className={HAND_GRID}>
            {pool.map((card) => {
              const picked = selectedDeckIds.includes(card.id);
              const unavailable = loading || (full && !picked);
              return (
                <GameCard
                  key={card.id}
                  card={card}
                  selected={picked}
                  disabled={unavailable}
                  onClick={
                    unavailable
                      ? undefined
                      : () => toggleDeckCard(card.id, setupMode.deckSize)
                  }
                  className={`${CARD_FIT} ${
                    full && !picked ? "opacity-45" : ""
                  }`}
                />
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  /* ══════════════════ VIEW 3: DIRECT-LAUNCH ARENA LOBBY ══════════════════ */
  const locked = loading || !activeBot;
  const canSwitchBots = availableBots.length > 1;

  return (
    <main className={PAGE}>
      <div className={`${WRAP} flex flex-col gap-4`}>
        <ErrorMessage message={error} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* ── LEFT (5 cols): OPPONENT STAGE + SCALABLE ROSTER SWITCHER ── */}
          <section
            className={`anim-enter-left lg:col-span-5 relative overflow-hidden border flex flex-col min-h-[460px] ${CUT} ${
              isVillainMatch
                ? "border-rose-500/35 bg-gradient-to-b from-[#251016] via-[#151014] to-[#0f1115]"
                : "border-[#252830] bg-gradient-to-b from-[#1b1f27] via-[#14161b] to-[#0f1115]"
            }`}
          >
            {activeBot ? (
              <>
                <div className="relative flex-1 min-h-[300px] overflow-hidden">
                  {/* Backdrop Watermark */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-12 px-4 text-center select-none overflow-hidden"
                  >
                    <div className="font-display text-6xl font-black italic uppercase tracking-tighter leading-none text-white/[0.04] truncate">
                      {activeBot.name}
                    </div>
                  </div>

                  {/* Top Control Strip: Tag + Quick Prev/Next + Roster Modal Button */}
                  <div className="relative z-20 p-3.5 flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-1 text-[9px] font-black uppercase tracking-[0.18em] ${
                        isVillainMatch
                          ? "bg-rose-500 text-white"
                          : "bg-black/75 border border-white/10 text-zinc-200"
                      }`}
                    >
                      {isVillainMatch ? "Season Villain" : "Opponent"} ·{" "}
                      {activeBot.difficulty}
                    </span>

                    {canSwitchBots && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => stepBot(-1)}
                          aria-label="Previous opponent"
                          className={`h-8 w-8 border border-white/15 bg-black/70 hover:border-[var(--accent)] text-zinc-200 hover:text-[var(--accent)] grid place-items-center transition cursor-pointer ${FOCUS}`}
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => stepBot(1)}
                          aria-label="Next opponent"
                          className={`h-8 w-8 border border-white/15 bg-black/70 hover:border-[var(--accent)] text-zinc-200 hover:text-[var(--accent)] grid place-items-center transition cursor-pointer ${FOCUS}`}
                        >
                          <ChevronRight size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => setShowRosterModal(true)}
                          className={`h-8 px-2.5 border border-white/15 bg-black/75 hover:border-[var(--accent)] text-[10px] font-black uppercase tracking-wider text-white hover:text-[var(--accent)] inline-flex items-center gap-1.5 transition cursor-pointer ${FOCUS}`}
                        >
                          <Users size={12} />
                          <span>All ({availableBots.length})</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Opponent Full Portrait */}
                  <BotPortrait
                    bot={activeBot}
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto h-[90%] w-full object-contain object-bottom px-4 pt-6 text-7xl drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)] select-none"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-36 bg-gradient-to-t from-[#0f1115] via-[#0f1115]/90 to-transparent"
                  />

                  {/* Name, AI Persona & Quote */}
                  <div className="absolute inset-x-0 bottom-0 z-30 px-4 pb-3.5">
                    <div className="flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-tight leading-none text-white truncate">
                          {activeBot.name}
                        </h2>
                        <p className="mt-1 text-xs font-semibold text-[#9ca3af] truncate">
                          {activeBot.title} · {activeBot.personality} AI
                        </p>
                      </div>
                      <span className="shrink-0 border border-white/10 bg-black/70 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-zinc-300">
                        Fav: {activeBot.preferredAttribute}
                      </span>
                    </div>

                    {activeBot.dialogue?.intro && (
                      <p className="mt-2 text-xs italic text-zinc-300/90 line-clamp-2">
                        “{activeBot.dialogue.intro}”
                      </p>
                    )}
                  </div>
                </div>

                {/* Bottom Bounty Bar + Full Roster CTA */}
                <div className="relative z-30 shrink-0 border-t border-[#252830] bg-[#101216] px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                      {effectivePractice ? "Practice Mode" : "Victory Bounty"}
                    </div>
                    <div className="mt-0.5 flex items-center gap-3 text-xs font-black tabular-nums">
                      {effectivePractice ? (
                        <span className="text-amber-300">
                          No rewards · Local AI
                        </span>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 text-white">
                            <Coin />+{activeBot.rewardCoins}
                          </span>
                          <span className="text-[var(--accent)]">
                            +{activeBot.rewardExp} EXP
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {canSwitchBots && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setShowRosterModal(true)}
                      className={`h-9 px-3 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[10px] font-black uppercase tracking-wider text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition cursor-pointer ${FOCUS}`}
                    >
                      Change Opponent
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 grid place-items-center p-8 text-center text-xs text-[#8e95a2]">
                No AI opponents available.
              </div>
            )}
          </section>

          {/* ── RIGHT (7 cols): DIRECT 1-CLICK BATTLE MODES ── */}
          <section
            style={{ animationDelay: "50ms" }}
            className="anim-enter-right lg:col-span-7 flex flex-col gap-3.5 min-w-0"
          >
            {/* Arena Header + Ranked / Practice Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252830] pb-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="font-display text-2xl font-black italic uppercase tracking-tight">
                    Battle Arena
                  </h1>
                  {hasSeasonEncounterContext && (
                    <span className="bg-rose-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-white">
                      Season Encounter
                    </span>
                  )}
                  {initialStoryId && !hasSeasonEncounterContext && (
                    <span className="bg-[var(--accent)] px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-[var(--accent-fg)]">
                      Story Battle
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#8e95a2]">
                  Click any format below to jump straight into battle
                  {activeBot ? (
                    <>
                      {" "}
                      against{" "}
                      <strong className="text-zinc-200">
                        {activeBot.name}
                      </strong>
                    </>
                  ) : null}
                  .
                </p>
              </div>

              {canPracticeOffline && (
                <div
                  role="group"
                  aria-label="Match type"
                  className="inline-flex border border-[#252830] bg-[#101216] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setPracticeToggle(false)}
                    className={`h-8 px-3 text-[10px] font-black uppercase tracking-[0.16em] transition cursor-pointer ${FOCUS} ${
                      !effectivePractice
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "text-[#8e95a2] hover:text-white"
                    }`}
                  >
                    Ranked
                  </button>
                  <button
                    type="button"
                    onClick={() => setPracticeToggle(true)}
                    className={`h-8 px-3 text-[10px] font-black uppercase tracking-[0.16em] transition cursor-pointer ${FOCUS} ${
                      effectivePractice
                        ? "bg-amber-400 text-black"
                        : "text-[#8e95a2] hover:text-white"
                    }`}
                  >
                    Practice
                  </button>
                </div>
              )}
            </div>

            {ownedCards.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-[#252830] bg-[#14161b] px-4 py-2.5 text-xs">
                <span className="text-zinc-300">
                  Your collection is empty — Draft Battle is still playable, or
                  pick up starter cards in the Market.
                </span>
                <button
                  type="button"
                  onClick={onGoToShop}
                  className={`font-black uppercase tracking-wider text-[var(--accent)] hover:underline cursor-pointer ${FOCUS}`}
                >
                  Market →
                </button>
              </div>
            )}

            {/* 1) Featured 1-Click Mode: Quick Duel */}
            <button
              type="button"
              disabled={locked}
              onClick={() => launchMode(QUICK_DUEL)}
              className={`group relative overflow-hidden border border-[#252830] bg-gradient-to-r from-[#16201c] via-[#14171c] to-[#13151a] hover:border-[var(--accent)] p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${CUT_SM} ${FOCUS}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em]">
                  <span className="text-[var(--accent)]">Instant Match</span>
                  <span className="text-zinc-600">·</span>
                  <span className="text-[#8e95a2]">
                    {QUICK_DUEL.deckLabel} · {QUICK_DUEL.roundsLabel}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-black italic uppercase tracking-tight leading-none text-white">
                  {QUICK_DUEL.title}
                </h2>
                <p className="mt-1.5 text-xs text-zinc-300 max-w-md">
                  {QUICK_DUEL.shortDesc}
                </p>
              </div>

              <span
                className={`shrink-0 inline-flex h-11 items-center justify-center gap-2 bg-[var(--accent)] px-5 text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] transition group-hover:brightness-110 ${CTA_CUT}`}
              >
                <Swords size={14} />
                {loading
                  ? "Starting…"
                  : effectivePractice
                  ? "Practice Duel"
                  : "Play Duel"}
                <ChevronRight size={14} className="stroke-[3]" />
              </span>
            </button>

            {/* 2) 2x2 Grid of Other Formats — Every Card Launches Directly */}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {OTHER_MODES.map((mode) => {
                const needsCards =
                  mode.deckSize > 0 &&
                  mode.id !== "draft" &&
                  ownedCards.length < mode.deckSize;

                return (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={locked && !needsCards}
                    onClick={() =>
                      needsCards ? onGoToShop() : launchMode(mode)
                    }
                    className={`group border bg-[#14161b] p-4 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${CUT_SM} ${FOCUS} ${
                      needsCards
                        ? "border-[#252830]/80 hover:border-amber-400/50"
                        : "border-[#252830] hover:border-[var(--accent)]/80"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[9px] font-black uppercase tracking-[0.16em] text-[#8e95a2]">
                        <span>{mode.deckLabel}</span>
                        <span>{mode.roundsLabel}</span>
                      </div>

                      <h3 className="mt-2 font-display text-xl font-black italic uppercase tracking-tight leading-none text-white group-hover:text-[var(--accent)] transition-colors">
                        {mode.title}
                      </h3>

                      <p className="mt-1.5 text-xs leading-relaxed text-[#9ca3af]">
                        {mode.shortDesc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#252830] pt-3">
                      {needsCards ? (
                        <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                          Need {mode.deckSize} cards ({ownedCards.length}/
                          {mode.deckSize})
                        </span>
                      ) : (
                        <span className="text-[11px] font-black italic uppercase tracking-wider text-white group-hover:text-[var(--accent)] transition-colors">
                          {mode.deckSize > 0
                            ? `Pick ${mode.deckSize} Cards`
                            : effectivePractice
                            ? `Practice ${mode.title}`
                            : `Play ${mode.title}`}
                        </span>
                      )}

                      <span
                        className={`h-7 w-7 grid place-items-center border transition-colors ${
                          needsCards
                            ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                            : "border-[#252830] bg-[#101216] text-zinc-300 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)]"
                        }`}
                      >
                        <ChevronRight size={14} className="stroke-[2.5]" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Scalable Searchable Opponent Roster Modal */}
      {showRosterModal && canSwitchBots && activeBot && (
        <OpponentRosterModal
          bots={availableBots}
          selectedBotId={activeBot.id}
          onSelect={setSelectedBotId}
          onClose={() => setShowRosterModal(false)}
        />
      )}
    </main>
  );
};
  