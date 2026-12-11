import React, { useState } from "react";
import { LogOut, Mail, Moon, Settings, Sun, Zap } from "lucide-react";
import { ActiveScreen, UserProfile } from "../types/game";
import type { ColorMode } from "../utils/theme";

interface TopHudBarProps {
  activeScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
  player: UserProfile;
  avatarUrl?: string;
  isAdmin?: boolean;
  onNotify?: () => void;
  unreadCount?: number;
  colorMode?: ColorMode;
  onToggleColorMode?: () => void;
  onEnergyClick?: () => void;
  onSettings?: () => void;
  onLogout?: () => void;
}

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c5bbb]";

export const TopHudBar: React.FC<TopHudBarProps> = ({
  activeScreen,
  onNavigate,
  player,
  avatarUrl,
  isAdmin = false,
  onNotify,
  unreadCount = 0,
  colorMode = "dark",
  onToggleColorMode,
  onEnergyClick,
  onSettings,
  onLogout,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const displayName = (player.username || "PLAYER").trim() || "PLAYER";
  const initial = displayName[0].toUpperCase();
  const hasAvatar = Boolean(avatarUrl) && !avatarFailed;
  const userEnergy = player.energy ?? 100;
  const userMaxEnergy = player.maxEnergy ?? 100;
  const userShards = player.shards ?? 0;

  const navTabs: { label: string; screen: ActiveScreen; isNew?: boolean }[] = [
    { label: "Home", screen: "dashboard" },
    { label: "Profile", screen: "profile" },
    { label: "Gang Mode", screen: "gang", isNew: true },
    { label: "Battle", screen: "battle" },
    { label: "Stories", screen: "stories" },
    { label: "My Cards", screen: "collection" },
    { label: "Market", screen: "shop" },
    ...(isAdmin ? [{ label: "Extras", screen: "admin" as ActiveScreen }] : []),
  ];

  return (
    <header className="fx-topbar relative z-30 flex h-14 w-full shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[var(--text-primary)] sm:px-5">
      {/* Left: Avatar + Name + Level */}
      <button
        type="button"
        onClick={() => onNavigate("profile")}
        title="Open player profile"
        aria-label="Open player profile"
        className={`flex min-w-0 max-w-[40%] items-center gap-2.5 text-left cursor-pointer 2xl:max-w-[220px] ${focus}`}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden bg-[var(--bg-elevated)] text-sm font-bold text-[var(--text-primary)] [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]">
          {hasAvatar ? (
            <img
              src={avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            initial
          )}
        </span>

        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-display text-[19px] font-semibold uppercase italic leading-none">
            {displayName}
          </span>
          <span className="shrink-0 bg-[var(--bg-hover)] px-2 py-px font-display text-[12px] font-bold text-[var(--text-primary)] [clip-path:polygon(3px_0,100%_0,calc(100%-3px)_100%,0_100%)]">
            LV {player.level}
          </span>
        </span>
      </button>

      {/* Center: Primary Navigation Tabs */}
      <nav
        aria-label="Primary menu"
        className="flex min-w-0 items-stretch justify-center gap-4 overflow-x-auto self-stretch sm:gap-5"
      >
        {navTabs.map((tab) => {
          const active = activeScreen === tab.screen;
          return (
            <button
              key={tab.screen}
              type="button"
              onClick={() => onNavigate(tab.screen)}
              aria-current={active ? "page" : undefined}
              className={`relative flex items-center gap-1.5 whitespace-nowrap font-display text-[15px] font-semibold uppercase italic tracking-wide transition-colors cursor-pointer ${focus} ${
                active
                  ? "text-[var(--accent)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
              {tab.isNew && (
                <span className="bg-[#dce9f9] px-1.5 py-px font-display text-[10px] font-bold uppercase text-[#184b91] [clip-path:polygon(3px_0,100%_0,calc(100%-3px)_100%,0_100%)]">
                  New
                </span>
              )}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Energy, Gold, Shards, Theme, Inbox, Settings, Logout */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onEnergyClick ?? (() => onNavigate("shop"))}
          title="Account Energy (buy in Market)"
          aria-label={`${userEnergy} of ${userMaxEnergy} energy`}
          className={`flex items-center gap-1.5 px-1.5 sm:px-2 cursor-pointer hover:opacity-80 transition ${focus}`}
        >
          <span className="grid h-5 w-5 place-items-center bg-[#fef3c7] text-[#b45309]">
            <Zap className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-[18px] font-semibold tabular-nums leading-none">
            {userEnergy}/{userMaxEnergy}
          </span>
        </button>

        <span className="hidden h-5 w-px bg-[#cbd7e5] sm:block" />

        <div
          title="Coins"
          aria-label={`${player.coins.toLocaleString()} coins`}
          className="hidden items-center gap-1.5 px-1.5 sm:flex sm:px-2"
        >
          {/*<span className="grid h-5 w-5 place-items-center bg-[#dce8f7] text-[11px] font-bold text-[#174b91]">*/}
            <img className="size-6" src="public/assets/icons/gold.png" alt="" />
          {/*</span>*/}
          <span className="font-display text-[18px] font-semibold tabular-nums leading-none">
            {player.coins.toLocaleString()}
          </span>
        </div>

        <span className="hidden h-5 w-px bg-[#cbd7e5] md:block" />

        <div
          title="Shards"
          aria-label={`${userShards} shards`}
          className="hidden items-center gap-1.5 px-1.5 md:flex sm:px-2"
        >
          <span className="h-2.5 w-2.5 rotate-45 bg-[#4e79b9]" />
          <span className="font-display text-[18px] font-semibold tabular-nums leading-none">
            {userShards}
          </span>
        </div>

        {onToggleColorMode && (
          <button
            type="button"
            onClick={onToggleColorMode}
            className={`ml-1 grid h-8 w-8 place-items-center text-[#526a88] transition-colors hover:text-[#164d9d] cursor-pointer ${focus}`}
            title={colorMode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={colorMode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {colorMode === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[#164d9d]" />
            )}
          </button>
        )}

        {onNotify && (
          <button
            type="button"
            onClick={onNotify}
            className={`relative grid h-8 w-8 place-items-center text-[#526a88] transition-colors hover:text-[#164d9d] cursor-pointer ${focus}`}
            title="Inbox"
            aria-label="Inbox"
          >
            <Mail className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
        )}

        {onSettings && (
          <button
            type="button"
            onClick={onSettings}
            className={`grid h-8 w-8 place-items-center text-[#526a88] transition-colors hover:text-[#164d9d] cursor-pointer ${focus}`}
            title="Theme & Settings"
            aria-label="Theme & Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        )}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className={`grid h-8 w-8 place-items-center text-[#526a88] transition-colors hover:text-rose-500 cursor-pointer ${focus}`}
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </header>
  );
};
