import React from "react";
import {
  BookOpen,
  CalendarDays,
  Coins,
  Home,
  Layers,
  LayoutGrid,
  Swords,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ActiveScreen } from "../types/game";

interface BottomNavProps {
  activeScreen: ActiveScreen;
  isAdmin?: boolean;
  onNavigate: (screen: ActiveScreen) => void;
}

interface NavItem {
  id: ActiveScreen;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

const ITEMS: NavItem[] = [
  { id: "dashboard", label: "Home", icon: Home },
  { id: "shop", label: "Market", icon: Coins },
  { id: "collection", label: "My Cards", shortLabel: "Cards", icon: Layers },
  { id: "battle", label: "Battle", icon: Swords },
  { id: "stories", label: "Stories", icon: BookOpen },
  { id: "season", label: "Season", icon: CalendarDays },
  { id: "admin", label: "Extras", icon: LayoutGrid, adminOnly: true },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeScreen,
  isAdmin = false,
  onNavigate,
}) => {
  const visibleItems = isAdmin
    ? ITEMS
    : ITEMS.filter((item) => !item.adminOnly);

  return (
    <nav
      aria-label="Primary navigation"
      className="
        fixed inset-x-0 bottom-0 z-30
        border-t border-white/[0.08]
        bg-[#0d0f13]/92 backdrop-blur-md
        px-1.5 pt-1
        pb-[calc(0.375rem+env(safe-area-inset-bottom))]

        md:inset-x-auto
        md:bottom-[calc(0.875rem+env(safe-area-inset-bottom))]
        md:left-1/2 md:w-max md:-translate-x-1/2
        md:max-w-[calc(100vw-2rem)]
        md:rounded-xl md:border md:border-white/[0.1]
        md:bg-[#0d0f13]/88 md:p-1
        md:shadow-[0_12px_36px_rgba(0,0,0,0.55)]
      "
    >
      <div
        className={`
          mx-auto grid w-full max-w-[540px]
          ${isAdmin ? "grid-cols-7" : "grid-cols-6"} gap-0.5
          md:flex md:w-auto md:max-w-none md:items-center md:gap-0.5
        `}
      >
        {visibleItems.map((item) => {
          const active = activeScreen === item.id;
          const Icon = item.icon;
          const isAdminItem = Boolean(item.adminOnly);

          return (
            <React.Fragment key={item.id}>
              {isAdminItem && (
                <span
                  aria-hidden="true"
                  className="hidden md:block mx-1 h-5 w-px bg-white/[0.1]"
                />
              )}

              <button
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`
                  group relative flex min-h-[50px] min-w-0
                  flex-col items-center justify-center gap-1
                  rounded-lg px-1 py-1.5
                  text-[10px] font-semibold tracking-tight leading-none
                  cursor-pointer select-none
                  transition-colors duration-150
                  motion-reduce:transition-none

                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-inset
                  focus-visible:ring-[var(--accent)]

                  md:min-h-[38px] md:shrink-0
                  md:flex-row md:gap-2 md:px-3.5 md:py-0
                  md:text-xs md:tracking-normal

                  ${
                    active
                      ? "bg-white/[0.08] text-white"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                  }
                `}
              >
                <Icon
                  aria-hidden="true"
                  strokeWidth={active ? 2.25 : 1.75}
                  className={`
                    h-[18px] w-[18px] shrink-0 transition-colors
                    md:h-4 md:w-4
                    ${
                      active
                        ? "text-[var(--accent)]"
                        : "text-zinc-400 group-hover:text-zinc-200"
                    }
                  `}
                />

                <span className="max-w-full truncate whitespace-nowrap">
                  {item.shortLabel ? (
                    <>
                      <span className="sm:hidden">{item.shortLabel}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </>
                  ) : (
                    item.label
                  )}
                </span>

                {/* Crisp bottom active hairline on both mobile and desktop */}
                {active && (
                  <span
                    aria-hidden="true"
                    className="
                      pointer-events-none absolute inset-x-3 bottom-0
                      h-[2px] rounded-full bg-[var(--accent)]
                      md:inset-x-3.5
                    "
                  />
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
};
