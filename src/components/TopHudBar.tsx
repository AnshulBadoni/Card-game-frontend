import React, { useEffect, useRef, useState } from "react";
import {
  Layers,
  LayoutGrid,
  LogOut,
  Mail,
  Moon,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Swords,
  type LucideIcon,
} from "lucide-react";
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

type NavTab = {
  label: string;
  mobileLabel: string;
  screen: ActiveScreen;
  icon: LucideIcon;
  isNew?: boolean;
};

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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !menuBtnRef.current?.contains(t)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const go = (screen: ActiveScreen) => {
    setMenuOpen(false);
    onNavigate(screen);
  };

  const displayName = (player.username || "PLAYER").trim() || "PLAYER";
  const initial = displayName[0].toUpperCase();
  const hasAvatar = Boolean(avatarUrl) && !avatarFailed;

  const userEnergy = player.energy ?? 100;
  const userMaxEnergy = player.maxEnergy ?? 100;
  const userCoins = player.coins ?? 0;
  const userShards = player.shards ?? 0;

  const navTabs: NavTab[] = [
    { label: "Home", mobileLabel: "Home", screen: "dashboard", icon: LayoutGrid },
    { label: "Battle", mobileLabel: "Battle", screen: "battle", icon: Swords },
    { label: "Cards", mobileLabel: "Cards", screen: "collection", icon: Layers },
    { label: "Market", mobileLabel: "Market", screen: "shop", icon: Store },
    ...(isAdmin
      ? [{ label: "Extras", mobileLabel: "Extras", screen: "admin" as ActiveScreen, icon: ShieldCheck }]
      : []),
  ];

  return (
    <>
      {/* ===== TOP HUD - desktop only (removed on mobile) ===== */}
      <header
        className={`z-30 hidden lg:flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b px-3 text-[var(--text-primary)] sm:gap-3 sm:px-5 ${
          activeScreen === "bento"
            ? "lg:fixed lg:top-0 lg:inset-x-0 border-white/10 bg-black/45 backdrop-blur-md text-white"
            : "sticky top-0 border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        }`}
      >
        {/* Left: player */}
        <button
          type="button"
          onClick={() => go("profile")}
          aria-label="Open player profile"
          className={`flex min-w-0 items-center gap-2 text-left cursor-pointer sm:gap-2.5 ${focus}`}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden bg-[var(--bg-elevated)] text-sm font-bold sm:h-9 sm:w-9 [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]">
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
          <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="max-w-[90px] truncate font-display text-[15px] font-semibold uppercase italic leading-none xs:max-w-[120px] sm:max-w-[140px] sm:text-[19px] 2xl:max-w-[220px]">
              {displayName}
            </span>
            <span className="shrink-0 inline-flex items-center gap-1 bg-[var(--bg-hover)] px-1.5 py-px font-display text-[10px] font-bold sm:px-2 sm:text-[12px] [clip-path:polygon(3px_0,100%_0,calc(100%-3px)_100%,0_100%)]">
              <img src="/assets/icons/exp-icon.jpg" alt="" className="h-3 w-3 rounded-full object-cover" />
              LV {player.level}
            </span>
          </span>
        </button>

        {/* Center: desktop tabs only */}
        <nav
          aria-label="Primary menu"
          className="hidden min-w-0 flex-1 items-stretch justify-center gap-4 self-stretch lg:flex xl:gap-5"
        >
          {navTabs.map((tab) => {
            const active = activeScreen === tab.screen;
            return (
              <button
                key={tab.screen}
                type="button"
                onClick={() => go(tab.screen)}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center gap-1.5 whitespace-nowrap font-display text-[15px] font-semibold uppercase italic tracking-wide cursor-pointer ${focus} ${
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

        {/* Right: resources + actions */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={onEnergyClick ?? (() => go("shop"))}
            title="Energy"
            aria-label={`${userEnergy} of ${userMaxEnergy} energy`}
            className={`flex items-center gap-1 px-1 cursor-pointer hover:opacity-80 sm:gap-1.5 sm:px-2 ${focus}`}
          >
            <img
              src="/assets/icons/energy.png"
              alt=""
              className="h-5 w-5 shrink-0 object-contain"
            />
            <span className="font-display text-[14px] font-semibold tabular-nums leading-none sm:text-[18px]">
              {userEnergy}/{userMaxEnergy}
            </span>
          </button>

          <div
            title="Coins"
            aria-label={`${userCoins.toLocaleString()} coins`}
            className="flex items-center gap-1 px-1 sm:gap-1.5 sm:px-2"
          >
            <img className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" src="/assets/icons/gold.png" alt="" />
            <span className="font-display text-[14px] font-semibold tabular-nums leading-none sm:text-[18px]">
              {userCoins.toLocaleString()}
            </span>
          </div>

          <div
            title="Shards"
            aria-label={`${userShards} shards`}
            className="hidden items-center gap-1.5 px-2 md:flex"
          >
            <img
              src="/assets/icons/shard.png"
              alt=""
              className="h-5 w-5 shrink-0 object-contain"
            />
            <span className="font-display text-[18px] font-semibold tabular-nums leading-none">
              {userShards}
            </span>
          </div>

          {/* Inbox always visible */}
          {onNotify && (
            <button
              type="button"
              onClick={onNotify}
              title="Inbox"
              aria-label="Inbox"
              className={`relative grid h-9 w-9 place-items-center text-[#526a88] hover:text-[#164d9d] cursor-pointer ${focus}`}
            >
              <Mail className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
          )}

          {/* Desktop icons */}
          <div className="hidden items-center sm:flex">
            {onToggleColorMode && (
              <button
                type="button"
                onClick={onToggleColorMode}
                title="Toggle theme"
                aria-label="Toggle theme"
                className={`grid h-8 w-8 place-items-center text-[#526a88] hover:text-[#164d9d] cursor-pointer ${focus}`}
              >
                {colorMode === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-[#164d9d]" />
                )}
              </button>
            )}
            {onSettings && (
              <button
                type="button"
                onClick={onSettings}
                title="Settings"
                aria-label="Settings"
                className={`grid h-8 w-8 place-items-center text-[#526a88] hover:text-[#164d9d] cursor-pointer ${focus}`}
              >
                <Settings className="h-4 w-4" />
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className={`grid h-8 w-8 place-items-center text-[#526a88] hover:text-rose-500 cursor-pointer ${focus}`}
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Mobile overflow */}
          <div className="relative sm:hidden">
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="More options"
              className={`grid h-9 w-9 place-items-center text-[#526a88] cursor-pointer ${focus}`}
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
            {menuOpen && (
              <div
                ref={menuRef}
                role="menu"
                className="absolute right-0 top-[calc(100%+6px)] z-50 w-52 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 shadow-xl"
              >
                <div className="flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-semibold uppercase">
                  <img
              src="/assets/icons/shard.png"
              alt=""
              className="h-5 w-5 shrink-0 object-contain"
            />
                  {userShards} Shards
                </div>
                <button
                  role="menuitem"
                  onClick={() => {
                    go(activeScreen === "bento" ? "dashboard" : "bento");
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left font-display text-[13px] font-semibold uppercase italic text-[var(--accent)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Layers className="h-4 w-4" />
                  {activeScreen === "bento" ? "Classic Home" : "Bento TCG Home"}
                </button>
                {onToggleColorMode && (
                  <button role="menuitem" onClick={() => { onToggleColorMode(); setMenuOpen(false); }}
                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left font-display text-[13px] font-semibold uppercase italic hover:bg-[var(--bg-hover)] cursor-pointer">
                    {colorMode === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
                    {colorMode === "dark" ? "Light mode" : "Dark mode"}
                  </button>
                )}
                {onSettings && (
                  <button role="menuitem" onClick={() => { onSettings(); setMenuOpen(false); }}
                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left font-display text-[13px] font-semibold uppercase italic hover:bg-[var(--bg-hover)] cursor-pointer">
                    <Settings className="h-4 w-4" /> Settings
                  </button>
                )}
                {onLogout && (
                  <button role="menuitem" onClick={() => { onLogout(); setMenuOpen(false); }}
                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left font-display text-[13px] font-semibold uppercase italic text-rose-500 hover:bg-[var(--bg-hover)] cursor-pointer">
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ===== BOTTOM NAV - mobile only, like mobile game UI ===== */}
      <nav
        aria-label="Primary menu"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex items-stretch overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {navTabs.map((tab) => {
            const mobileTarget: ActiveScreen =
              tab.screen === "dashboard" ? "bento" : tab.screen;
            const active = activeScreen === mobileTarget;
            const Icon = tab.icon;
            return (
              <button
                key={tab.screen}
                type="button"
                onClick={() => go(mobileTarget)}
                aria-current={active ? "page" : undefined}
                aria-label={tab.label}
                className={`relative flex min-w-[62px] flex-1 flex-col items-center justify-center gap-1 px-1 pb-2 pt-2.5 cursor-pointer ${focus} ${
                  active
                    ? "text-[var(--accent)]"
                    : "text-[var(--text-secondary)] active:text-[var(--text-primary)]"
                }`}
              >
                {active && (
                  <span className="absolute left-1/2 top-0 h-[3px] w-10 -translate-x-1/2 bg-[var(--accent)]" />
                )}
                <span className="relative">
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.5 : 2} />
                  {tab.isNew && !active && (
                    <span className="absolute -right-2 -top-1 h-2 w-2 rounded-full bg-[#1c5bbb] ring-2 ring-[var(--bg-surface)]" />
                  )}
                </span>
                <span className="flex items-center gap-1 font-display text-[10px] font-bold uppercase italic leading-none tracking-wide">
                  {tab.mobileLabel}
                  {tab.isNew && (
                    <span className="bg-[#dce9f9] px-1 py-px text-[8px] text-[#184b91]">
                      New
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
