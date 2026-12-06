import React from "react";
import { Performer } from "../../types/game";
import { PerformerCard } from "../PerformerCard";

interface BattleCardProps {
  performer: Performer | null;
  hidden?: boolean;
  label?: string;
  highlightWinner?: "win" | "lose" | "draw" | null;
  onClick?: () => void;
}

export const BattleCard: React.FC<BattleCardProps> = ({
  performer,
  hidden = false,
  label,
  highlightWinner = null,
  onClick,
}) => {
  const ringClass =
    highlightWinner === "win"
      ? "ring-2 ring-[#58a85c]"
      : highlightWinner === "lose"
      ? "ring-2 ring-[#c94a4a]"
      : highlightWinner === "draw"
      ? "ring-2 ring-[#c9a96e]"
      : "";

  return (
    <div className="flex flex-col items-center gap-2 w-[210px] sm:w-[228px] shrink-0">
      {label && (
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#b5a395]">
          {label}
        </span>
      )}

      <div
        className={`w-full rounded-xl transition-all duration-300 ${ringClass}`}
      >
        {hidden || !performer ? (
          <div className="w-full h-[344px] rounded-xl border-2 border-[#6e4f3e] bg-gradient-to-b from-[#2b1a1f] via-[#1c1114] to-[#120b0d] flex flex-col items-center justify-center p-4 shadow-[0_10px_28px_rgba(0,0,0,0.6)]">
            <div className="w-20 h-28 rounded-lg border-2 border-[#c9a96e]/50 bg-[#26161b] flex items-center justify-center mb-3">
              <span className="text-3xl text-[#c9a96e]">♠</span>
            </div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#c9a96e]">
              {performer ? "Hidden Card" : "Select Card"}
            </span>
            <span className="text-[10px] text-[#8f7f75] mt-1 text-center">
              {performer
                ? "Reveals when attribute is chosen"
                : "Choose a card from your hand"}
            </span>
          </div>
        ) : (
          <PerformerCard performer={performer} onSelect={onClick} />
        )}
      </div>
    </div>
  );
};
