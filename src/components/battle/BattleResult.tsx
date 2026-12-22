import React from "react";
import { Coins, RotateCcw } from "lucide-react";
import { BattleMatchState } from "../../battle/types";

interface BattleResultProps {
  match: BattleMatchState;
  onPlayAgain: () => void;
  onBackToModes: () => void;
}

export const BattleResult: React.FC<BattleResultProps> = ({
  match,
  onPlayAgain,
  onBackToModes,
}) => {
  const outcome = match.outcome ?? "draw";
  const title =
    outcome === "victory"
      ? "Victory!"
      : outcome === "defeat"
      ? "Defeat"
      : "Match Draw";

  const accentColor =
    outcome === "victory"
      ? "text-[#8be098]"
      : outcome === "defeat"
      ? "text-[#e08b8b]"
      : "text-[#e6c387]";

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border-2 border-[#5c4234] bg-[#1a1213] p-6 text-center shadow-2xl flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-full border-2 border-[#c9a96e] bg-[#2a1d17] overflow-hidden flex items-center justify-center">
          <img
            src="/assets/icons/battle-trophy.jpg"
            alt=""
            className={`w-full h-full object-cover ${outcome === "victory" ? "" : "grayscale opacity-65"}`}
          />
        </div>

        <div>
          <h2 className={`font-display text-2xl font-bold ${accentColor}`}>
            {title}
          </h2>
          <p className="text-xs text-[#a89b91] mt-1">
            {match.mode === "survival"
              ? `Survival Streak: ${match.survivalStreak} wins`
              : `Final Score: You ${match.playerScore} — ${match.aiScore} ${match.opponent.name}`}
          </p>
        </div>

        <div className="w-full rounded-xl border border-[#4a352a] bg-[#241815] p-3.5 flex items-center justify-center gap-2">
          <Coins className="w-5 h-5 text-[#e6c387]" />
          <span className="text-base font-bold text-[#f5efe6] tabular-nums">
            +{match.coinsAwarded.toLocaleString()} Coins Earned
          </span>
        </div>

        <div className="flex items-center gap-3 w-full pt-2">
          <button
            type="button"
            onClick={onBackToModes}
            className="flex-1 py-2.5 rounded-lg border border-[#4a352a] bg-[#211715] text-xs font-semibold text-[#d4c7bc] hover:border-[#c9a96e] cursor-pointer"
          >
            All Modes
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-2.5 rounded-lg bg-[#8f2436] hover:bg-[#a82b40] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
};
