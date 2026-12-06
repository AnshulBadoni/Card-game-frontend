import React from "react";

export type SideDrawerType = "events" | "leaderboard" | null;

interface SideNavigationProps {
  activeDrawer: SideDrawerType;
  onClaimDaily: () => void;
  onToggleDrawer: (drawer: "events" | "leaderboard") => void;
}

export const SideNavigation: React.FC<SideNavigationProps> = ({
  activeDrawer,
  onClaimDaily,
  onToggleDrawer,
}) => {
  return (
    <nav
      aria-label="Lobby Side Controls"
      className="hidden sm:flex flex-col gap-3 shrink-0 self-start mt-4 z-20"
    >
      <SideAssetButton
        src="/assets/side/side-daily.png"
        label="Daily"
        onClick={onClaimDaily}
      />
      <SideAssetButton
        src="/assets/side/side-events.png"
        label="Events"
        active={activeDrawer === "events"}
        onClick={() => onToggleDrawer("events")}
      />
      <SideAssetButton
        src="/assets/side/side-leaderboard.png"
        label="Leaderboard"
        active={activeDrawer === "leaderboard"}
        onClick={() => onToggleDrawer("leaderboard")}
      />
    </nav>
  );
};

const SideAssetButton: React.FC<{
  src: string;
  label: string;
  active?: boolean;
  onClick: () => void;
}> = ({ src, label, active = false, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={active}
    className={`w-[144px] md:w-[156px] h-[58px] md:h-[64px] flex items-center justify-center transition-transform duration-150 cursor-pointer focus:outline-none select-none ${
      active
        ? "scale-[1.03] brightness-110"
        : "hover:-translate-y-0.5 hover:brightness-105"
    } active:translate-y-0.5 active:scale-[0.98]`}
  >
    <img
      src={src}
      alt={label}
      draggable={false}
      className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.42)]"
    />
  </button>
);
