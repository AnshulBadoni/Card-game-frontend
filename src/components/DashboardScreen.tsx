import React, { useState } from "react";
import {
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Gift,
  Lock,
  Settings,
  Swords,
  Trophy,
} from "lucide-react";
import {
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
  onClaimReward: (day: number) => void;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onNavigate: (screen: ActiveScreen) => void;
}

// Shared angular cut (bottom-right) — the one tile language for the whole screen
const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";

// Single reusable coin so every price looks identical
const Coin: React.FC = () => (
  <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[9px] font-extrabold flex items-center justify-center ring-1 ring-black/30 shrink-0">
    G
  </span>
);

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  cards,
  ownedIds,
  rewards,
  events,
  leaderboard,
  isAdmin = false,
  onClaimReward,
  onUserUpdated,
  onNavigate,
}) => {
  const [eventIdx, setEventIdx] = useState(0);

  const topMarketPlayer = [...cards].sort((a, b) => b.overall - a.overall)[0];
  const activeEvent = events[eventIdx] ?? {
    id: "ev-default",
    title: "SEASON 3",
    timeLeft: "4d 12h",
    tag: "EVENT",
  };
  const timeLeft = "timeLeft" in activeEvent ? activeEvent.timeLeft : "";
  const eventTag = "tag" in activeEvent ? activeEvent.tag : "";

  // Derived stats — all from real props, nothing invented
  const owned = cards.filter((c) => ownedIds.includes(c.id));
  const squadOvr = owned.length
    ? Math.round(owned.reduce((s, c) => s + c.overall, 0) / owned.length)
    : 0;
  const completionPct = cards.length
    ? Math.round((owned.length / cards.length) * 100)
    : 0;
  const claimedCount = rewards.filter((r) => r.claimed).length;
  const nextClaimableDay = rewards.find((r) => !r.claimed)?.day ?? null;
  const topThree = leaderboard.slice(0, 3);

  return (
  <main className="relative flex-1 min-h-0 overflow-y-auto bg-transparent flex flex-col">

      {/* Faint pitch markings backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.045] select-none"
      >
        <line x1="50" y1="0" x2="50" y2="100" stroke="currentColor" strokeWidth="0.15" />
        <circle cx="50" cy="50" r="16" fill="none" stroke="currentColor" strokeWidth="0.15" />
        <circle cx="50" cy="50" r="0.6" fill="currentColor" />
        <rect x="30" y="0" width="40" height="10" fill="none" stroke="currentColor" strokeWidth="0.15" />
      </svg>

      <div className="relative z-10 max-w-360 w-full mx-auto px-4 sm:px-6 pt-4 pb-28 my-auto flex flex-col gap-4">
        {/* ── Top bar: squad stats (real) + Extras gear ── */}
        <header className="anim-enter-top flex items-center justify-between gap-3">
          <div className="flex items-center min-w-0 border border-[#252830] bg-[#15171c]/90 divide-x divide-[#252830] overflow-hidden">
            <div className="px-4 py-2.5">
              <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase">
                Squad
              </div>
              <div className="mt-0.5 font-display text-lg font-black text-white tabular-nums leading-none">
                {squadOvr}
                <span className="ml-1 text-[10px] text-[var(--accent)]">OVR</span>
              </div>
            </div>
            <div className="px-4 py-2.5">
              <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase">
                Cards
              </div>
              <div className="mt-0.5 font-display text-lg font-black text-white tabular-nums leading-none">
                {owned.length}
                <span className="text-xs text-[#8e95a2]">/{cards.length}</span>
              </div>
            </div>
            <div className="hidden md:block px-4 py-2.5">
              <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase">
                Complete
              </div>
              <div className="mt-0.5 font-display text-lg font-black text-white tabular-nums leading-none">
                {completionPct}%
              </div>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate("admin")}
              aria-label="Open Extras"
              title="Extras — card catalog, TPDB imports, settings"
              className="flex items-center gap-2 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[#9ca3af] hover:text-[var(--accent)] px-3.5 py-2.5 transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <Settings className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-bold">Extras</span>
            </button>
          )}
        </header>

        {/* ── Top Bento Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Main Hero Card -> Battle */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigate("battle")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigate("battle");
              }
            }}
            className={`anim-enter-left lg:col-span-5 relative overflow-hidden hover:-translate-y-1 active:translate-y-0 active:scale-[0.99] bg-gradient-to-b from-[#2f1458] via-[#1c0f36] to-[#110d1c] min-h-[360px] lg:min-h-[420px] flex flex-col justify-between p-6 sm:p-7 text-left transition-all duration-300 cursor-pointer group ${CUT} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]`}
          >
            <img
              src="/assets/hero-banner-art.jpg"
              alt="Battle Arena Key Art"
              className="absolute inset-0 w-full h-full object-cover object-right-bottom select-none pointer-events-none group-hover:scale-[1.03] transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#231042]/95 via-[#1c0f36]/55 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#110d1c] to-transparent pointer-events-none" />
            <span className="pointer-events-none absolute inset-0 z-[5] -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />

            {/* Top row: live indicator + event meta */}
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">

                <span className="text-[11px] font-bold tracking-[0.24em] text-white/90 uppercase drop-shadow">

                </span>
              </div>
              <div className="flex items-center gap-2">
                {timeLeft ? (
                  <span className="inline-flex items-center gap-1.5 bg-black/40 backdrop-blur-sm border border-white/15 rounded px-2 py-1 text-[10px] font-bold tracking-wider text-white/90 uppercase tabular-nums">
                    <Clock className="w-3 h-3 text-[var(--accent)]" />
                    {timeLeft}
                  </span>
                ) : null}
                {eventTag ? (
                  <span className="bg-[var(--accent)] text-[var(--accent-fg)] px-2 py-1 text-[10px] font-black tracking-[0.18em] uppercase">
                    {eventTag}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Headline */}
            <div className="relative z-10 max-w-[280px]">
              <h1 className="font-display text-3xl sm:text-[38px] font-black italic tracking-tight text-white leading-[1.05] uppercase drop-shadow">
                {activeEvent.title}
                <span className="block text-[var(--accent)] mt-0.5">Now Live!</span>
              </h1>
              <p className="mt-3 text-xs sm:text-sm text-[#e5e7eb] leading-relaxed drop-shadow">
                Enter 5 AI battle modes with your deck and earn coins.
              </p>
            </div>

            {/* Bottom: CTA + carousel indicators */}
            <div className="relative z-10 flex items-end justify-between gap-4 pt-5">
              <span className="inline-flex items-center gap-2.5 bg-[var(--accent)] text-[var(--accent-fg)] pl-4 pr-5 py-3 font-black italic uppercase tracking-wider text-sm [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)] group-hover:brightness-110 transition">
                <Swords className="w-4 h-4" />
                Enter Arena
                <span aria-hidden="true">→</span>
              </span>

              <div className="flex items-center gap-2">
                {(events.length > 0 ? events : [activeEvent]).map((ev, i) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEventIdx(i);
                    }}
                    aria-label={`Show event ${ev.title}`}
                    className={`h-1 rounded-full transition-all cursor-pointer ${
                      i === eventIdx
                        ? "w-7 bg-[var(--accent)]"
                        : "w-4 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* Middle Stack */}
            <div className="sm:col-span-7 flex flex-col gap-4">
              {/* My Cards */}
              <div
                style={{ animationDelay: "60ms" }}
                className={`anim-enter-top relative overflow-hidden bg-[#f4f5f7] text-[var(--accent-fg)] hover:-translate-y-1 active:translate-y-0 active:scale-[0.99] transition-all duration-300 flex flex-col justify-between min-h-[204px] flex-1 shadow-sm ${CUT}`}
              >
                <div className="px-6 pt-5 pb-3 flex items-center justify-between gap-3 flex-1">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display text-[26px] font-black italic tracking-tight leading-none uppercase">
                        My Cards
                      </h2>
                      <span
                        className="bg-[#0b0c0e] text-[var(--accent)] text-[11px] font-black px-2 py-1 rounded tabular-nums leading-none"
                        title="Cards owned"
                      >
                        {ownedIds.length}
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs sm:text-[13px] text-[#374151] max-w-[205px] leading-snug">
                      Build your dream deck and compete with players worldwide.
                    </p>
                  </div>
                  <img
                    src="/assets/club-crest.jpg"
                    alt="Card Club Crest"
                    className="w-24 h-24 sm:w-28 sm:h-28 object-contain mix-blend-multiply brightness-[1.08] contrast-[1.08] shrink-0 select-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate("collection")}
                  className="group/btn w-full h-12 px-5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-bold text-sm flex items-center justify-between border-t border-black/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-black/40"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0b0c0e] text-[var(--accent)] text-xs flex items-center justify-center font-black">
                      →
                    </span>
                    <span className="italic uppercase tracking-wide">Let&apos;s go!</span>
                  </span>
                  <ChevronRight className="w-4 h-4 stroke-[2.5] transition-transform group-hover/btn:translate-x-0.5" />
                </button>
              </div>

              {/* Events / Story Mode — empty PNG placeholder removed, watermark fills the space */}
              <button
                type="button"
                onClick={() => onNavigate("stories")}
                style={{ animationDelay: "120ms" }}
                className={`anim-enter-bottom group relative overflow-hidden border border-[#252830] hover:border-[var(--accent)]/70 hover:-translate-y-1 active:translate-y-0 active:scale-[0.99] bg-[#15171c] p-5 sm:p-6 flex flex-col justify-between min-h-[204px] flex-1 text-left transition-all duration-300 cursor-pointer ${CUT} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]`}
              >
                <Calendar className="pointer-events-none absolute -right-5 -bottom-7 w-40 h-40 text-white opacity-[0.04] -rotate-6" />

                <div className="relative z-10">
                  <h3 className="font-display text-2xl font-extrabold text-white leading-tight tracking-tight uppercase italic">
                    Events
                  </h3>
                  <p className="mt-2 text-xs sm:text-[13px] text-[#9ca3af] max-w-[220px] leading-relaxed">
                    Story chapters, rival dialogues, and seasonal rewards.
                  </p>
                </div>

                <span className="relative z-10 mt-4 inline-flex items-center gap-1.5 self-start bg-[var(--accent)] text-[var(--accent-fg)] px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-sm">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Story Mode →</span>
                </span>
              </button>
            </div>

            {/* Right Tall Portrait Card -> Market */}
            <button
              type="button"
              onClick={() => onNavigate("shop")}
              style={{ animationDelay: "90ms" }}
              className={`anim-enter-right group sm:col-span-5 relative overflow-hidden border border-[#252830] hover:border-[var(--accent)] hover:-translate-y-1 active:translate-y-0 active:scale-[0.99] bg-[#15171c] aspect-[9/16] sm:aspect-auto sm:min-h-full flex flex-col justify-between text-left transition-all duration-300 cursor-pointer ${CUT} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]`}
            >
              {topMarketPlayer ? (
                <>
                  <img
                    src={topMarketPlayer.portraitUrl}
                    alt={topMarketPlayer.name}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c0e] via-[#0b0c0e]/25 to-transparent pointer-events-none" />
                  <span className="pointer-events-none absolute inset-0 z-[5] -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />

                  <div className="relative z-10 flex items-start justify-between w-full p-4">
                    <div className="bg-black/55 backdrop-blur-sm border border-white/10 px-3 py-1.5 text-center [clip-path:polygon(0_0,100%_0,100%_100%,8px_100%,0_calc(100%_-_8px))]">
                      <div className="font-display text-3xl font-black text-white tabular-nums leading-none drop-shadow">
                        {topMarketPlayer.overall}
                      </div>
                      <div className="mt-0.5 text-[9px] font-black tracking-[0.22em] text-[var(--accent)]">
                        OVR
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 bg-black/55 backdrop-blur-sm border border-white/10 rounded px-2 py-1 text-[9px] font-black tracking-[0.18em] text-white/85 uppercase">
                      <Trophy className="w-3 h-3 text-[var(--accent)]" />
                      Top Rated
                    </span>
                  </div>

                  <div className="relative z-10 w-full p-4 sm:p-5">
                    <div className="relative h-px w-full bg-white/10 mb-3 overflow-hidden">
                      <span className="absolute left-0 top-0 h-full w-10 bg-[var(--accent)]" />
                    </div>
                    <div className="font-display text-[22px] font-black text-white leading-tight truncate drop-shadow">
                      {topMarketPlayer.name}
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white tabular-nums">
                        <Coin />
                        {topMarketPlayer.price.toLocaleString()}
                      </span>
                      <span className="text-xs font-bold text-[#9ca3af] group-hover:text-white flex items-center gap-1 uppercase tracking-wider transition">
                        Market
                        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="relative z-10 m-auto p-5 text-xs text-[#8e95a2]">
                  Open Market
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Daily Contracts Section */}
        <DailyContractsPanel onUserUpdated={onUserUpdated} />
      </div>
    </main>
  );
};
