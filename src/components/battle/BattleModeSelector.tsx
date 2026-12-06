import React from "react";
import { Coins, Flame, Layers, Shield, Swords, Users } from "lucide-react";
import { Performer } from "../../types/game";
import { BATTLE_MODES, validateModeRequirements } from "../../battle/BattleEngine";
import { AIDifficulty, BattleModeId } from "../../battle/types";

interface BattleModeSelectorProps {
  difficulty: AIDifficulty;
  ownedCards: Performer[];
  fullCatalog: Performer[];
  onChangeDifficulty: (d: AIDifficulty) => void;
  onSelectMode: (mode: BattleModeId) => void;
  onGoToShop: () => void;
}

const MODE_ICONS: Record<BattleModeId, React.ReactNode> = {
  quick_duel: <Swords className="w-5 h-5" />,
  best_of_five: <Shield className="w-5 h-5" />,
  draft: <Layers className="w-5 h-5" />,
  team: <Users className="w-5 h-5" />,
  survival: <Flame className="w-5 h-5" />,
};

export const BattleModeSelector: React.FC<BattleModeSelectorProps> = ({
  difficulty,
  ownedCards,
  fullCatalog,
  onChangeDifficulty,
  onSelectMode,
  onGoToShop,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-7">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-6">
        {/* Header + AI Difficulty Picker */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#332724]">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#f5efe6]">
              AI Battle Arena
            </h1>
            <p className="text-xs text-[#a89b91] mt-1">
              Compete against AI opponents using your collection ({ownedCards.length}{" "}
              owned cards) to earn coins.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-[#4a352a] bg-[#1c1311] p-1">
            <span className="text-[11px] font-semibold text-[#b5a395] pl-3 pr-1">
              AI Difficulty:
            </span>
            {(["easy", "normal", "hard"] as AIDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeDifficulty(d)}
                className={`px-3.5 py-1 rounded-full text-xs font-semibold capitalize transition cursor-pointer ${
                  difficulty === d
                    ? "bg-[#c9a96e] text-[#140e0c]"
                    : "text-[#cfc3b8] hover:text-white"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* 5 Playable Battle Modes */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BATTLE_MODES.map((mode) => {
            const check = validateModeRequirements(
              mode.id,
              ownedCards,
              fullCatalog
            );

            return (
              <div
                key={mode.id}
                className="rounded-xl border border-[#3d2e29] bg-[#1a1314] p-5 flex flex-col justify-between gap-4 shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl border border-[#5c4234] bg-[#281b17] text-[#c9a96e] flex items-center justify-center">
                      {MODE_ICONS[mode.id]}
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full border border-[#4a352a] bg-[#130d0e] text-[10px] font-semibold text-[#d4c7bc]">
                      {mode.roundsLabel}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-[#f5efe6]">
                    {mode.title}
                  </h2>
                  <div className="text-[11px] font-medium text-[#c9a96e] mb-2">
                    {mode.subtitle}
                  </div>
                  <p className="text-xs text-[#a89b91] leading-relaxed">
                    {mode.description}
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 pt-3 border-t border-[#2c211f]">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9e9188]">
                      Min Owned: {mode.minOwnedCards}
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-[#e6c387]">
                      <Coins className="w-3.5 h-3.5" />
                      {mode.baseWinCoins}+ Coins
                    </span>
                  </div>

                  {check.ok ? (
                    <button
                      type="button"
                      onClick={() => onSelectMode(mode.id)}
                      className="w-full py-2 rounded-lg bg-[#8f2436] hover:bg-[#a82b40] text-white text-xs font-bold uppercase tracking-wider transition cursor-pointer"
                    >
                      Play {mode.title}
                    </button>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[11px] text-[#e08b8b] bg-[#2a1515] border border-[#592929] px-2.5 py-1.5 rounded-lg">
                        {check.reason}
                      </div>
                      <button
                        type="button"
                        onClick={onGoToShop}
                        className="w-full py-1.5 rounded-lg border border-[#5c4234] bg-[#241916] hover:border-[#c9a96e] text-xs font-semibold text-[#e6c387] cursor-pointer"
                      >
                        Visit Shop
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
