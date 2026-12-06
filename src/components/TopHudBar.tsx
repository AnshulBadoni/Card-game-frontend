
import React from "react";
import { ArrowLeft, LogOut, Mail, Settings, Star } from "lucide-react";
import { ActiveScreen, UserProfile } from "../types/game";

interface TopHudBarProps {
  activeScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
  player: UserProfile;
  onNotify?: () => void;
  unreadCount?: number;
  onSettings?: () => void;
  onLogout?: () => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  activeScreen,
  onNavigate,
  player,
  onNotify,
  unreadCount = 0,
  onSettings,
  onLogout,
}) => {
  const isOverlay = activeScreen == "stories";

  const showBack = activeScreen !== "dashboard";

  const BackButton = () => (
    <button
      type="button"
      onClick={() => onNavigate("dashboard")}
      aria-label="Back to Home"
      title="Back to Home"
      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#15171c]/80 text-[#d1d5db] transition hover:text-white"
    >
      <ArrowLeft className="h-4 w-4" />
    </button>
  );

  const PlayerIdentity = ({ mobile = false }: { mobile?: boolean }) => (
    <button
      type="button"
      onClick={() => onNavigate("dashboard")}
      className="group flex min-w-0 items-center gap-2 text-left sm:gap-3"
    >
      <img
        src="/assets/club-crest.png"
        alt="Card Club"
        data-safe="true"
        className={
          mobile
            ? "h-10 w-12 shrink-0 object-contain"
            : "w-24 shrink-0 rounded-lg object-contain"
        }
      />

      <div className="min-w-0">
        <div className="truncate font-display text-sm font-bold tracking-tight text-white sm:text-base">
          {player.username}
        </div>
        <div className="truncate text-[11px] font-medium text-[#8e95a2]">
          Lv. {player.level} · {player.exp} EXP
        </div>
      </div>
    </button>
  );

  const Actions = () => (
    <>
      <button
        type="button"
        onClick={onNotify}
        className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#b4bac4] transition hover:bg-[#181a20] hover:text-white"
        title="Notifications"
        aria-label="Notifications"
      >
        <Mail className="h-4.5 w-4.5" />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-[#0d1014] bg-[#ef4444] px-1 text-[9px] font-black text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </button>

      <button
        type="button"
        onClick={onSettings}
        className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg transition ${
          activeScreen === "admin"
            ? "bg-[#181a20] text-[#c8f92a]"
            : "text-[#b4bac4] hover:bg-[#181a20] hover:text-white"
        }`}
        title="Extras & Admin"
        aria-label="Extras & Admin"
      >
        <Settings className="h-4.5 w-4.5" />
      </button>

      {onLogout && (
        <button
          type="button"
          onClick={onLogout}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#b4bac4] transition hover:bg-[#181a20] hover:text-red-400"
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut className="h-4.5 w-4.5" />
        </button>
      )}
    </>
  );

  const Gold = () => (
    <div className="flex items-center gap-2 text-xs font-bold text-white tabular-nums sm:text-sm">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2563eb] text-[11px] font-extrabold text-white">
        G
      </span>
      <span>{player.coins.toLocaleString()}</span>
    </div>
  );

  const Gems = () => (
    <div className="flex items-center gap-2 text-xs font-bold text-white tabular-nums sm:text-sm">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#eab308] text-[#0b0c0e]">
        <Star className="h-3 w-3 fill-current" />
      </span>
      <span>{player.gems.toLocaleString()}</span>
    </div>
  );


  return (
    <header
        className={`z-30 w-full shrink-0 bg-transparent ${
          isOverlay ? "fixed inset-x-0 top-0" : "relative"
        }`}
      >

      {/* DESKTOP: Original layout preserved */}
      <div className="mx-auto hidden w-full max-w-360 items-center justify-between gap-3 px-4 py-3 sm:flex sm:px-6">

        <div className="flex min-w-0 items-center gap-3">
          {/*{showBack && <BackButton />}*/}
          <PlayerIdentity />
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:gap-5">
          <Gold />
          <Gems />
          <Actions />
        </div>
      </div>

      {/* MOBILE: Independent compact layout */}
      <div className="flex w-full flex-col gap-2 px-3 py-2.5 sm:hidden">

        {/* Identity and actions */}
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {showBack && <BackButton />}
            <PlayerIdentity mobile />
          </div>

          <div className="flex shrink-0 items-center gap-0">
            <Actions />
          </div>
        </div>

        {/* Compact currency group */}
        <div className="flex items-center justify-end">
          <div className="flex items-center gap-4 rounded-lg border border-[#292a30] bg-[#15171c] px-3 py-1.5">
            <Gold />
            <div className="h-4 w-px bg-[#34363d]" />
            <Gems />
          </div>
        </div>
      </div>
    </header>
  );
};
