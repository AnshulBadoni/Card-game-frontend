import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckSquare,
  ChevronRight,
  Layers,
  Play,
  Shirt,
  ShoppingBag,
  Target,
  X,
} from "lucide-react";
import type {
  ActiveScreen,
  ClubEvent,
  DailyReward,
  LeaderboardEntry,
  Performer,
  UserProfile,
} from "../types/game";
import { DailyContractsPanel } from "./DailyContractsPanel";

interface DashboardScreenProps {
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
  onEnergyClick?: () => void;
  lobbyAvatarUrl?: string;
  seasonVillainUrl?: string;
  seasonVillainName?: string;
  onClaimReward: (day: number) => void;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onNavigate: (screen: ActiveScreen) => void;
}

const MODE_SCREENS: ActiveScreen[] = [
  "gang",
  "battle",
  "stories",
];

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c5bbb]";

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow:wght@500;600;700&family=Barlow+Condensed:ital,wght@0,500;0,600;0,700;1,500;1,600;1,700&display=swap');

.fx-root {
  --fx-slant: 7deg;
  --fx-panel-width: 500px;
  --fx-overhang: calc(13vh + 64px);
}

.fx-font {
  font-family: 'Barlow', system-ui, sans-serif;
}

.fx-display {
  font-family: 'Barlow Condensed', 'Barlow', system-ui, sans-serif;
}

.fx-tile {
  clip-path: polygon(
    0 0,
    100% 0,
    100% calc(100% - 16px),
    calc(100% - 16px) 100%,
    0 100%
  );
}

.fx-tile-sm {
  clip-path: polygon(
    0 0,
    100% 0,
    100% calc(100% - 10px),
    calc(100% - 10px) 100%,
    0 100%
  );
}

.fx-skew {
  clip-path: polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%);
}

.fx-skew-xs {
  clip-path: polygon(3px 0, 100% 0, calc(100% - 3px) 100%, 0 100%);
}

.fx-stage-bg {
  background:
    radial-gradient(
      ellipse at 47% 30%,
      rgba(255, 255, 255, 0.95),
      transparent 48%
    ),
    linear-gradient(125deg, #f3f7fc 0%, #dce8f5 62%, #c7d8ec 100%);
}

.fx-mode-fade {
  background: linear-gradient(
    90deg,
    #ffffff 0%,
    rgba(255, 255, 255, 0.97) 38%,
    rgba(255, 255, 255, 0.78) 66%,
    rgba(255, 255, 255, 0.12) 100%
  );
}

html:not(.light-mode) .fx-root {
  background-color: #000000;
  color: #f4f4f5;
}

html:not(.light-mode) .fx-topbar {
  background-color: #000000;
  border-color: #1f222a;
}

html:not(.light-mode) .fx-stage-bg {
  background:
    radial-gradient(
      ellipse at 47% 30%,
      rgba(255, 255, 255, 0.04),
      transparent 55%
    ),
    linear-gradient(125deg, #000000 0%, #09090b 62%, #000000 100%);
}

html:not(.light-mode) .fx-stage-fade {
  background: linear-gradient(to top, #000000 0%, rgba(0, 0, 0, 0.78) 55%, transparent 100%);
}

html:not(.light-mode) .fx-mode-fade {
  background: linear-gradient(
    90deg,
    #0b0c0e 0%,
    rgba(11, 12, 14, 0.96) 40%,
    rgba(11, 12, 14, 0.75) 68%,
    rgba(11, 12, 14, 0.15) 100%
  );
}

html:not(.light-mode) .fx-card-surface {
  background-color: #0b0c0e;
  color: #f4f4f5;
}

html:not(.light-mode) .fx-card-surface:hover {
  background-color: #14161a;
}

html:not(.light-mode) .fx-root h1,
html:not(.light-mode) .fx-root .text-\[\#112b4c\],
html:not(.light-mode) .fx-root .text-\[\#233e61\],
html:not(.light-mode) .fx-root .text-\[\#1a3455\],
html:not(.light-mode) .fx-root .text-\[\#152b49\],
html:not(.light-mode) .fx-root .text-\[\#122b4d\],
html:not(.light-mode) .fx-hero-name {
  color: #ffffff !important;
}

html:not(.light-mode) .fx-root .text-\[\#415b79\],
html:not(.light-mode) .fx-root .text-\[\#506882\],
html:not(.light-mode) .fx-root .text-\[\#526a88\],
html:not(.light-mode) .fx-root .text-\[\#536b87\],
html:not(.light-mode) .fx-root .text-\[\#607792\],
html:not(.light-mode) .fx-root .text-\[\#49627f\] {
  color: #94a3b8 !important;
}

html:not(.light-mode) .fx-footer {
  background-color: #000000;
  border-color: #1f222a;
  color: #9ca3af;
}

/* Clipped tiles need an inset focus indicator. */
.fx-tile:focus-visible,
.fx-tile-sm:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 3px #1c5bbb;
}

.fx-slab {
  display: none;
}

.fx-menu-pane {
  padding: 20px 16px 112px;
}

@media (min-width: 640px) {
  .fx-menu-pane {
    padding-left: 24px;
    padding-right: 24px;
  }
}

@media (min-width: 1024px) {
  .fx-slab {
    display: block;
    position: absolute;
    z-index: 1;
    top: 0;
    bottom: 0;
    left: calc(100% - var(--fx-panel-width));
    width: calc(var(--fx-panel-width) + var(--fx-overhang));
    border-left: 4px solid #2865c5;
    background: linear-gradient(180deg, #e6eef8, #d5e1f0);
    transform: skewX(calc(0deg - var(--fx-slant)));
    transform-origin: top left;
    pointer-events: none;
  }

  html:not(.light-mode) .fx-slab {
    background: linear-gradient(180deg, #050507, #000000);
  }

  .fx-menu-pane {
    display: flex;
    min-height: 0;
    flex-direction: column;
    overflow-x: hidden;
    overflow-y: auto;
    margin-left: calc(0px - var(--fx-overhang));
    padding: 20px 24px 16px calc(var(--fx-overhang) + 34px);
    scrollbar-width: thin;
    scrollbar-color: #a6b8cd transparent;
  }

  .fx-lean {
    transform: skewX(calc(0deg - var(--fx-slant)));
    transform-origin: top left;
  }

  .fx-straight {
    transform: skewX(var(--fx-slant));
  }
}

@media (prefers-reduced-motion: reduce) {
  .fx-mode {
    transition: none !important;
  }
}
`;

const NewTag = () => (
  <span className="fx-skew-xs fx-display bg-[#dce9f9] px-2 py-px text-[11px] font-bold uppercase text-[#184b91]">
    New
  </span>
);

const Key: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="mr-1.5 inline-grid h-5 min-w-[20px] place-items-center border border-[#bdcbda] bg-white px-1 text-[10px] font-bold text-[#1a3558]">
    {children}
  </kbd>
);

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  cards,
  ownedIds,
  events,
  isAdmin = false,
  playerName = "PLAYER",
  level = 1,
  userCoins = 0,
  userXpPct = 0,
  userShards = 0,
  packPityCounter = 0,
  userEnergy = 100,
  userMaxEnergy = 100,
  onEnergyClick,
  lobbyAvatarUrl,
  seasonVillainUrl,
  seasonVillainName = "SEASON VILLAIN",
  onUserUpdated,
  onNavigate,
}) => {
  const [eventIdx, setEventIdx] = useState(0);
  const [showContracts, setShowContracts] = useState(false);
  const [focusIdx, setFocusIdx] = useState(0);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [villainFailed, setVillainFailed] = useState(false);

  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeDialogRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [lobbyAvatarUrl]);

  useEffect(() => {
    setVillainFailed(false);
  }, [seasonVillainUrl]);

  useEffect(() => {
    if (!showContracts) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    closeDialogRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        setShowContracts(false);
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const dialog = dialogRef.current;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);

      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;

      if (event.shiftKey && (current === first || !dialog.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, [showContracts]);

  // Number keys launch a mode, except while typing or using the dialog.
  useEffect(() => {
    if (showContracts) return;

    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest(
            'input, textarea, select, [contenteditable="true"], [role="dialog"]'
          ))
      ) {
        return;
      }

      if (!/^[1-3]$/.test(event.key)) return;

      const screen = MODE_SCREENS[Number(event.key) - 1];
      if (!screen) return;

      event.preventDefault();
      onNavigate(screen);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showContracts, onNavigate]);

  const sortedByOvr = useMemo(
    () => [...cards].sort((a, b) => b.overall - a.overall),
    [cards]
  );

  const owned = useMemo(() => {
    const ownedSet = new Set(ownedIds);
    return cards.filter((card) => ownedSet.has(card.id));
  }, [cards, ownedIds]);

  const topOwned = useMemo(
    () => [...owned].sort((a, b) => b.overall - a.overall).slice(0, 3),
    [owned]
  );

  const averageOvr = owned.length
    ? Math.round(owned.reduce((sum, card) => sum + card.overall, 0) / owned.length)
    : 0;

  const safeIdx = events.length ? eventIdx % events.length : 0;
  const activeEvent = events[safeIdx] ?? null;

  const timeLeft =
    activeEvent &&
    "timeLeft" in activeEvent &&
    typeof activeEvent.timeLeft === "string"
      ? activeEvent.timeLeft
      : "";

  const eventTag =
    activeEvent &&
    "tag" in activeEvent &&
    typeof activeEvent.tag === "string"
      ? activeEvent.tag
      : "";

  const displayName = playerName.trim() || "PLAYER";
  const avatarInitial = displayName[0].toUpperCase();
  const hasAvatar = Boolean(lobbyAvatarUrl) && !avatarFailed;
  const hasVillain = Boolean(seasonVillainUrl) && !villainFailed;

  const xp = Number.isFinite(userXpPct)
    ? Math.min(100, Math.max(0, Math.round(userXpPct)))
    : 0;

  const packsToEpic = 7 - (Math.max(0, Math.trunc(packPityCounter)) % 7);
  const canBuyPack = userCoins >= 100;
  const canUpgrade = userShards >= 15;

  const nextGoal =
    userCoins >= 100
      ? {
          label: `Open a card pack (${userCoins.toLocaleString()}G)`,
          pct: 100,
          cta: "Open pack",
          target: "shop" as ActiveScreen,
        }
      : userShards >= 15
        ? {
            label: `Upgrade a card (${userShards} shards)`,
            pct: 100,
            cta: "Upgrade",
            target: "collection" as ActiveScreen,
          }
        : xp >= 50
          ? {
              label: `${100 - xp}% to level ${level + 1}`,
              pct: xp,
              cta: "Battle",
              target: "battle" as ActiveScreen,
            }
          : {
              label: `${Math.max(0, 100 - userCoins)}G to your next card pack`,
              pct: Math.max(0, Math.min(100, Math.round((userCoins / 100) * 100))),
              cta: "Play",
              target: "battle" as ActiveScreen,
            };

  const navTabs: { label: string; screen: ActiveScreen; active?: boolean }[] = [];
  void navTabs;
  void isAdmin;
  void userEnergy;
  void userMaxEnergy;
  void onEnergyClick;

  const modes: {
    screen: ActiveScreen;
    title: string;
    detail: string;
    blurb: string;
    art?: string;
    isNew?: boolean;
  }[] = [
    {
      screen: "gang",
      title: "Gang Mode",
      detail: "PvE · 5×9 lane defense",
      blurb: "Deploy your crew across five lanes and hold the street.",
      art: "/streets/place_1.png",
      isNew: true,
    },
    {
      screen: "battle",
      title: "Battle",
      detail:
        activeEvent && timeLeft
          ? `${activeEvent.title} · ${timeLeft}`
          : "5 AI modes · Gold & EXP",
      blurb: "Take on AI squads and earn Gold and EXP.",
      // art: sortedByOvr[0]?.portraitUrl,
      art: "public/assets/battle.png",
    },
    {
      screen: "stories",
      title: "Stories",
      detail: "Chapters & boss duels",
      blurb: "Play through chapters and face powerful bosses.",
      art: sortedByOvr[2]?.portraitUrl,
    },
    {
      screen: "season",
      title: "Season",
      detail: "Ranked Match and season bosses",
      blurb: "Play Current season and face powerful bosses.",
      art: sortedByOvr[2]?.portraitUrl,
    },
  ];

  const handleModeKey = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let next: number | null = null;

    if (event.key === "ArrowDown") {
      next = (index + 1) % modes.length;
    } else if (event.key === "ArrowUp") {
      next = (index - 1 + modes.length) % modes.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = modes.length - 1;
    }

    if (next === null) return;

    event.preventDefault();
    setFocusIdx(next);
    rowRefs.current[next]?.focus();
  };

  const cycleEvent = () => {
    if (events.length > 1) {
      setEventIdx((index) => (index + 1) % events.length);
    }
  };

  return (
    <main className="fx-root fx-font relative h-full min-h-0 flex-1 overflow-y-auto bg-[#e7eef7] text-[#152b49] lg:overflow-hidden">
      <style>{CSS}</style>

      <div className="relative flex min-h-full flex-col lg:h-full">
        {/* Main stage and diagonal menu */}
        <div className="relative grid flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_500px] lg:overflow-hidden">
          <section className="relative z-0 flex min-h-[340px] min-w-0 flex-col justify-between overflow-hidden sm:min-h-[440px] lg:min-h-0">
            <div
              aria-hidden="true"
              className="fx-stage-bg pointer-events-none absolute inset-0"
            />

            {/* Subtle stadium geometry */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="absolute -right-16 -top-16 h-[130%] w-[42%] -skew-x-[18deg] bg-white/20" />

              <div className="absolute bottom-7 left-1/2 h-24 w-[min(80%,560px)] -translate-x-1/2 rounded-[50%] border border-[#91abc9]/40" />
              <div className="absolute bottom-12 left-1/2 h-12 w-[min(42%,290px)] -translate-x-1/2 rounded-[50%] border border-[#91abc9]/30" />
              <div className="absolute bottom-[72px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 bg-[#6790c5]/60" />
            </div>

            {/* Two-character season lobby: player's avatar on the left, season villain on the right. */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 top-[70px] z-10">
              <div className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                {hasAvatar ? (
                  <img
                    src={lobbyAvatarUrl}
                    alt={`${displayName} avatar`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-contain object-bottom drop-shadow-[0_12px_18px_rgba(31,58,91,0.22)]"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center">
                    <span className="fx-display text-[120px] font-bold italic text-[#5276a2]/25 sm:text-[140px]">
                      {avatarInitial}
                    </span>
                  </div>
                )}
              </div>

              {hasVillain && (
                <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden">
                  <img
                    src={seasonVillainUrl}
                    alt={`${seasonVillainName} season villain`}
                    referrerPolicy="no-referrer"
                    onError={() => setVillainFailed(true)}
                    className="h-full w-full object-contain object-bottom drop-shadow-[0_12px_18px_rgba(31,58,91,0.24)]"
                  />
                </div>
              )}

              {/* A restrained centre divider keeps the two characters visually distinct. */}
              {hasVillain && (
                <div className="absolute bottom-8 left-1/2 top-8 w-px -translate-x-1/2 bg-[#7894b5]/25" />
              )}
            </div>

            {/* Gradient protects both character labels from busy artwork. */}
            <div className="fx-stage-fade pointer-events-none absolute inset-x-0 bottom-0 z-10 h-36 bg-gradient-to-t from-[#edf3fa] via-[#edf3fa]/75 to-transparent" />

            {/* Event and collection rating */}
            <div className="relative z-20 flex items-start justify-between gap-4 px-5 pt-5 sm:px-7">
              <button
                type="button"
                onClick={cycleEvent}
                disabled={events.length < 2}
                title={events.length > 1 ? "Show next event" : undefined}
                className={`min-w-0 text-left disabled:cursor-default ${focus}`}
              >
                <span className="flex items-center gap-2">
                  {eventTag && (
                    <span className="fx-skew-xs fx-display bg-[#dce9f9] px-2 py-px text-[11px] font-bold uppercase text-[#184b91]">
                      {eventTag}
                    </span>
                  )}
                  <span className="text-[12px] font-semibold text-[#506882]">
                    {timeLeft
                      ? `Ends in ${timeLeft}`
                      : activeEvent
                        ? "Event"
                        : "Your club"}
                  </span>
                </span>

                <span className="fx-display fx-hero-name mt-1 block pr-2 text-[26px] sm:text-[32px] font-semibold uppercase italic leading-tight break-words">
                  {activeEvent?.title ?? "Club overview"}
                </span>

                {events.length > 1 && (
                  <span className="mt-2 flex gap-1">
                    {events.map((event, index) => (
                      <span
                        key={event.id}
                        className={`h-[3px] transition-all ${
                          index === safeIdx
                            ? "w-6 bg-[#2463c5]"
                            : "w-3 bg-[#a5b8ce]"
                        }`}
                      />
                    ))}
                  </span>
                )}
              </button>

              <div
                className="fx-tile-sm fx-card-surface shrink-0 border border-white/80 bg-white/80 px-4 pb-2 pt-1 text-[#152b49]"
                title="Average overall rating of your collected cards"
              >
                <p className="fx-display text-[50px] font-bold leading-none tabular-nums">
                  {owned.length ? averageOvr : "—"}
                </p>
                <p className="fx-display text-[12px] font-bold uppercase tracking-wide text-[#526a88]">
                  Collection avg
                </p>
              </div>
            </div>

            {/* Player details and season villain identity */}
            <div className="relative z-20 flex items-end justify-between gap-3 px-5 pb-5 sm:px-7">
              <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <span className="fx-skew-xs fx-display bg-[#205fc1] px-2 py-px text-[13px] font-bold text-white">
                  LV {level}
                </span>

                <span className="block h-[3px] w-28 bg-[#bdcde0]">
                  <span
                    className="block h-full bg-[#205fc1]"
                    style={{ width: `${xp}%` }}
                  />
                </span>

                <span className="text-xs font-semibold tabular-nums text-[#526a88]">
                  {xp}%
                </span>
              </div>

              <h1 className="fx-display fx-hero-name mt-2 pr-2 text-5xl font-semibold uppercase italic leading-[1.05] text-[#122b4d] sm:text-7xl break-words">
                {displayName}
              </h1>

              <button
                type="button"
                onClick={() => onNavigate("collection")}
                className={`mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#49627f] transition-colors hover:text-[#164d9d] cursor-pointer ${focus}`}
              >
                <Shirt className="h-3.5 w-3.5" />
                Change avatar
              </button>
              </div>

              {hasVillain && (
                <div className="mb-1 max-w-[46%] min-w-0 text-right">
                  <span className="fx-display block text-[10px] font-bold uppercase tracking-[0.18em] text-[#607792]">
                    Season antagonist
                  </span>
                  <span className="fx-display fx-hero-name mt-1 block pr-1.5 text-xl font-semibold uppercase italic leading-tight text-[#122b4d] sm:text-3xl break-words">
                    {seasonVillainName}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Desktop divider: same angle as the menu */}
          <div className="fx-slab" aria-hidden="true" />

          <aside className="fx-menu-pane relative z-10">
            <div className="fx-lean flex flex-col gap-2 lg:flex-1">
              {/* Mode selection */}
              <div className="flex flex-col gap-2">
                {modes.map((mode, index) => {
                  const active = index === focusIdx;

                  return (
                    <button
                      key={mode.screen}
                      ref={(element) => {
                        rowRefs.current[index] = element;
                      }}
                      type="button"
                      onClick={() => onNavigate(mode.screen)}
                      onMouseEnter={() => setFocusIdx(index)}
                      onFocus={() => setFocusIdx(index)}
                      onKeyDown={(event) => handleModeKey(event, index)}
                      aria-label={`Open ${mode.title}. ${mode.detail}`}
                      className={`fx-mode fx-tile fx-card-surface group relative block w-full overflow-hidden text-left transition-[height,background-color] duration-200 focus-visible:outline-none motion-reduce:transition-none cursor-pointer ${
                        active
                          ? "h-[184px] bg-white"
                          : "h-[58px] bg-[#f5f8fc] hover:bg-white"
                      }`}
                    >
                      {mode.art && (
                        <span
                          aria-hidden="true"
                          className={`fx-straight pointer-events-none absolute -inset-x-10 inset-y-0 transition-opacity duration-200 ${
                            active ? "opacity-100" : "opacity-0"
                          }`}
                        >
                          <img
                            key={mode.art}
                            src={mode.art}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(event) => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                            className="h-full w-full object-cover object-[70%_20%]"
                          />
                        </span>
                      )}

                      {active && (
                        <span
                          aria-hidden="true"
                          className="fx-mode-fade absolute inset-0"
                        />
                      )}

                      <span
                        aria-hidden="true"
                        className={`absolute inset-y-0 left-0 w-1 ${
                          active
                            ? "bg-[#2463c5]"
                            : "bg-[#c7d6e7] group-hover:bg-[#7e9fc8]"
                        }`}
                      />

                      <span className="fx-straight relative block h-full">
                        {active ? (
                          <span className="flex h-full flex-col justify-between py-3.5 pl-7 pr-5">
                            <span className="flex items-center gap-2">
                              <span className="fx-display text-[15px] font-semibold tabular-nums text-[#205dbb]">
                                0{index + 1}
                              </span>
                              {mode.isNew && <NewTag />}
                            </span>

                            <span>
                              <span className="fx-display block text-[42px] font-semibold uppercase italic leading-[0.9] text-[#112b4c]">
                                {mode.title}
                              </span>
                              <span className="mt-1.5 block max-w-[290px] text-[13px] leading-snug text-[#415b79]">
                                {mode.blurb}
                              </span>
                              <span className="mt-3 flex items-center gap-3">
                                <span className="fx-skew fx-display inline-flex h-8 items-center gap-1.5 bg-[#205fc1] px-5 text-[15px] font-bold uppercase italic tracking-wide text-white">
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                  Play
                                </span>
                                <span className="truncate text-xs font-semibold text-[#506882]">
                                  {mode.detail}
                                </span>
                              </span>
                            </span>
                          </span>
                        ) : (
                          <span className="flex h-full items-center gap-3 pl-7 pr-5">
                            <span className="fx-display w-6 text-[15px] font-semibold tabular-nums text-[#7186a0]">
                              0{index + 1}
                            </span>
                            <span className="fx-display text-[24px] font-semibold uppercase italic leading-none text-[#233e61]">
                              {mode.title}
                            </span>
                            {mode.isNew && <NewTag />}
                            <ChevronRight className="ml-auto h-4 w-4 text-[#7389a3]" />
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Club shortcuts */}
              <div className="mt-2 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate("collection")}
                  className="fx-tile-sm fx-card-surface group flex min-h-[100px] min-w-0 bg-[#f5f8fc] text-left transition-colors hover:bg-white focus-visible:bg-white cursor-pointer"
                >
                  <span className="fx-straight relative flex min-w-0 flex-1 flex-col justify-between p-3">
                    {canUpgrade && (
                      <span
                        aria-hidden="true"
                        className="absolute right-2.5 top-2.5 h-2 w-2 rotate-45 bg-[#2463c5]"
                      />
                    )}

                    {topOwned.length > 0 ? (
                      <span className="flex -space-x-2">
                        {topOwned.map((card) => (
                          <span
                            key={card.id}
                            className="relative h-9 w-7 overflow-hidden border border-white bg-[#dce7f5]"
                          >
                            <img
                              src={card.portraitUrl}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover object-top"
                            />
                          </span>
                        ))}
                      </span>
                    ) : (
                      <Layers className="h-5 w-5 text-[#7188a4] transition-colors group-hover:text-[#205fc1]" />
                    )}

                    <span>
                      <span className="fx-display block text-[24px] font-semibold leading-none tabular-nums">
                        {owned.length}
                        <span className="text-[#7186a0]">/{cards.length}</span>
                      </span>
                      <span className="mt-1 block text-[12px] font-semibold text-[#536b87]">
                        My Cards
                      </span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("shop")}
                  className="fx-tile-sm fx-card-surface group flex min-h-[100px] min-w-0 bg-[#f5f8fc] text-left transition-colors hover:bg-white focus-visible:bg-white cursor-pointer"
                >
                  <span className="fx-straight relative flex min-w-0 flex-1 flex-col justify-between p-3">
                    {canBuyPack && (
                      <span
                        aria-hidden="true"
                        className="absolute right-2.5 top-2.5 h-2 w-2 rotate-45 bg-[#2463c5]"
                      />
                    )}

                    <ShoppingBag className="h-5 w-5 text-[#7188a4] transition-colors group-hover:text-[#205fc1]" />

                    <span>
                      <span className="fx-display block text-[20px] font-semibold uppercase italic leading-none">
                        {canBuyPack ? "Pack ready" : `${packsToEpic} to Epic`}
                      </span>
                      <span className="mt-1 block text-[12px] font-semibold text-[#536b87]">
                        Market
                      </span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowContracts(true)}
                  className="fx-tile-sm fx-card-surface group flex min-h-[100px] min-w-0 bg-[#f5f8fc] text-left transition-colors hover:bg-white focus-visible:bg-white cursor-pointer"
                >
                  <span className="fx-straight relative flex min-w-0 flex-1 flex-col justify-between p-3">
                    <CheckSquare className="h-5 w-5 text-[#7188a4] transition-colors group-hover:text-[#205fc1]" />

                    <span>
                      <span className="fx-display block text-[20px] font-semibold uppercase italic leading-none">
                        Daily
                      </span>
                      <span className="mt-1 block text-[12px] font-semibold text-[#536b87]">
                        Contracts
                      </span>
                    </span>
                  </span>
                </button>
              </div>

              {/* Objective */}
              <button
                type="button"
                onClick={() => onNavigate(nextGoal.target)}
                className="fx-tile-sm fx-card-surface group mt-1 flex border-l-[3px] border-[#2463c5] bg-[#f5f8fc] text-left transition-colors hover:bg-white focus-visible:bg-white lg:mt-auto cursor-pointer"
              >
                <span className="fx-straight flex min-w-0 flex-1 items-center gap-4 px-4 py-3">
                  <Target className="h-5 w-5 shrink-0 text-[#2463c5]" />

                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-semibold text-[#607792]">
                      Objective
                    </span>
                    <span className="block truncate text-[14px] font-bold text-[#1a3455]">
                      {nextGoal.label}
                    </span>
                    <span className="mt-2 block h-[3px] bg-[#d4e0ee]">
                      <span
                        className="block h-full bg-[#2463c5]"
                        style={{ width: `${nextGoal.pct}%` }}
                      />
                    </span>
                  </span>

                  <span className="fx-display flex shrink-0 items-center gap-0.5 text-[16px] font-semibold uppercase italic text-[#205ab4]">
                    {nextGoal.cta}
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </button>
            </div>
          </aside>
        </div>

        {/* Desktop keyboard hints */}
        <footer className="fx-footer relative z-20 hidden h-10 shrink-0 items-center justify-between border-t border-[#cad7e7] bg-[#f8fbff] px-5 text-[11px] font-semibold text-[#607792] lg:flex">
          <span className="flex items-center gap-6">
            <span className="flex items-center">
              <Key>↑</Key>
              <Key>↓</Key>
              Modes
            </span>
            <span className="flex items-center">
              <Key>Enter</Key>
              Open focused item
            </span>
            <span className="flex items-center">
              <Key>1–3</Key>
              Quick launch
            </span>
          </span>

          <span className="fx-display text-[14px] font-semibold uppercase italic tracking-wide">
            Selected{" "}
            <b className="ml-1 text-[#205ab4]">{modes[focusIdx]?.title}</b>
          </span>
        </footer>
      </div>

      {/* Daily Contracts */}
      {showContracts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102442]/70 p-4"
          onClick={() => setShowContracts(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="contracts-title"
            tabIndex={-1}
            className="fx-font max-h-[82vh] w-full max-w-2xl overflow-y-auto border-t-[3px] border-t-[#6fa3ef] bg-[#142d50] p-5 text-white"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/15 pb-3">
              <h2
                id="contracts-title"
                className="fx-display text-2xl font-semibold uppercase italic leading-none"
              >
                Daily Contracts
              </h2>

              <button
                ref={closeDialogRef}
                type="button"
                onClick={() => setShowContracts(false)}
                aria-label="Close contracts"
                className="grid h-9 w-9 place-items-center bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <DailyContractsPanel onUserUpdated={onUserUpdated} />
          </div>
        </div>
      )}
    </main>
  );
};
