import React, { useState } from "react";

export interface GameNavButtonProps {
  label: string;
  normalSrc: string;
  selectedSrc: string;
  selected?: boolean;
  badgeDot?: boolean;
  onClick: () => void;
}

export const GameNavButton: React.FC<GameNavButtonProps> = ({
  label,
  normalSrc,
  selectedSrc,
  selected = false,
  badgeDot = false,
  onClick,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const activeSrc = selected || isHovered ? selectedSrc : normalSrc;

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-label={label}
      aria-pressed={selected}
      className={`relative w-full aspect-[202/166] flex items-center justify-center transition-all duration-150 cursor-pointer focus:outline-none select-none ${
        selected
          ? "-translate-y-1 brightness-105"
          : "hover:-translate-y-1 hover:brightness-105"
      } active:translate-y-0.5 active:scale-[0.97]`}
    >
      <img
        src={activeSrc}
        alt={label}
        draggable={false}
        className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.38)]"
      />

      {badgeDot && (
        <span className="absolute top-[11%] right-[13%] w-3.5 h-3.5 rounded-full bg-[#e0314b] border-2 border-[#fff5f7] shadow-sm" />
      )}
    </button>
  );
};
